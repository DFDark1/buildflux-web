"""Mechanical hierarchy. All motion is driven by plain numbers on AUREL_H1_ROOT, using
simple driver expressions that need no Python permission when the file is opened."""
import bpy
import config as C
from config import UNIT
from geometry import shapes as S

R2D = 0.017453292519943295

# name: (default, min, max, description)
CONTROLS = {
    'extend_L': (C.EXTEND_REST, 0., C.EXTEND_MAX, 'Slider extension left, mm'),
    'extend_R': (C.EXTEND_REST, 0., C.EXTEND_MAX, 'Slider extension right, mm'),
    'swivel_L': (0., -12., 90., 'Swivel left, degrees (90 = flat for travel)'),
    'swivel_R': (0., -12., 90., 'Swivel right, degrees (90 = flat for travel)'),
    'tilt_L': (0., -22., 22., 'Tilt left, degrees (positive = lower edge inwards)'),
    'tilt_R': (0., -22., 22., 'Tilt right, degrees (positive = lower edge inwards)'),
    'flex': (0., 0., 1., 'Headband opening: 0 relaxed, 1 worn'),
    'cushion_L': (0., 0., 1., 'Left cushion removed'),
    'cushion_R': (0., 0., 1., 'Right cushion removed'),
    'explode_L': (0., 0., 1., 'Exploded left ear cup'),
    'explode_R': (0., 0., 1., 'Exploded right ear cup'),
    'crown': (0., -360., 360., 'Volume crown rotation, degrees'),
    'press_play': (0., 0., 1., 'Multifunction key pressed'),
    'press_power': (0., 0., 1., 'Power key pressed'),
    'press_anc': (0., 0., 1., 'Noise-cancelling key pressed'),
}

# exploded travel along the cup axis in mm, outwards positive
LAYERS = {
    'Cushion': -174., 'MountRing': -130., 'Mesh': -105., 'Baffle': -80., 'Diaphragm': -56., 'VoiceCoil': -44., 'Basket': -28.,
    'Magnet': -9., 'Damping': 11., 'Chamber': 34., 'Board': 61., 'Battery': 76., 'Frame': 90., 'Housing': 126., 'Faceplate': 178.,
}


def empty(name, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), size=8, kind='PLAIN_AXES'):
    e = bpy.data.objects.new(name, None)
    coll.objects.link(e)
    e.empty_display_type, e.empty_display_size = kind, size * UNIT
    e.parent = parent
    e.location = [v * UNIT for v in loc]
    e.rotation_euler = rot
    return e


def drive(target, path, index, expr, root, **vars):
    fc = target.driver_add(path, index) if index is not None else target.driver_add(path)
    d = fc.driver
    d.type = 'SCRIPTED'
    for v, prop in vars.items():
        x = d.variables.new()
        x.name = v
        x.targets[0].id = root
        x.targets[0].data_path = f'["{prop}"]'
    d.expression = expr
    return fc


def flex_modifier(o, root):
    """Blend between the relaxed and the opened headband shape."""
    g = bpy.data.node_groups.get('AUREL_Flex')
    if not g:
        g = bpy.data.node_groups.new('AUREL_Flex', 'GeometryNodeTree')
        g.is_modifier = True
        g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
        f = g.interface.new_socket('Flex', in_out='INPUT', socket_type='NodeSocketFloat')
        f.min_value, f.max_value = 0, 1
        g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
        n = g.nodes
        i, u = n.new('NodeGroupInput'), n.new('NodeGroupOutput')
        a = n.new('GeometryNodeInputNamedAttribute'); a.data_type = 'FLOAT_VECTOR'; a.inputs[0].default_value = 'flex_offset'
        k = n.new('ShaderNodeVectorMath'); k.operation = 'SCALE'
        s = n.new('GeometryNodeSetPosition')
        g.links.new(i.outputs[0], s.inputs['Geometry'])
        g.links.new(a.outputs[0], k.inputs[0]); g.links.new(i.outputs[1], k.inputs[3])
        g.links.new(k.outputs[0], s.inputs['Offset']); g.links.new(s.outputs[0], u.inputs[0])
    m = o.modifiers.new('Flex', 'NODES')
    m.node_group = g
    ident = [x.identifier for x in g.interface.items_tree if x.item_type == 'SOCKET' and x.name == 'Flex'][0]
    drive(o, f'modifiers["Flex"].properties.inputs.{ident}.value', None, 'f', root, f='flex')


