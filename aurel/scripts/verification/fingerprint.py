"""Codes for everything that shapes the pictures. Same codes = same product, light and cameras.

    blender -b any.blend -P scripts/verification/fingerprint.py -- [out.json]

photo_codes() returns one code per photograph from all that can influence it: every part, thread and
material of the product, and the light, camera, pose and quality settings of its own scene. As long as
the code stays the same, the finished photograph still shows the current model.

Coordinates are rounded to 0.0001 mm first, so harmless floating-point noise between
machines does not count as a difference.
"""
import hashlib
import json
import sys
import bpy
import numpy as np

LOOKS = {'location', 'location_absolute', 'width', 'height', 'select', 'color', 'use_custom_color', 'hide', 'label', 'name', 'color_tag', 'warning_propagation',
         'show_options', 'show_preview', 'show_texture', 'active_item', 'active_index', 'parent'}
CYCLES = ('samples', 'use_adaptive_sampling', 'adaptive_threshold', 'adaptive_min_samples', 'use_denoising', 'denoiser', 'denoising_input_passes', 'max_bounces', 'diffuse_bounces',
          'glossy_bounces', 'transmission_bounces', 'transparent_max_bounces', 'sample_clamp_direct', 'sample_clamp_indirect', 'blur_glossy', 'caustics_reflective',
          'caustics_refractive', 'pixel_filter_type', 'filter_width', 'seed')


def H(*parts):
    h = hashlib.sha1()
    for p in parts:
        h.update(p if isinstance(p, bytes) else repr(p).encode())
    return h.hexdigest()[:12]


def q(a, step):
    return np.round(np.asarray(a, np.float64) / step).astype(np.int64).tobytes()


def get(coll, name, n, k=1, t=np.float32):
    a = np.empty(n * k, t); coll.foreach_get(name, a); return a


def plain(v):
    if isinstance(v, (bool, str)) or v is None:
        return v
    if isinstance(v, (int, float)):
        return round(float(v), 6)
    return [round(float(x), 6) for x in v] if hasattr(v, '__len__') else str(v)


def nodes(tree):
    out = []
    for n in sorted(tree.nodes, key=lambda n: n.name):
        v = [(s.identifier, plain(s.default_value)) for s in n.inputs if hasattr(s, 'default_value') and not s.is_linked]
        o = [(p.identifier, plain(getattr(n, p.identifier))) for p in n.bl_rna.properties if p.type in ('FLOAT', 'INT', 'BOOLEAN', 'ENUM', 'STRING') and not p.is_readonly
             and p.identifier not in LOOKS and not p.is_enum_flag]
        ramp = getattr(n, 'color_ramp', None)
        curve = getattr(n, 'mapping', None)
        out.append((n.name, n.bl_idname, v, o, [(plain(e.position), plain(e.color)) for e in ramp.elements] if ramp else 0,
                    [[plain(p.location) for p in c.points] for c in curve.curves] if hasattr(curve, 'curves') else 0, n.node_tree.name if getattr(n, 'node_tree', None) else 0))
    return out + sorted((l.from_node.name, l.from_socket.identifier, l.to_node.name, l.to_socket.identifier) for l in tree.links)


