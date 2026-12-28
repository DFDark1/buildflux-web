"""AUREL studio. One scene per photograph, each with its own light set, camera and pose.

Softboxes are area lights with a diffused falloff, sized by radiance: a white card in
front of a softbox of radiance 1.0 renders as white. Positions are given from the
photographer's point of view: azimuth to the right of the camera, elevation, distance.
"""
import json
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector
from config import UNIT, COLORS
from materials.library import T, lin

WARM = (1.0, .965, .92)
SOFT = (1.0, .98, .95)
DAY = (1.0, 1.0, 1.0)


class Set:
    def __init__(self, name, product, pose=None, res=(3840, 2160), far=0.0, edition=0, samples=256, world=(.30, SOFT)):
        old = bpy.data.scenes.get(name)
        if old:
            for c in list(old.collection.children):
                if c.name.startswith(('LIGHTING_', 'CAMERAS_', 'STUDIO_')):
                    for o in list(c.objects):
                        bpy.data.objects.remove(o)
                    bpy.data.collections.remove(c)
            bpy.data.scenes.remove(old)
        sc = self.sc = bpy.data.scenes.new(name)
        sc.collection.children.link(product)
        self.tag = name.split('_')[0]
        self.c = {}
        for k in ('LIGHTING', 'CAMERAS', 'STUDIO'):
            c = bpy.data.collections.new(f'{k}_{self.tag}')
            sc.collection.children.link(c)
            self.c[k] = c
        sc.unit_settings.system, sc.unit_settings.length_unit = 'METRIC', 'MILLIMETERS'
        sc['aurel_edition'], sc['aurel_far'] = float(edition), float(far)
        sc['pose'] = json.dumps(pose or {})
        r = sc.render
        r.engine = 'CYCLES'
        r.resolution_x, r.resolution_y, r.resolution_percentage = *res, 100
        r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGB', '8'
        r.image_settings.compression = 60
        r.dither_intensity = 1.0
        r.film_transparent = False
        r.use_persistent_data = False
        y = sc.cycles
        y.device, y.samples, y.adaptive_threshold, y.use_adaptive_sampling = 'GPU', samples, .01, True
        y.use_denoising, y.denoising_input_passes, y.denoising_prefilter = True, 'RGB_ALBEDO_NORMAL', 'ACCURATE'
        y.max_bounces, y.diffuse_bounces, y.glossy_bounces, y.transmission_bounces, y.transparent_max_bounces = 10, 5, 6, 4, 8
        y.sample_clamp_indirect, y.sample_clamp_direct = 6.0, 0.0
        y.blur_glossy = .2
        y.caustics_reflective = y.caustics_refractive = False
        y.use_light_tree = True
        sc.cycles_curves.shape = 'THICK'
        sc.view_settings.view_transform, sc.view_settings.look = 'Standard', 'None'
        sc.view_settings.exposure, sc.view_settings.gamma = 0.0, 1.0
        for m in ('use_stamp_date', 'use_stamp_time', 'use_stamp_render_time', 'use_stamp_frame', 'use_stamp_scene', 'use_stamp_camera', 'use_stamp_filename', 'use_stamp_memory', 'use_stamp_hostname'):
            if hasattr(r, m):
                setattr(r, m, False)
        w = bpy.data.worlds.new(f'WORLD_{self.tag}')
        w.use_nodes = True
        t = T(w.node_tree); w.node_tree.nodes.clear()
        b = t.node('ShaderNodeBackground', ((*world[1], 1), world[0]))
        o = t.node('ShaderNodeOutputWorld'); w.node_tree.links.new(b.outputs[0], o.inputs[0])
        sc.world = w
        self.aim, self.az0, self.dist = Vector((0, 0, .095)), 0, 1.2

    # --- camera ---------------------------------------------------------------
    def camera(self, target, az, el, dist, lens, fstop=None, focus=None, shift=(0, 0), roll=0, ortho=None):
        """az: 0 looks at the front of the wearer, +90 at the left cup (world +x)."""
        self.aim = Vector([v * UNIT for v in target])
        self.az0 = az
        d = self._dir(az, el)
        cam = bpy.data.cameras.new(f'CAM_{self.tag}')
        o = self.cam = bpy.data.objects.new(f'CAM_{self.tag}', cam)
        self.c['CAMERAS'].objects.link(o)
        o.location = self.aim + d * dist * UNIT
        o.rotation_euler = ((-d).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(math.radians(roll), 3, 'Z')).to_euler()
        cam.lens, cam.sensor_width, cam.clip_start, cam.clip_end = lens, 36, .01, 30
        cam.shift_x, cam.shift_y = shift
        if ortho:
            cam.type, cam.ortho_scale = 'ORTHO', ortho * UNIT
        if fstop:
            cam.dof.use_dof, cam.dof.aperture_fstop, cam.dof.aperture_blades = True, fstop, 0
            f = Vector([v * UNIT for v in (focus or target)])
            cam.dof.focus_distance = (f - o.location).dot(-d)
        self.sc.camera = o
        return o

    @staticmethod
    def _dir(az, el):
        a, e = math.radians(az), math.radians(el)
        return Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))

    def place(self, az, el, dist, about=None):
        """Point at azimuth `az` to the right of the camera."""
        c = self.aim if about is None else Vector([v * UNIT for v in about])
        return c + self._dir(self.az0 + az, el) * dist * UNIT, c

    # --- light ----------------------------------------------------------------
    def box(self, name, az, el, dist, size, L, color=SOFT, soft=(.22, .22), ramp=None, about=None, tilt=0, spread=180, only=None, avoid=None, diffuse=True, glossy=True):
        """Softbox. soft: share of each side used for the falloff; ramp: (start, end) brightness across the width."""
        loc, tgt = self.place(az, el, dist, about)
        l = bpy.data.lights.new(f'{name}_{self.tag}', 'AREA')
        l.shape, l.size, l.size_y = 'RECTANGLE', size[0] * UNIT, size[1] * UNIT
        l.energy, l.color = math.pi * l.size * l.size_y * L, color
        l.spread = math.radians(spread)
        o = bpy.data.objects.new(f'{name}_{self.tag}', l)
        self.c['LIGHTING'].objects.link(o)
        o.location = loc
        o.rotation_euler = ((tgt - loc).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(math.radians(tilt), 3, 'Z')).to_euler()
        o.visible_camera, o.visible_diffuse, o.visible_glossy = False, diffuse, glossy
        l.use_nodes = True
        nt = l.node_tree; nt.nodes.clear(); t = T(nt)
        u, v, _ = t.xyz(t.node('ShaderNodeNewGeometry').outputs['Parametric'])
        k = 1.0
        for c, s in ((u, soft[0]), (v, soft[1])):
            if s > 0:
                e = t.sub(.5, t.m('ABSOLUTE', t.sub(c, .5)))
                k = t.mul(k, t.step(e, 0., s)) if k != 1.0 else t.step(e, 0., s)
        if ramp:
            r = t.lin(u, 0., 1., ramp[0], ramp[1])
            k = t.mul(k, r) if k != 1.0 else r
        em = t.node('ShaderNodeEmission', {'Strength': k})
        ou = t.node('ShaderNodeOutputLight'); nt.links.new(em.outputs[0], ou.inputs[0])
        if only or avoid:
            c = bpy.data.collections.new(f'LINK_{name}_{self.tag}')
            for x in (only or avoid):
                c.objects.link(x)
            if avoid:
                for x in c.collection_objects:
                    x.light_linking.link_state = 'EXCLUDE'
            o.light_linking.receiver_collection = c
        return o

    def card(self, name, az, el, dist, size, color='F2EFE9', about=None, tilt=0, rough=1.0, camera=False):
        """Reflector (light colour) or flag (dark colour). Flags only exist in reflections:
        they shape the metal without printing a shadow on the set."""
        loc, tgt = self.place(az, el, dist, about)
        a, b = size[0] / 2 * UNIT, size[1] / 2 * UNIT
        me = bpy.data.meshes.new(f'{name}_{self.tag}')
        me.from_pydata([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)], [], [(0, 1, 2, 3)])
        key = f'AUR_Studio_Card_{color}'
        m = bpy.data.materials.get(key)
        if not m:
            m = bpy.data.materials.new(key); m.use_nodes = True
            m.node_tree.nodes.clear(); t = T(m.node_tree)
            t.out(t.node('ShaderNodeBsdfDiffuse', ((*lin(color), 1),)).outputs[0])
        me.materials.append(m)
        o = bpy.data.objects.new(f'{name}_{self.tag}', me)
        self.c['STUDIO'].objects.link(o)
        o.location = loc
        o.rotation_euler = ((tgt - loc).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(math.radians(tilt), 3, 'Z')).to_euler()
        o.visible_camera = camera
        if sum(lin(color)) < .6:
            o.visible_shadow = o.visible_diffuse = False
        return o

    def cyc(self, wall, floor, radius=260, width=5200, color=COLORS['studio'], turn=None, height=2600, front=1800, rough=.9):
        """Seamless paper sweep: wall `wall` mm behind the aim point, floor at height `floor` (world z)."""
        a = np.linspace(0, np.pi / 2, 40)
        pr = [(-front, 0)] + [(wall - radius + radius * np.sin(x), radius - radius * np.cos(x)) for x in a] + [(wall, height)]
        V, F = [], []
        xs = np.linspace(-width / 2, width / 2, 3)
        for x in xs:
            V += [(x, y, z) for y, z in pr]
        n = len(pr)
        for i in range(2):
            F += [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for j in range(n - 1)]
        me = bpy.data.meshes.new(f'Sweep_{self.tag}')
        me.from_pydata([tuple(c * UNIT for c in v) for v in V], [], F)
        for p in me.polygons:
            p.use_smooth = True
        m = bpy.data.materials.new(f'AUR_Studio_Sweep_{self.tag}'); m.use_nodes = True; m.node_tree.nodes.clear()
        t = T(m.node_tree)
        t.out(t.principled(Base_Color=lin(color), Roughness=rough, Specular_IOR_Level=.25))
        me.materials.append(m)
        o = bpy.data.objects.new(f'Sweep_{self.tag}', me)
        self.c['STUDIO'].objects.link(o)
        o.location = (self.aim.x, self.aim.y, floor * UNIT)
        o.rotation_euler = (0, 0, math.radians(self.az0 if turn is None else turn))
        self.sweep = o
        return o

    def wash(self, L, az=-40, el=38, dist=1500, size=(1100, 800), color=SOFT, about=None):
        """Light that only reaches the backdrop: sets the paper tone independently of the product."""
        return self.box('Wash', az, el, dist, size, L, color, soft=(.4, .4), only=[self.sweep], about=about)


def apply_pose(sc):
    """Move the product rig into the pose stored in a scene."""
    from articulation.rig import CONTROLS
    root = bpy.data.objects['AUREL_H1_ROOT']
    pose = json.loads(sc.get('pose', '{}'))
    for k, (v, *_r) in CONTROLS.items():
        root[k] = float(pose.get(k, v))
    root.location = [v * UNIT for v in pose.get('location', (0, 0, 0))]
    root.rotation_mode = 'XYZ'
    root.rotation_euler = [math.radians(v) for v in pose.get('rotation', (0, 0, 0))]
    root.update_tag()
    show = pose.get('only')
    keep = None
    if show:
        keep = set(bpy.data.objects[f'RIG_Cup_{show}'].children_recursive)
    hide = tuple(pose.get('hide', ()))
    for o in root.children_recursive:
        if o.type in ('MESH', 'CURVES'):
            o.hide_render = bool((keep is not None and o not in keep) or (hide and o.name.startswith(hide)))
    return root


def build_all(product):
    from lighting import shots
    for fn in shots.SHOTS.values():
        fn(product)
