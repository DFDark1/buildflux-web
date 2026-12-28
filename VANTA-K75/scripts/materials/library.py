"""Procedural material library, OBSIDIAN edition.

Texture detail is defined in real millimetres in object space, so grain keeps
its physical size in every shot. Colours come from config.COLORS and are
treated as the perceived colour under neutral light (Standard view transform).
"""
import bpy
import config as C


def lin(hexcol, gain=1.0):
    h = hexcol.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(gain * (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in v) + (1.0,)


class Tree:
    """Tiny node-graph helper."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.p = self.add('ShaderNodeBsdfPrincipled')
        self.link(self.p.outputs[0], self.out.inputs[0])
        self.x = 0

    def add(self, kind, inputs=None, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.put(n.inputs[k], v)
        return n

    def put(self, sock, v):
        if hasattr(v, 'is_output'):
            self.link(v, sock)
        else:
            sock.default_value = v

    def link(self, a, b):
        self.t.links.new(a, b)

    def set(self, **kw):
        for k, v in kw.items():
            self.put(self.p.inputs[k.replace('_', ' ')], v)
        return self

    def flat(self, colour=None, rough=None):
        """Plain values that stand in for node graphs in formats such as glTF."""
        if colour is not None:
            self.m['flat_colour'] = [float(c) for c in colour[:3]]
        if rough is not None:
            self.m['flat_rough'] = float(rough)
        return self

    # -- reusable pieces -----------------------------------------------------
    def coords(self, vary=True):
        """Object space in millimetres, shifted per object so no two parts match."""
        tc = self.add('ShaderNodeTexCoord')
        s = self.add('ShaderNodeVectorMath', operation='SCALE')
        self.link(tc.outputs['Object'], s.inputs[0]); s.inputs['Scale'].default_value = 1 / C.UNIT
        if not vary:
            return s.outputs[0]
        oi = self.add('ShaderNodeObjectInfo')
        r = self.add('ShaderNodeMath', {0: oi.outputs['Random'], 1: 913.0}, operation='MULTIPLY')
        a = self.add('ShaderNodeVectorMath', {0: s.outputs[0], 1: r.outputs[0]}, operation='ADD')
        return a.outputs[0]

    def noise(self, vec, per_mm, detail=2.0, rough=.5):
        return self.add('ShaderNodeTexNoise', {'Vector': vec, 'Scale': per_mm, 'Detail': detail, 'Roughness': rough}).outputs[0]

    def maprange(self, v, a, b, lo=.3, hi=.7):
        return self.add('ShaderNodeMapRange', {0: v, 1: lo, 2: hi, 3: a, 4: b}).outputs[0]

    def bump(self, h, microns, normal=None, strength=1.0):
        n = self.add('ShaderNodeBump', {'Strength': strength, 'Distance': microns * 1e-6, 'Height': h})
        if normal is not None:
            self.link(normal, n.inputs['Normal'])
        return n.outputs[0]


def pbt(name, hexcol, sss=0.0, rough=.56, pigment=1.0, spec=.36):
    """Matte moulded PBT: spark-eroded tool texture, faint gloss variation.
    pigment: the hex value is the colour the eye should see, so dark plastics
    get a darker pigment to make room for the light their surface reflects."""
    T = Tree(name)
    v = T.coords()
    fine, mid, wide = T.noise(v, 10.0, 2.0, .55), T.noise(v, 3.2, 2.0), T.noise(v, .16, 1.0)
    oi = T.add('ShaderNodeObjectInfo')
    tone = T.add('ShaderNodeMath', {0: T.maprange(mid, .965, 1.035), 1: T.add('ShaderNodeMapRange', {0: oi.outputs['Random'], 1: 0, 2: 1, 3: .975, 4: 1.025}).outputs[0]}, operation='MULTIPLY')
    col = T.add('ShaderNodeVectorMath', operation='SCALE')
    col.inputs[0].default_value = lin(hexcol, pigment)[:3]
    T.link(tone.outputs[0], col.inputs['Scale'])
    n = T.bump(wide, 26, strength=.6)
    n = T.bump(mid, 3.0, n)
    n = T.bump(fine, 15.0, n)
    T.set(Base_Color=col.outputs[0], Roughness=T.maprange(mid, rough - .035, rough + .035), IOR=1.53, Specular_IOR_Level=spec, Normal=n)
    T.flat(lin(hexcol, pigment), rough)
    if sss:
        T.set(Subsurface_Weight=sss, Subsurface_Scale=.0006)
        T.p.inputs['Subsurface Radius'].default_value = (1.0, .28, .10)
    return T.m


def anodised(name, colour, rough=.40, grain=1.0, cutter=0.0):
    """Bead-blasted, hard-anodised aluminium. cutter: depth of tool marks in microns."""
    T = Tree(name)
    v = T.coords()
    fine, mid, wide = T.noise(v, 11.0, 2.0, .6), T.noise(v, 2.4, 2.0), T.noise(v, .035, 2.0)
    n = T.bump(mid, 2.2 * grain)
    n = T.bump(fine, 5.2 * grain, n)
    if cutter:
        # a machined edge has no blasted texture. Its tool marks are stripes of constant
        # height, so they run parallel to the edge all the way round the case
        s = T.add('ShaderNodeVectorMath', {0: v, 1: (.05, .05, 13.0)}, operation='MULTIPLY')
        marks = T.noise(s.outputs[0], 1.0, 2.0, .6)
        n = T.bump(marks, cutter, n)
        r = T.maprange(marks, rough - .038, rough + .038)
    else:
        r = T.add('ShaderNodeMath', {0: T.maprange(mid, rough - .025, rough + .025), 1: T.maprange(wide, -.018, .018)}, operation='ADD').outputs[0]
    T.set(Base_Color=colour, Metallic=1.0, Roughness=r, Normal=n)
    T.p.inputs['Specular Tint'].default_value = (.60, .605, .62, 1)      # damped grazing edge of the oxide layer
    T.flat(rough=rough)
    return T.m


def metal(name, colour, rough, scratch=0.0, per_mm=1.0, aniso=0.0):
    T = Tree(name)
    v = T.coords()
    T.set(Base_Color=(*colour, 1), Metallic=1.0, Roughness=T.maprange(T.noise(v, per_mm, 3), rough * .85, rough * 1.15))
    T.flat(rough=rough)
    if scratch:
        st = T.add('ShaderNodeVectorMath', {0: v, 1: (.05, 9.0, 9.0)}, operation='MULTIPLY')
        T.set(Normal=T.bump(T.noise(st.outputs[0], 1.6, 3, .65), scratch))
    if aniso:
        T.set(Anisotropic=aniso)
    return T.m


def plastic(name, hexcol, rough=.4, bump=0.0, per_mm=8.0, ior=1.5, gain=1.0):
    T = Tree(name)
    T.set(Base_Color=lin(hexcol, gain), Roughness=rough, IOR=ior)
    if bump:
        T.set(Normal=T.bump(T.noise(T.coords(), per_mm, 3, .6), bump))
    return T.m


def polycarbonate(name):
    """Clear switch shell. A little emission stands in for LED light carried by
    the light guide; its level is the BACKLIGHT value."""
    T = Tree(name)
    n = T.noise(T.coords(), 1.2, 2)
    T.set(Base_Color=(.93, .925, .91, 1), Transmission_Weight=1.0, IOR=1.585, Roughness=T.maprange(n, .10, .20))
    T.flat(rough=.15)
    lv = T.add('ShaderNodeValue'); lv.name = lv.label = 'BACKLIGHT'
    lv.outputs[0].default_value = 0.0
    T.set(Emission_Color=lin(C.COLORS['backlight']), Emission_Strength=lv.outputs[0])
    return T.m


def emitter(name, hexcol, level, body='#FFFFFF', falloff=None):
    """Lit diffuser. falloff: half length in mm over which the segment dims."""
    T = Tree(name)
    lv = T.add('ShaderNodeValue'); lv.name = lv.label = 'LEVEL'
    lv.outputs[0].default_value = level
    s = lv.outputs[0]
    if falloff:
        tc = T.add('ShaderNodeTexCoord')
        x = T.add('ShaderNodeSeparateXYZ', {0: tc.outputs['Object']}).outputs[0]
        a = T.add('ShaderNodeMath', {0: x}, operation='ABSOLUTE').outputs[0]
        f = T.add('ShaderNodeMapRange', {0: a, 1: falloff * .25 * C.UNIT, 2: falloff * C.UNIT, 3: 1.0, 4: .55}, interpolation_type='SMOOTHSTEP').outputs[0]
        s = T.add('ShaderNodeMath', {0: s, 1: f}, operation='MULTIPLY').outputs[0]
    T.set(Base_Color=lin(body), Roughness=.38, Emission_Color=lin(hexcol), Emission_Strength=s)
    return T.m


def foam(name, hexcol, per_mm, depth, rough=.95):
    T = Tree(name)
    v = T.coords(False)
    cell = T.add('ShaderNodeTexVoronoi', {'Vector': v, 'Scale': per_mm})
    c = T.maprange(cell.outputs[0], .55, 1.15, 0.0, .6)
    col = T.add('ShaderNodeVectorMath', operation='SCALE'); col.inputs[0].default_value = lin(hexcol)[:3]
    T.link(c, col.inputs['Scale'])
    T.set(Base_Color=col.outputs[0], Roughness=rough, Specular_IOR_Level=.25, Normal=T.bump(cell.outputs[0], depth))
    T.flat(lin(hexcol, .35))
    return T.m


def build():
    """Create the full library. Returns {key: material}."""
    K = C.COLORS
    m = {}
    m['alpha'] = pbt('PBT_Alpha_Charcoal', K['alpha'], rough=.55, pigment=.72)
    m['mod'] = pbt('PBT_Modifier_Black', K['mod'], rough=.63, pigment=.50, spec=.20)     # drier finish
    m['accent'] = pbt('PBT_Accent_Orange', K['accent'], sss=.12, rough=.52)
    m['legend'] = pbt('PBT_Legend_White', K['legend'], rough=.47)
    m['accent_legend'] = pbt('PBT_Legend_Black', K['accent_legend'], rough=.55, pigment=.45, spec=.20)
    m['upper'] = anodised('Aluminium_Upper_Graphite', (.0400, .0403, .0416, 1), .40)
    m['lower'] = anodised('Aluminium_Lower_Graphite', (.0370, .0373, .0385, 1), .43)
    m['cut'] = anodised('Aluminium_Cut_Chamfer', (.120, .1208, .1240, 1), .25, grain=.03, cutter=1.0)
    m['engraved'] = metal('Aluminium_Engraving', (.46, .465, .48), .34, per_mm=6)
    m['plate'] = metal('Aluminium_Plate_Satin', (.74, .745, .755), .30, scratch=1.2, per_mm=3)
    m['idplate'] = metal('ID_Plate_Black_Anodised', (.0300, .0302, .0310), .30, scratch=2.2, per_mm=3)
    m['etch'] = plastic('Laser_Etch', '#C9C8C2', .55, bump=2, per_mm=12)
    m['screw'] = metal('Steel_Black_Oxide', (.105, .105, .11), .30, per_mm=5)
    m['steel'] = metal('Steel_Polished', (.62, .61, .59), .20, per_mm=5)
    m['nickel'] = metal('Nickel_Magnet', (.70, .67, .62), .16, per_mm=4)
    m['gold'] = metal('Gold_Plating', (.95, .66, .28), .24, per_mm=6)
    m['tin'] = metal('Tin_Leads', (.66, .66, .67), .32, per_mm=8)
    m['stem'] = plastic('POM_Stem_Orange', K['stem'], .34, bump=1.0)
    m['pc'] = polycarbonate('Polycarbonate_Clear')
    m['nylon'] = plastic('Nylon_Switch_Base', '#1E1F23', .44, bump=2.5)
    m['stab'] = plastic('Nylon_Stabiliser', '#16171A', .42, bump=2.0)
    m['mask'] = plastic('PCB_Mask_Matte_Black', K['pcb'], .46, bump=1.5, per_mm=3)
    m['trace'] = plastic('PCB_Trace_Under_Mask', '#1D2125', .38)
    m['fr4'] = plastic('PCB_Laminate_Edge', '#2A2822', .75, bump=6)
    m['silk'] = plastic('PCB_Silkscreen', '#BFC0BC', .7)
    m['ic'] = plastic('IC_Epoxy', '#0D0E10', .52, bump=3)
    m['ceramic'] = plastic('Ceramic_Passive', '#6B5B49', .55)
    m['insulator'] = plastic('USB_Insulator', '#0B0B0C', .45)
    m['foam_top'] = foam('Foam_Plate_Poron', '#3C3D41', 3.2, 45)
    m['foam_bot'] = foam('Silicone_Case_Layer', '#77797C', 7.0, 7, rough=.72)
    m['gasket'] = plastic('Silicone_Gasket_Orange', '#C8461A', .62, bump=4)
    m['rubber'] = plastic('Rubber_Foot', '#121213', .80, bump=9, per_mm=6)
    m['status'] = emitter('Status_Diffuser', K['status'], 1.0, '#7A3A22', falloff=C.STATUS_SEG[0] / 2)
    m['led'] = emitter('LED_Lens', K['backlight'], 1.0)
    solid = dict(alpha=K['alpha'], mod=K['mod'], accent=K['accent'], legend=K['legend'], accent_legend=K['accent_legend'], upper='#33343A', lower='#292A2E',
                 cut='#6E7076', engraved='#A8AAAE', plate='#C9CACD', idplate='#1D1E21', etch='#C9C8C2', screw='#4A4B4F', steel='#B9B8B4', nickel='#D8D2C6',
                 gold='#D9A441', tin='#A7A8AA', stem=K['stem'], pc='#9FB4C4', nylon='#3A3C44', stab='#24262C', mask='#15181B', trace='#2B3036', fr4='#4D4A3C',
                 silk='#BFC0BC', ic='#0D0E10', ceramic='#6B5B49', insulator='#0B0B0C', foam_top='#77797F', foam_bot='#A2A4A8', gasket='#C8461A',
                 rubber='#17171A', status=K['status'], led=K['backlight'])
    for k, h in solid.items():
        m[k].diffuse_color = lin(h)
    return m


def flatten():
    """Replace node graphs by plain values in the open file. Use on a copy just
    before a glTF export: grain and gloss variation have to be baked or rebuilt there."""
    for m in bpy.data.materials:
        p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if p is None:
            continue
        lv = m.node_tree.nodes.get('LEVEL') or m.node_tree.nodes.get('BACKLIGHT')
        for name, v in (('Base Color', (*m['flat_colour'], 1) if 'flat_colour' in m else None), ('Roughness', m.get('flat_rough')),
                        ('Emission Strength', lv.outputs[0].default_value if lv else None), ('Normal', None)):
            s = p.inputs[name]
            if s.links and v is None and name != 'Normal':
                raise KeyError(f'{m.name}: {name} is driven by nodes but has no plain value')
            for l in list(s.links):
                m.node_tree.links.remove(l)
            if v is not None:
                s.default_value = v


def refresh():
    """Rebuild every material from this file inside an open master scene."""
    old = {m.name: m for m in bpy.data.materials}
    for m in old.values():
        m.name = '_old_' + m.name
    for new in list(build().values()):
        if new.name in old:
            old[new.name].user_remap(new)
    for m in [m for m in bpy.data.materials if m.name.startswith('_old_') and not m.users]:
        bpy.data.materials.remove(m)