def groups():
    mesh = {m.name: H(q(get(m.vertices, 'co', len(m.vertices), 3), 1e-7), get(m.loops, 'vertex_index', len(m.loops), 1, np.int32).tobytes(), get(m.polygons, 'material_index', len(m.polygons), 1, np.int32).tobytes(),
                      q(get(m.corner_normals, 'vector', len(m.loops), 3), 1e-4), [x.name for x in m.materials if x]) for m in bpy.data.meshes if m.users}
    thread = {c.name: H(q(get(c.points, 'position', len(c.points), 3), 1e-7), q(get(c.attributes['radius'].data, 'value', len(c.points)), 1e-8), q(get(c.attributes['tone'].data, 'value', len(c.attributes['tone'].data)), 1e-4)) for c in bpy.data.hair_curves}
    place = {o.name: H(q(np.array(o.matrix_world).ravel(), 1e-6), o.data.name if o.data else '') for o in bpy.data.objects if o.name.startswith(('RIG', 'LAYER', 'AUREL')) or o.parent}
    mats = {m.name: H(nodes(m.node_tree)) for m in bpy.data.materials if m.node_tree}
    mats.update({'group ' + g.name: H(nodes(g)) for g in bpy.data.node_groups})
    light = {l.name: H([plain(x) for x in (l.type, l.energy, *l.color, l.size, l.size_y, l.shape, l.spread)], nodes(l.node_tree)) for l in bpy.data.lights}
    sets = {s.name: H(scene(s)) for s in bpy.data.scenes if s.camera}
    return dict(meshes=mesh, threads=thread, placement=place, materials=mats, lights=light, sets=sets)


def scene(s):
    """Camera, quality, pose and surroundings of one photo scene."""
    c, d, r, v = s.camera, s.camera.data, s.render, s.view_settings
    return [q(np.array(c.matrix_basis).ravel(), 1e-6), [plain(x) for x in (d.type, d.lens, d.sensor_width, d.shift_x, d.shift_y, d.dof.use_dof, d.dof.aperture_fstop, d.dof.focus_distance, d.dof.aperture_blades)],
            r.resolution_x, r.resolution_y, r.image_settings.color_depth, [plain(getattr(s.cycles, k, None)) for k in CYCLES], [plain(x) for x in (v.view_transform, v.look, v.exposure, v.gamma)],
            s.get('pose'), plain(s.get('aurel_edition', 0)), plain(s.get('aurel_far', 0)), nodes(s.world.node_tree)]


def photo_codes(g=None):
    """Call it right after opening the file, before a pose is applied."""
    g = g or groups()
    root = bpy.data.objects['AUREL_H1_ROOT']
    prod = [root, *root.children_recursive]
    names = {o.name for o in prod}
    used = lambda objs: sorted({m.name for o in objs if o.data and hasattr(o.data, 'materials') for m in o.data.materials if m})
    data = lambda o: g['meshes'].get(o.data.name) or g['threads'].get(o.data.name) if o.data else ''
    product = H([(o.name, data(o), g['placement'].get(o.name)) for o in sorted(prod, key=lambda o: o.name)], [(m, g['materials'].get(m)) for m in used(prod)],
                sorted((k, v) for k, v in g['materials'].items() if k.startswith('group ')))
    out = {}
    for s in bpy.data.scenes:
        if not (s.camera and 'pose' in s and s.name[:2].isdigit() and s.name[0] == '0'):
            continue
        own = sorted((o for o in s.collection.all_objects if o.name not in names and o != s.camera), key=lambda o: o.name)
        link = lambda o: [sorted(x.name for x in c.all_objects) if c else 0 for c in (o.light_linking.receiver_collection, o.light_linking.blocker_collection)]
        out[s.name] = H(product, scene(s), [(o.name, o.type, q(np.array(o.matrix_basis).ravel(), 1e-6), o.hide_render, o.visible_camera, o.visible_diffuse, o.visible_glossy, o.visible_shadow, o.visible_transmission, link(o),
                                             g['lights'].get(o.data.name) if o.type == 'LIGHT' else g['meshes'].get(o.data.name) if o.type == 'MESH' else '') for o in own], [(m, g['materials'].get(m)) for m in used(own)])
    return out


if __name__ == '__main__':
    G = groups()
    for k, v in G.items():
        print(f'PRINT {k:10s} {len(v):4d} items  {H(sorted(v.items()))}')
    P = photo_codes(G)
    for k, v in sorted(P.items()):
        print(f'PHOTO {k:22s} {v}')
    for a in sys.argv:
        if a.endswith('.json'):
            json.dump(dict(G, photos=P), open(a, 'w'), indent=0, sort_keys=True)
