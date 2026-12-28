"""AUREL material system. Every material is procedural and built from shared node groups.

Colour comes from one palette group with three editions. The scene property
`aurel_edition` (0 Champagne, 1 Graphite, 2 Pearl) recolours the whole product.
The scene property `aurel_detail` (0..1) sets how much surface micro-relief is resolved:
1 for macro shots; lower values turn relief that is smaller than a pixel into the
equivalent roughness, which keeps distant shots noise-free without changing the look.
"""
import bpy
from config import COLORS

EDITIONS = ('Champagne', 'Graphite', 'Pearl')
# role: champagne (brief), graphite and pearl (provisional, to be art-directed later)
PALETTE = {
    'metal_main': (COLORS['metal_main'], '6B6866', 'CFCFCD'), 'metal_face': (COLORS['metal_face'], '7A7774', 'DADAD8'),
    'metal_edge': (COLORS['metal_edge'], 'A9A5A1', 'EDEDEB'), 'leather': ('E6DBCB', '3A3837', 'ECEAE5'),
    'textile': (COLORS['textile'], '242322', 'B3AFA9'), 'acoustic': (COLORS['acoustic'], '1C1B1B', '77736E'),
    'shadow': (COLORS['shadow'], '151414', '3C3A38'), 'engrave': (COLORS['engrave'], 'C9C4BD', '77746F'),
    'accent': (COLORS['accent'], '8A6A48', 'A8A29A'), 'thread': ('C4B498', '2C2A29', 'E0DCD5'),
}


# Metals tint every reflection, so the brief's hex values turn olive in the shaded parts of
# a polished form. These factors move the reflectance a little towards rose to compensate.
METAL_TRIM = (1.010, .999, 1.053)