class Rig:
    def __init__(self, coll):
        self.c = coll
        self.path = S.rest_path()
        ch = S.chain()
        self.open = self.path.flexed(self.spread(ch), ch['pivot'] - ch['sleeve'])
        r = self.root = empty('AUREL_H1_ROOT', coll, size=60, kind='CUBE')
        for k, (v, lo, hi, txt) in CONTROLS.items():
            r[k] = v
            r.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi, description=txt, default=v)
        self.headband = empty('RIG_Headband', coll, r, size=12)
        self.L, self.R = self.side(+1, ch), self.side(-1, ch)
        r['worn_tilt'] = round(self.open.turn + 2.5, 2)                        # tilt that keeps worn cups on the head

    def spread(self, ch):
        """How far each strap end moves out so that the cushions meet a real head."""
        rest = C.CUP_X - C.CUSHION_T
        return C.HEAD_HALF - 2.5 - rest

    def side(self, s, ch):
        n = 'L' if s > 0 else 'R'
        o = {}
        e = self.path.S
        P0, _, N0 = self.path.at(e)
        P1, _, N1 = self.open.at(e)
        turn = float(self.open.a[-1] - self.path.a[-1])                       # change of end angle
        # strap end: follows the bow when it opens
        end = o['end'] = empty(f'RIG_BandEnd_{n}', self.c, self.headband, (s * P0[0], 0, P0[1]), size=6)
        for ax, a, b in ((0, s * P0[0], s * P1[0]), (2, P0[1], P1[1])):
            drive(end, 'location', ax, f'{a * UNIT:.9f} + f * {(b - a) * UNIT:.9f}', self.root, f='flex')
        drive(end, 'rotation_euler', 1, f'f * {s * turn:.9f}', self.root, f='flex')
        # slider: turns about the centre of its guide arc
        c = P0 - N0 * C.SLIDER_R
        d = c - P0
        sl = o['slider'] = empty(f'RIG_Slider_{n}', self.c, end, (s * d[0], 0, d[1]), size=5, kind='CIRCLE')
        drive(sl, 'rotation_euler', 1, f'(e - {C.EXTEND_REST}) / {C.SLIDER_R} * {s}', self.root, e=f'extend_{n}')
        # swivel: vertical axis through the barrel
        q = ch['seam'] - c
        sw = o['swivel'] = empty(f'RIG_Swivel_{n}', self.c, sl, (s * q[0], 0, q[1]), (0, s * ch['lean'], 0), 7, 'SINGLE_ARROW')
        drive(sw, 'rotation_euler', 2, f'a * {s * R2D:.9f}', self.root, a=f'swivel_{n}')
        sw.rotation_mode = 'ZYX'                                              # swivel about the leaning axis
        # tilt: axis through both pivot eyes
        tl = o['tilt'] = empty(f'RIG_Tilt_{n}', self.c, sw, (0, 0, -C.BARREL_TOP), size=7)
        drive(tl, 'rotation_euler', 1, f'{-s * ch["lean"]:.9f} + a * {s * R2D:.9f}', self.root, a=f'tilt_{n}')
        o['cup'] = empty(f'RIG_Cup_{n}', self.c, tl, (-s * C.YOKE_W, 0, -C.PIVOT_Z), size=10)
        for lay, mm in LAYERS.items():
            x = o[lay] = empty(f'LAYER_{n}_{lay}', self.c, o['cup'], size=3)
            if lay == 'Cushion':
                drive(x, 'location', 0, f'{s * UNIT} * ({mm} * e - 46 * c)', self.root, e=f'explode_{n}', c=f'cushion_{n}')
            else:
                drive(x, 'location', 0, f'{s * UNIT * mm:.9f} * e', self.root, e=f'explode_{n}')
        return o
