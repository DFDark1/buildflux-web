"""Fingerprint of everything in a file that can change the picture.

    blender -b --factory-startup file.blend -P scripts/verification/fingerprint.py

Prints one short code per scene. If a shot has the same code in two files, both render
the same image. Used to show that a fresh build from the scripts equals the master.
"""
import hashlib
import warnings
import bpy
import numpy as np

warnings.simplefilter('ignore', DeprecationWarning)      # use_nodes is read like every other setting

PLAIN = ('BOOLEAN', 'INT', 'FLOAT', 'ENUM', 'STRING')
# file bookkeeping, and settings that only concern the working view
SKIP = {'filepath', 'session_uid', 'users', 'tag', 'use_fake_user', 'name_full', 'is_evaluated', 'frame_path',
        'diffuse_color', 'specular_color', 'specular_intensity', 'metallic', 'roughness', 'display_size', 'preview_render_type'}
NODE_LAYOUT = ('location', 'width', 'height', 'dimensions', 'select', 'show', 'bl_', 'color', 'warning')


def value(v):
    if isinstance(v, float):
        return repr(round(v, 5) + 0.0)
    if isinstance(v, set):
        return repr(sorted(v))
    if hasattr(v, '__len__') and not isinstance(v, str):
        return '[' + ','.join(value(x) for x in v) + ']'
    return repr(v)


def settings(x, skip=()):
    """All plain settings of a data block or node."""
    return '|'.join(f'{p.identifier}={value(getattr(x, p.identifier))}' for p in x.bl_rna.properties
                    if p.type in PLAIN and p.identifier not in SKIP and not p.identifier.startswith(tuple(skip)))


def nodes(tree):
    if not tree:
        return '-'
    out = []
    for n in by_name(tree.nodes):
        out.append(n.bl_idname + '|' + settings(n, NODE_LAYOUT))
        out += [f'{s.identifier}={value(s.default_value)}' for s in list(n.inputs) + list(n.outputs) if getattr(s, 'default_value', None) is not None]
        if getattr(n, 'color_ramp', None):
            out += [value(e.position) + value(e.color) for e in n.color_ramp.elements]
    return ';'.join(out + sorted(f'{l.from_node.name}.{l.from_socket.identifier}>{l.to_node.name}.{l.to_socket.identifier}' for l in tree.links))


def array(collection, attribute, size, kind=np.float32, digits=None):
    a = np.empty(len(collection) * size, kind)
    collection.foreach_get(attribute, a)
    return (a if digits is None else a.round(digits) + 0.0).tobytes()


def linked(light):
    """Objects a light is limited to or kept away from."""
    c = light.light_linking.receiver_collection
    if not c:
        return '-'
    pairs = list(zip(c.children, c.collection_children)) + list(zip(c.objects, c.collection_objects))
    return ','.join(sorted(f'{x.name}:{h.light_linking.link_state}' for x, h in pairs))


def by_name(items):
    return sorted(items, key=lambda x: x.name)


def code(*parts):
    h = hashlib.sha256()
    for p in parts:
        h.update(p if isinstance(p, bytes) else p.encode())
        h.update(b'/')
    return h.hexdigest()


mesh = {m.name: code(array(m.vertices, 'co', 3, digits=8), array(m.loops, 'vertex_index', 1, np.int32), array(m.polygons, 'material_index', 1, np.int32),
                     array(m.corner_normals, 'vector', 3, digits=4)) for m in bpy.data.meshes}
material = {m.name: code(settings(m), nodes(m.node_tree)) for m in bpy.data.materials}
light = {l.name: code(settings(l), nodes(l.node_tree)) for l in bpy.data.lights}
camera = {c.name: code(settings(c, ('show',)), settings(c.dof)) for c in bpy.data.cameras}


def data(o):
    if o.type == 'MESH':
        return mesh[o.data.name] + ','.join(material[s.material.name] if s.material else '-' for s in o.material_slots)
    if o.type == 'LIGHT':
        return light[o.data.name]
    if o.type == 'CAMERA':
        return camera[o.data.name]
    if o.instance_type == 'COLLECTION' and o.instance_collection:          # the underside shows a turned copy
        return code(*(x for p in by_name(o.instance_collection.all_objects) for x in entry(p)))
    return o.type


def entry(o):
    return (o.name, data(o), value([list(r) for r in o.matrix_world]), linked(o),
            value([o.visible_camera, o.visible_diffuse, o.visible_glossy, o.visible_transmission, o.visible_shadow, o.hide_render]))


out = []
for sc in by_name(bpy.data.scenes):
    parts = [settings(x) for x in (sc.render, sc.render.image_settings, sc.view_settings, sc.display_settings, sc.cycles)]
    parts += [sc.camera.name if sc.camera else '-', nodes(sc.world.node_tree) if sc.world else '-']
    for o in by_name(sc.objects):
        parts += entry(o)
    out.append(f'{sc.name}:{code(*parts)[:12]}')
print('FINGERPRINT ' + '  '.join(out))