def lin(hexs):
    c = [int(hexs[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


class T:
    """Compact node-tree builder. Sockets are passed around directly."""
    def __init__(self, tree):
        self.t = tree

    def node(self, kind, inputs=(), **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs.items() if isinstance(inputs, dict) else enumerate(inputs)):
            if v is not None:
                self.set(n.inputs[k], v)
        return n

    def set(self, sock, v):
        if hasattr(v, 'is_output'):
            self.t.links.new(v, sock)
        elif hasattr(sock.default_value, '__len__') and len(sock.default_value) == 4 and len(v) == 3:
            sock.default_value = (*v, 1)
        else:
            sock.default_value = v

    def m(self, op, *a, clamp=False):
        return self.node('ShaderNodeMath', a, operation=op, use_clamp=clamp).outputs[0]

    def mul(self, *a):
        r = a[0]
        for b in a[1:]:
            r = self.m('MULTIPLY', r, b)
        return r

    def add(self, a, b): return self.m('ADD', a, b)
    def sub(self, a, b): return self.m('SUBTRACT', a, b)

    def step(self, x, a, b, lo=0., hi=1.):
        return self.node('ShaderNodeMapRange', (x, a, b, lo, hi), interpolation_type='SMOOTHSTEP').outputs[0]

    def lin(self, x, a, b, lo=0., hi=1.):
        return self.node('ShaderNodeMapRange', (x, a, b, lo, hi)).outputs[0]

    def mix(self, f, a, b):
        n = self.t.nodes.new('ShaderNodeMix')
        self.set(n.inputs[0], f); self.set(n.inputs[2], a); self.set(n.inputs[3], b)
        return n.outputs[0]

    def mixc(self, f, a, b, mode='MIX'):
        n = self.t.nodes.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', mode
        self.set(n.inputs[0], f); self.set(n.inputs[6], a); self.set(n.inputs[7], b)
        return n.outputs[2]

    def scalec(self, c, k):
        """Colour times scalar."""
        g = self.node('ShaderNodeCombineColor', (k, k, k)).outputs[0]
        return self.mixc(1.0, c, g, 'MULTIPLY')

    def vec(self, x, y, z=0.): return self.node('ShaderNodeCombineXYZ', (x, y, z)).outputs[0]
    def xyz(self, v): return self.node('ShaderNodeSeparateXYZ', (v,)).outputs

    def vmath(self, op, *a):
        n = self.node('ShaderNodeVectorMath', a, operation=op)
        return n.outputs[1] if op in ('LENGTH', 'DOT_PRODUCT', 'DISTANCE') else n.outputs[0]

    def noise(self, v, scale, detail=2., rough=.5, dist=0., dims='3D'):
        n = self.t.nodes.new('ShaderNodeTexNoise')
        n.noise_dimensions = dims
        if v is not None:
            self.set(n.inputs['Vector'], v)
        for k, x in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            self.set(n.inputs[k], x)
        return n.outputs[0]

    def noisec(self, v, scale, detail=2., rough=.5, dims='3D'):
        n = self.t.nodes.new('ShaderNodeTexNoise')
        n.noise_dimensions = dims
        self.set(n.inputs['Vector'], v)
        for k, x in (('Scale', scale), ('Detail', detail), ('Roughness', rough)):
            self.set(n.inputs[k], x)
        return n.outputs[1]

    def voro(self, v, scale, feature='F1', rand=1., dims='3D', out=0):
        n = self.t.nodes.new('ShaderNodeTexVoronoi')
        n.voronoi_dimensions, n.feature = dims, feature
        self.set(n.inputs['Vector'], v); self.set(n.inputs['Scale'], scale); self.set(n.inputs['Randomness'], rand)
        return n.outputs[out]

    def bump(self, h, dist, strength=1., normal=None):
        n = self.t.nodes.new('ShaderNodeBump')
        self.set(n.inputs['Height'], h); self.set(n.inputs['Distance'], dist); self.set(n.inputs['Strength'], strength)
        if normal is not None:
            self.set(n.inputs['Normal'], normal)
        return n.outputs[0]

    def attr(self, name, kind='GEOMETRY', out='Fac'):
        n = self.t.nodes.new('ShaderNodeAttribute')
        n.attribute_type, n.attribute_name = kind, name
        for s in n.outputs:
            if s.name in (out, 'Factor' if out == 'Fac' else out):
                return s
        return n.outputs[2]

    def obj(self): return self.node('ShaderNodeTexCoord').outputs['Object']
    def uv(self): return self.node('ShaderNodeTexCoord').outputs['UV']

    def principled(self, **k):
        n = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        for a, v in k.items():
            self.set(n.inputs[a.replace('_', ' ')], v)
        return n.outputs[0]

    def out(self, shader):
        o = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.t.links.new(shader, o.inputs[0])


def _group(name, build, outs):
    g = bpy.data.node_groups.get(name)
    if g:
        return g
    g = bpy.data.node_groups.new(name, 'ShaderNodeTree')
    for o, kind in outs:
        g.interface.new_socket(o, in_out='OUTPUT', socket_type=kind)
    t = T(g)
    out = g.nodes.new('NodeGroupOutput')
    for k, s in build(t).items():
        g.links.new(s, out.inputs[k])
    return g


def palette():
    def build(t):
        e = t.attr('aurel_edition', 'VIEW_LAYER')
        f1, f2 = t.m('MINIMUM', e, 1.0), t.m('MAXIMUM', t.sub(e, 1.0), 0.0)
        res = {}
        for role, cols in PALETTE.items():
            rgb = []
            for n, c in zip(EDITIONS, cols):
                r = t.node('ShaderNodeRGB', label=f'{role} {n}')
                v = [a * b for a, b in zip(lin(c), METAL_TRIM)] if role.startswith('metal') and n == 'Champagne' else lin(c)
                r.outputs[0].default_value = (*v, 1)
                rgb.append(r.outputs[0])
            res[role] = t.mixc(f2, t.mixc(f1, rgb[0], rgb[1]), rgb[2])
        return res
    return _group('AUREL_Palette', build, [(r, 'NodeSocketColor') for r in PALETTE])


def detail():
    """1 at macro distance. An unset scene property reads as 0, so the offset is stored inverted."""
    def build(t):
        return {'detail': t.sub(1.0, t.attr('aurel_far', 'VIEW_LAYER'))}
    return _group('AUREL_Detail', build, [('detail', 'NodeSocketFloat')])


def new(name):
    m = bpy.data.materials.get(name)
    if m:
        bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    t = T(m.node_tree)
    t.pal = lambda role: t.node('ShaderNodeGroup', node_tree=palette()).outputs[role]
    t.det = lambda: t.node('ShaderNodeGroup', node_tree=detail()).outputs[0]
    return m, t


def view(m, c, r=.5, met=0.):
    """Plain viewport and exporter fallback."""
    m.diffuse_color, m.roughness, m.metallic = (*lin(c), 1), r, met
    return m


MM = 1000.0          # object coordinates are metres: x MM gives millimetres


# --- metals ------------------------------------------------------------------
def _blast(t, co, r0, relief=1.0):
    """Bead-blasted anodised aluminium: overlapping round dimples, 0.05-0.12 mm across."""
    det = t.det()
    a = t.voro(co, 17., 'SMOOTH_F1')
    b = t.noise(co, 30., 1.5, .6)
    h = t.add(t.mul(a, .8), t.mul(b, .55))
    big = t.noise(co, .07, 2., .5)                                       # slow finish variation
    r = t.add(r0, t.lin(big, .3, .7, -.018, .018))
    # relief that is not resolved widens the lobe instead
    r = t.add(r, t.mul(t.sub(1., det), .035))
    n = t.bump(h, .0000020 * relief, det)
    return n, r


def _polish(t, co):
    """Diamond-cut edge: bright, with the faintest feed marks."""
    n = t.bump(t.noise(co, 26., 1., .5), .0000009, t.det())
    return n


def _edge_shader(t, co):
    return t.principled(Base_Color=t.pal('metal_edge'), Metallic=1., Roughness=.115, Normal=_polish(t, co))


def metal(name, role, r0=.30, edge=False, aniso=.0, relief=1.0, engraved=False):
    m, t = new(name)
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    n, r = _blast(t, co, r0, relief)
    s = t.principled(Base_Color=t.pal(role), Metallic=1., Roughness=r, Normal=n, Anisotropic=aniso)
    if edge:
        f = t.step(t.attr('edge'), -.018, .018)
        mx = t.node('ShaderNodeMixShader', (f, s, _edge_shader(t, co)))
        s = mx.outputs[0]
    if engraved:
        e = t.principled(Base_Color=t.pal('engrave'), Metallic=.55, Roughness=.52)
        s = t.node('ShaderNodeMixShader', (t.step(t.attr('engrave'), .15, .85), s, e)).outputs[0]
    t.out(s)
    return view(m, COLORS.get(role, 'C9BDA9'), r0, 1.)


def metal_edge():
    m, t = new('AUR_Metal_PolishedEdge')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    t.out(_edge_shader(t, co))
    return view(m, COLORS['metal_edge'], .12, 1.)


def _radial(t):
    """Direction from the part axis (object x) outwards, in world space, for anisotropic shading."""
    x, y, z = t.xyz(t.obj())
    v = t.node('ShaderNodeVectorTransform', (t.vec(0., y, z),), vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD').outputs[0]
    return t.vmath('NORMALIZE', v)


def metal_face():
    """Faceplate: turned on a lathe, like a watch dial. Concentric micro-grooves gather light
    into soft beams that travel across the plate as it moves. Engraved, darkened wordmark."""
    m, t = new('AUR_Metal_Faceplate')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    x, y, z = t.xyz(co)
    det = t.det()
    rad = t.m('SQRT', t.add(t.mul(y, y), t.mul(z, z)))
    wander = t.mul(t.sub(t.noise(co, .05, 1.), .5), .35)
    fine = t.noise(t.vec(t.mul(t.add(rad, wander), 15.), 0., 3.1), 1., 3., .62)
    wide = t.noise(t.vec(t.mul(rad, 1.9), 0., 9.7), 1., 2., .55)
    eng = t.attr('engrave')
    n = t.bump(fine, .0000011, t.mul(det, t.sub(1., eng)))
    r = t.add(t.add(.225, t.lin(wide, .3, .7, -.012, .012)), t.mul(t.sub(1., det), .015))
    s = t.principled(Base_Color=t.scalec(t.pal('metal_face'), t.lin(fine, .3, .7, .99, 1.008)), Metallic=1., Roughness=r,
                     Normal=n, Anisotropic=.66, Tangent=_radial(t))
    e = t.principled(Base_Color=t.pal('engrave'), Metallic=.55, Roughness=.52)
    t.out(t.node('ShaderNodeMixShader', (t.step(eng, .15, .85), s, e)).outputs[0])
    return view(m, COLORS['metal_face'], .25, 1.)


def metal_key():
    """Button caps: housing finish with an engraved, darkened symbol."""
    m, t = new('AUR_Metal_Button')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    n, r = _blast(t, co, .27, .8)
    a = t.principled(Base_Color=t.pal('metal_face'), Metallic=1., Roughness=r, Normal=n)
    b = t.principled(Base_Color=t.pal('engrave'), Metallic=.55, Roughness=.52)
    t.out(t.node('ShaderNodeMixShader', (t.step(t.attr('engrave'), .15, .85), a, b)).outputs[0])
    return view(m, COLORS['metal_face'], .27, 1.)


def metal_accent():
    m, t = new('AUR_Metal_Accent')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    n = t.bump(t.noise(co, 14., 2., .5), .000002, t.det())
    t.out(t.principled(Base_Color=t.pal('accent'), Metallic=1., Roughness=.27, Normal=n))
    return view(m, COLORS['accent'], .27, 1.)


def metal_accent_turned():
    """Pivot caps: bronze, turned about the local y axis."""
    m, t = new('AUR_Metal_AccentTurned')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    x, y, z = t.xyz(co)
    rad = t.m('SQRT', t.add(t.mul(x, x), t.mul(z, z)))
    h = t.noise(t.vec(t.mul(rad, 30.), 0., 0.), 1., 2., .6)
    tan = t.node('ShaderNodeTangent', direction_type='RADIAL', axis='Y').outputs[0]
    t.out(t.principled(Base_Color=t.scalec(t.pal('accent'), 1.25), Metallic=1., Roughness=.24, Anisotropic=.6, Anisotropic_Rotation=.25, Tangent=tan,
                       Normal=t.bump(h, .0000022, t.det())))
    return view(m, COLORS['accent'], .24, 1.)


def metal_blade():
    """Slider: drawn lengthwise, finer and glossier than the blasted parts."""
    m, t = new('AUR_Metal_Slider')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    x, y, z = t.xyz(co)
    h = t.noise(t.vec(t.mul(x, 18.), t.mul(y, 18.), t.mul(z, .4)), 1., 2., .6)
    t.out(t.principled(Base_Color=t.pal('metal_edge'), Metallic=1., Roughness=.19, Anisotropic=.5, Tangent=t.node('ShaderNodeTangent', direction_type='RADIAL', axis='Z').outputs[0],
                       Normal=t.bump(h, .000002, t.det())))
    return view(m, COLORS['metal_edge'], .2, 1.)


def metal_crown_top():
    """Turned face of the crown and the pivot caps: concentric tool marks about local z."""
    m, t = new('AUR_Metal_Turned')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    x, y, z = t.xyz(co)
    rad = t.m('SQRT', t.add(t.mul(x, x), t.mul(y, y)))
    ang = t.m('ARCTAN2', y, x)
    h = t.noise(t.vec(t.mul(rad, 34.), t.mul(ang, .35), 0.), 1., 2., .6)
    tan = t.node('ShaderNodeTangent', direction_type='RADIAL', axis='Z').outputs[0]
    t.out(t.principled(Base_Color=t.pal('metal_face'), Metallic=1., Roughness=.20, Anisotropic=.72, Anisotropic_Rotation=.25, Tangent=tan,
                       Normal=t.bump(h, .0000028, t.det())))
    return view(m, COLORS['metal_face'], .2, 1.)


# --- leather -----------------------------------------------------------------
GRAIN = dict(warp=.44, fine=.045, s1=2.35, s2=6.2, edge=.28, second=.10, dome=.62, soft=.42, vein=.08, depth=.000027)


def leather(G=GRAIN):
    """Fine-grained nappa. Pebbles are round in the taut area and are squeezed into short
    parallel creases where the solver compressed the hide (attribute `seam`)."""
    m, t = new('AUR_Leather_Cushion')
    uv = t.vmath('SCALE', t.uv()); uv.node.inputs[3].default_value = 10.0          # -> mm
    det = t.det()
    seam = t.attr('seam')
    warp = t.vmath('SCALE', t.vmath('SUBTRACT', t.noisec(uv, .9, 2., .5, '2D'), (.5, .5, .5))); warp.node.inputs[3].default_value = G['warp']
    p = t.vmath('ADD', uv, warp)
    warp2 = t.vmath('SCALE', t.vmath('SUBTRACT', t.noisec(uv, 3.0, 1., .5, '2D'), (.5, .5, .5))); warp2.node.inputs[3].default_value = G['fine']
    p = t.vmath('ADD', p, warp2)

    def cells(q, s1, s2):
        """Rounded pebbles with wide soft valleys, a finer generation on top."""
        e1 = t.voro(q, s1, 'DISTANCE_TO_EDGE', 1., '2D')
        e2 = t.voro(q, s2, 'DISTANCE_TO_EDGE', 1., '2D')
        f1 = t.voro(q, s1, 'SMOOTH_F1', 1., '2D')
        a = t.step(e1, -.05, G['soft'])
        b = t.step(e2, -.05, .40)
        dome = t.sub(1., t.mul(f1, f1, 1.3))
        return t.add(t.add(t.mul(a, G['edge']), t.mul(b, G['second'])), t.mul(dome, G['dome'])), a, b
    free, a1, b1 = cells(p, G['s1'], G['s2'])
    sq = t.vmath('MULTIPLY', p, (1.50, .56, 1.))
    tight, a2, b2 = cells(sq, G['s1'], G['s2'] * .96)
    k = t.mul(t.sub(1., t.step(seam, 2.5, 15.)), t.step(t.noise(uv, .16, 2., .5, dims='2D'), .22, .62))
    h = t.mix(k, free, tight)
    crease = t.mix(k, a1, a2)
    # a few long, shallow growth lines, follicle pores and uneven depth: no hide is uniform
    vein = t.step(t.m('ABSOLUTE', t.sub(t.noise(p, .34, 3., .55, dims='2D'), .5)), .0, .05)
    depth = t.lin(t.noise(uv, .085, 3., .55, dims='2D'), .3, .7, .55, 1.10)
    pores = t.step(t.voro(uv, 2.7, 'F1', 1., '2D'), .02, .085)
    h = t.add(t.add(t.mul(h, depth), t.mul(pores, .13)), t.mul(vein, G['vein']))
    n = t.bump(h, G['depth'], t.add(.86, t.mul(det, .14)))
    tone = t.noise(uv, .045, 3., .6, dims='2D')
    c = t.scalec(t.pal('leather'), t.mul(t.lin(crease, 0., 1., .945, 1.0), t.lin(tone, .3, .7, .975, 1.02)))
    r = t.add(t.lin(crease, 0., 1., .56, .455), t.lin(tone, .3, .7, .035, -.035))
    t.out(t.principled(Base_Color=c, Roughness=r, IOR=1.48, Specular_IOR_Level=.46, Normal=n, Sheen_Weight=.06, Sheen_Roughness=.45,
                       Subsurface_Weight=.05, Subsurface_Radius=(1., .62, .40), Subsurface_Scale=.0007,
                       Coat_Weight=.10, Coat_Roughness=.34, Coat_Normal=t.bump(h, .000022, 1.0)))
    return view(m, COLORS['leather'], .5)


def thread():
    m, t = new('AUR_Thread')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    u = t.xyz(t.uv())
    fib = t.noise(t.vec(t.mul(u[0], 1.2), t.mul(u[1], 9.), 0.), 2.2, 2., .6)
    c = t.scalec(t.pal('thread'), t.lin(fib, .3, .7, .90, 1.06))
    t.out(t.principled(Base_Color=c, Roughness=.55, Sheen_Weight=.25, Sheen_Roughness=.4, Normal=t.bump(fib, .000018, t.det()),
                       Subsurface_Weight=.12, Subsurface_Radius=(1., .7, .5), Subsurface_Scale=.0004))
    return view(m, 'C4B498', .55)


# --- textiles ----------------------------------------------------------------
def yarn(name='AUR_Textile_Headband', role='textile', spread=.20, sheen=.35, gain=1.5):
    """For real thread geometry. Per-strand tone comes from the attribute `tone` (-1..1)."""
    m, t = new(name)
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    tone = t.attr('tone')
    f = t.noise(co, 11., 2., .6)
    k = t.mul(t.mul(t.add(1.0, t.mul(tone, spread)), t.lin(f, .25, .75, .90, 1.10)), gain)
    t.out(t.principled(Base_Color=t.scalec(t.pal(role), k), Roughness=.82, Sheen_Weight=sheen, Sheen_Roughness=.35, Specular_IOR_Level=.3))
    return view(m, COLORS[role], .85)


def textile_body():
    m, t = new('AUR_Textile_Core')
    t.out(t.principled(Base_Color=t.scalec(t.pal('textile'), .62), Roughness=.95, Specular_IOR_Level=.1))
    return view(m, COLORS['textile'], .95)


# --- polymers and small parts ------------------------------------------------
def polymer(name, role=None, c='39342F', r=.5, grain=.8):
    m, t = new(name)
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    n = t.bump(t.noise(co, 9., 2., .6), .000006 * grain, t.det())
    t.out(t.principled(Base_Color=t.pal(role) if role else lin(c), Roughness=r, Normal=n, Specular_IOR_Level=.34))
    return view(m, COLORS.get(role, c), r)


def foam():
    """Slow-recovery cushion foam: matte, open-celled, pale."""
    m, t = new('AUR_Foam_Memory')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    h = t.voro(co, 2.6, 'SMOOTH_F1')
    t.out(t.principled(Base_Color=t.scalec(lin('CFC3AE'), t.lin(h, .1, .6, .85, 1.05)), Roughness=.95, Specular_IOR_Level=.1,
                       Normal=t.bump(h, .00012, t.det()), Subsurface_Weight=.2, Subsurface_Scale=.002))
    return view(m, 'CFC3AE', .95)


def felt():
    """Reticulated damping foam: dark, porous."""
    m, t = new('AUR_Foam_Damping')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    a, b = t.voro(co, 1.9, 'DISTANCE_TO_EDGE'), t.voro(co, 3.4, 'DISTANCE_TO_EDGE')
    h = t.sub(1., t.mul(t.step(a, .0, .28), t.step(b, .0, .3, .55, 1.)))
    t.out(t.principled(Base_Color=t.scalec(lin('8A7C68'), t.lin(h, 0., 1., .22, 1.1)), Roughness=.92, Specular_IOR_Level=.15,
                       Normal=t.bump(h, .00022, 1.)))
    return view(m, '8A7C68', .92)


def film():
    """Driver diaphragm: vapour-coated cellulose film. Pale metal sheen with a trace of thin-film colour."""
    m, t = new('AUR_Film_Diaphragm')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    x, y, z = t.xyz(co)
    f = t.noise(co, 2.4, 3., .6)
    t.out(t.principled(Base_Color=lin('D9C3A0'), Metallic=.82, Roughness=t.lin(f, .3, .7, .24, .32), Anisotropic=.35,
                       Thin_Film_Thickness=t.lin(t.noise(co, .12, 1., .5), .3, .7, 230., 330.), Thin_Film_IOR=1.38,
                       Normal=t.bump(f, .000004, 1.)))
    return view(m, 'D9C3A0', .28, .8)


def surround():
    m, t = new('AUR_Film_Surround')
    t.out(t.principled(Base_Color=lin('B59F80'), Roughness=.34, IOR=1.5, Subsurface_Weight=.35, Subsurface_Scale=.0008, Coat_Weight=.2, Coat_Roughness=.2))
    return view(m, 'B59F80', .34)


def solder_mask():
    m, t = new('AUR_PCB_SolderMask')
    co = t.vmath('SCALE', t.obj()); co.node.inputs[3].default_value = MM
    n = t.bump(t.noise(co, 1.4, 2., .5), .000006, 1.)
    t.out(t.principled(Base_Color=lin('17120E'), Roughness=.46, Normal=n, Specular_IOR_Level=.28))
    return view(m, '211B16', .36)


def plain(name, c, r=.4, met=0., **k):
    m, t = new(name)
    t.out(t.principled(Base_Color=lin(c), Roughness=r, Metallic=met, **k))
    return view(m, c, r, met)


def build():
    """Create every product material and return them by short name."""
    return dict(
        housing=metal('AUR_Metal_Housing', 'metal_main', .305, engraved=True), edge=metal_edge(), face=metal_face(),
        yoke=metal('AUR_Metal_Yoke', 'metal_main', .285, edge=True), bow=metal('AUR_Metal_Bow', 'metal_main', .295, edge=True),
        accent=metal_accent(), cap=metal_accent_turned(), blade=metal_blade(), turned=metal_crown_top(),
        recess=metal('AUR_Metal_Recess', 'shadow', .42), leather=leather(), thread=thread(), yarn=yarn(), key=metal_key(), core=textile_body(),
        acoustic=yarn('AUR_Textile_Acoustic', 'acoustic', .12, .2, 1.1), chassis=polymer('AUR_Polymer_Chassis', 'shadow', r=.52),
        nickel=plain('AUR_Metal_Nickel', 'B9B4AC', .24, 1.), gold=plain('AUR_Metal_GoldContact', 'C9A45C', .22, 1.),
        tongue=plain('AUR_Polymer_Tongue', '1A1918', .42), knurl=metal('AUR_Metal_Knurl', 'metal_main', .20, relief=.4),
        micmesh=plain('AUR_Metal_MicMesh', '4A443C', .45, .8), lens=plain('AUR_Lens_Status', 'E9E2D4', .3, 0., Subsurface_Weight=.4, Subsurface_Scale=.0004),
    )
