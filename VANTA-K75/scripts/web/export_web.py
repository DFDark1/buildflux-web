"""Export the light web model, the lamps, materials and timeline values for the browser.

    blender -b blender/scenes/VANTA_K75_HE_motion.blend -P scripts/web/export_web.py

Writes web-test/model/k75-raw.glb (compressed afterwards by web-test/tools/pack.mjs) and
web-test/src/scene.json. Units are millimetres, meshes are in deck coordinates.

Vertex data beside position and normal:
  COLOR_0   r occlusion assembled, g occlusion open, b and a used by the field lines only
  _ID       x material, y layer or key number
"""
import json
import math
import os
import struct
import sys
import time
import numpy as np
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from geometry import layout as L, legends, switch as SW
from geometry.meshlib import DECK2WORLD
from materials import library
from motion import build_motion as BM, parts as MP, timeline as T
from web import lowpoly as W

OUT = os.path.join(ROOT, 'web-test')
FONTS = os.path.join(ROOT, 'assets', 'fonts')
t0 = time.time()

# ------------------------------------------------------------------ materials --
#  key used by lowpoly.py -> name of the Blender material
MAT = dict(alpha='PBT_Alpha_Charcoal', mod='PBT_Modifier_Black', accent='PBT_Accent_Orange', legend='PBT_Legend_White', accent_legend='PBT_Legend_Black',
           upper='Aluminium_Upper_Graphite', lower='Aluminium_Lower_Graphite', cut='Aluminium_Cut_Chamfer', engraved='Aluminium_Engraving', status='Status_Diffuser',
           film='Light_Film', plate='Aluminium_Plate_Satin', foam_top='Foam_Plate_Poron', foam_bot='Silicone_Case_Layer', mask='PCB_Mask_Matte_Black', ic='IC_Epoxy',
           ceramic='Ceramic_Passive', led='LED_Lens', gold='Gold_Plating', tin='Tin_Leads', silk='PCB_Silkscreen', gasket='Silicone_Gasket_Orange', stab='Nylon_Stabiliser',
           stem='POM_Stem_Orange', steel='Steel_Polished', screw='Steel_Black_Oxide', rubber='Rubber_Foot', nylon='Nylon_Switch_Base', pc='Polycarbonate_Clear', nickel='Nickel_Magnet',
           cut_cap='Cut_PBT', cut_stem='Cut_POM', cut_nylon='Cut_Nylon', cut_pc='Cut_Polycarbonate', cut_magnet='Cut_Magnet', cut_steel='Cut_Steel',
           cut_plate='Cut_Aluminium', cut_foam='Cut_Foam', cut_board='Cut_Laminate', cut_silicone='Cut_Silicone', cut_sensor='Cut_Sensor')
KEYS = list(MAT)
BY_NAME = {v: i for i, v in enumerate(MAT.values())}


def material(name):
    m = bpy.data.materials[name]; p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); v = p.inputs
    col = list(m['flat_colour']) if 'flat_colour' in m else list(v['Base Color'].default_value)[:3]
    if name in BM.WAYS:
        col = list(BM.way_colour(BM.WAYS[name][0]))[:3]
    if v['Transmission Weight'].default_value > .5:
        col = [.070, .074, .080]            # clear plastic is drawn as dark glass: mirrored light without see-through
    metal = v['Metallic'].default_value
    f0 = ((v['IOR'].default_value - 1) / (v['IOR'].default_value + 1)) ** 2 * v['Specular IOR Level'].default_value / .5
    if v['Transmission Weight'].default_value > .5:
        f0 = .16                            # both sides of the thin walls mirror the lamps
    edge = v['Specular Tint'].default_value[0]
    return dict(name=name, color=[round(c, 5) for c in col], metal=round(metal, 3), rough=round(m['flat_rough'] if 'flat_rough' in m else v['Roughness'].default_value, 3),
                f0=round(f0, 5), edge=round(edge if metal > .5 else 1.0, 3))


# ---------------------------------------------------------------------- lamps --
RECEIVERS = dict(floor='Backdrop_02', caps='CAP_G', accent='CAP_Enter', case='HOUSING_Upper', plate='PLATE_Aluminium', inside='FOAM_Plate', sample='SAMPLE_Rear_Board')


def reaches(lamp, obj):
    col = lamp.light_linking.receiver_collection
    if col is None:
        return True
    pairs = [(c, h.light_linking.link_state) for c, h in zip(col.children, col.collection_children)] + [(o, h.light_linking.link_state) for o, h in zip(col.objects, col.collection_objects)]
    state = None
    for thing, s in pairs:
        if thing == obj or (hasattr(thing, 'all_objects') and obj.name in thing.all_objects):
            state = s
            if s == 'EXCLUDE':
                return False
    return state == 'INCLUDE' if any(s == 'INCLUDE' for _, s in pairs) else True


def lamp(o):
    l = o.data; name = o.name
    t = max(T.times()[::6], key=lambda x: T.lights(x)[name])                     # a moment in which it is fully on
    bpy.context.scene.frame_set(int(round(t * T.FPS)))
    level = l.energy / (math.pi * l.size * l.size_y) / T.lights(t)[name]
    bpy.context.scene.frame_set(int(6.75 * T.FPS))
    M = np.array(o.matrix_world); fade = None
    r = next((n for n in l.node_tree.nodes if n.type == 'MAP_RANGE'), None) if l.use_nodes and l.node_tree else None
    if r:
        src = r.inputs[0].links[0].from_node
        kind = 'c' if src.type == 'VECT_MATH' else 'xy'[[x.name for x in src.outputs].index(r.inputs[0].links[0].from_socket.name)]
        fade = [kind, r.inputs[3].default_value, r.inputs[4].default_value]
    return dict(name=name, pos=(M[:3, 3] / C.UNIT).round(3).tolist(), ex=(M[:3, 0] * l.size / 2 / C.UNIT).round(3).tolist(), ey=(M[:3, 1] * l.size_y / 2 / C.UNIT).round(3).tolist(),
                level=round(level, 4), color=[round(c, 4) for c in l.color], fade=fade, hits=[k for k, n in RECEIVERS.items() if reaches(o, bpy.data.objects[n])], follow=name in T.FOLLOW)


# --------------------------------------------------------------------- meshes --
class Geo:
    """Indexed mesh of several parts; equal corners are shared."""
    def __init__(self, name, parts):
        P = np.concatenate([p.P for p in parts]).reshape(-1, 3); N = np.concatenate([p.N for p in parts]).reshape(-1, 3)
        I = np.concatenate([np.tile((KEYS.index(p.material) if isinstance(p.material, str) else p.material, p.layer), (len(p.P) * 3, 1)) for p in parts])
        key = np.column_stack([np.round(P / 2e-3), np.round(N * 60), I]).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        self.name, self.V, self.N, self.id = name, P[first], N[first], I[first]
        F = inv.reshape(-1, 3); self.F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]
        self.ao = np.ones((len(first), 2)); self.extra = np.ones((len(first), 2))

    def object(self, V, col):
        me = bpy.data.meshes.new(self.name); me.from_pydata((V * C.UNIT).tolist(), [], self.F.tolist())
        me.normals_split_custom_set_from_vertices(self.N.tolist())
        a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a
        o = bpy.data.objects.new('bake_' + self.name, me); col.objects.link(o)
        return o


def bake(groups, V, copies=(), reach=55.0, samples=96, floor=True):
    """Ambient occlusion at every vertex, calculated by Cycles on the processor.
    V: positions per group. copies: (mesh group, positions) that only cast occlusion."""
    sc = bpy.data.scenes.new('Bake'); sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    sc.world = bpy.data.worlds.new('Bake'); sc.world.light_settings.distance = reach * C.UNIT
    obs = [g.object(v, sc.collection) for g, v in zip(groups, V)]
    for g, shifts in copies:
        for s in shifts:
            g.object(g.V + s, sc.collection)
    if floor:                                                                        # the desk, seen from the tilted deck
        q = (np.array([(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)], float) - DECK2WORLD.O) @ DECK2WORLD.A
        me = bpy.data.meshes.new('desk'); me.from_pydata((q * C.UNIT).tolist(), [], [(0, 1, 2, 3)]); sc.collection.objects.link(bpy.data.objects.new('desk', me))
    win = bpy.context.window; old = win.scene; win.scene = sc
    with bpy.context.temp_override(window=win, scene=sc, view_layer=sc.view_layers[0]):
        for o in sc.collection.objects:
            o.select_set(o in obs)
        sc.view_layers[0].objects.active = obs[0]
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    out = []
    for g, o in zip(groups, obs):
        c = np.empty(len(g.V) * 4, np.float32); o.data.color_attributes['ao'].data.foreach_get('color', c); out.append(c.reshape(-1, 4)[:, 0])
    win.scene = old
    for o in list(sc.collection.objects):
        bpy.data.meshes.remove(o.data)
    bpy.data.scenes.remove(sc)
    return out


def offsets(t):
    """Position of every layer of the static mesh at time t."""
    o = np.zeros((len(W.LAYERS), 3)); s = T.gasket_slide(t)
    for i, n in enumerate(W.LAYERS):
        base = 'GASKETS' if n.startswith('GASKET') else 'UPPER_HOUSING' if n.startswith('STATUS') else n
        o[i, 2] = T.layer(t, base)
        if n == 'FASTENERS':
            o[i, 1] = T.screw_drift(o[i, 2])
        if n.startswith('GASKET'):
            o[i, :2] = dict(FRONT=(0, -s), REAR=(0, s), LEFT=(-s, 0), RIGHT=(s, 0))[n[7:]]
    return o


#  sample: eight small rigs. (half, carrier) -> layer number
RIG = [(h, c) for h in ('Rear', 'Front') for c in ('static', 'cap', 'plunger', 'spring')]


def sample_parts():
    out = []
    for half in ('Rear', 'Front'):
        for o in bpy.data.collections['SAMPLE'].objects:
            if o.type != 'MESH' or not o.name.startswith(f'SAMPLE_{half}_'):
                continue
            car = 'cap' if o.parent.name.endswith('_Cap') else 'plunger' if o.parent.name.endswith('_Plunger') else 'spring' if o.parent.name.endswith('Seat') else 'static'
            P, N, mi = MP.triangles(o.data)
            if 'Upper' in o.name:               # the tiny moulded wordmark would only shimmer
                fine = np.all(P[:, :, 2] > 6.575, 1) & (P[:, :, 1].min(1) > 3.9); P, N, mi = P[~fine], N[~fine], mi[~fine]
            z = dict(cap=C.CAP_SEAT, spring=SW.SPRING['h0']).get(car, 0.0)
            for m in np.unique(mi):
                name = o.data.materials[m].name
                k = BY_NAME.get(name, BY_NAME['Ceramic_Passive'])
                s = mi == m
                out.append(W.Part(o.name, int(k), P[s] + (0, 0, z), N[s], RIG.index((half, car))))
    return out


# ------------------------------------------------------------------------ GLB --
def glb(path, geos):
    J = dict(asset=dict(version='2.0', generator='VANTA export_web.py'), scene=0, scenes=[dict(nodes=list(range(len(geos))))], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[])
    B = b''

    def put(a, kind, target, norm=False, bounds=False):
        nonlocal B
        ct = {np.dtype('float32'): 5126, np.dtype('uint8'): 5121, np.dtype('uint32'): 5125, np.dtype('uint16'): 5123}[a.dtype]
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=target)); B += a.tobytes(); B += b'\0' * (-len(B) % 4)
        acc = dict(bufferView=len(J['bufferViews']) - 1, componentType=ct, count=len(a), type=kind)
        if norm: acc['normalized'] = True
        if bounds: acc['min'], acc['max'] = a.min(0).tolist(), a.max(0).tolist()
        J['accessors'].append(acc)
        return len(J['accessors']) - 1
    for i, g in enumerate(geos):
        col = np.clip(np.column_stack([g.ao, g.extra]) * 255 + .5, 0, 255).astype(np.uint8)
        ids = np.column_stack([g.id, np.zeros_like(g.id)]).astype(np.uint8)
        at = dict(POSITION=put(g.V.astype(np.float32), 'VEC3', 34962, bounds=True), NORMAL=put(g.N.astype(np.float32), 'VEC3', 34962), COLOR_0=put(col, 'VEC4', 34962, True), _ID=put(ids, 'VEC4', 34962))
        ix = put(g.F.astype(np.uint32).ravel()[:, None], 'SCALAR', 34963)
        J['meshes'].append(dict(name=g.name, primitives=[dict(attributes=at, indices=ix)])); J['nodes'].append(dict(name=g.name, mesh=i))
    J['buffers'] = [dict(byteLength=len(B))]
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\0') + B)
    return os.path.getsize(path)


def main():
    bpy.context.scene.frame_set(int(6.75 * T.FPS))
    lamps = [lamp(o) for o in bpy.data.collections['LIGHTING_02'].objects if o.type == 'LIGHT']
    font = legends.LegendFont(os.path.join(FONTS, 'Poppins-Regular.ttf'), os.path.join(FONTS, 'Poppins-Medium.ttf'))
    caps, texts = W.caps_and_legends(font)
    inner = W.internals(); film = [p for p in inner if p.name == 'FILM_Backlight']; inner = [p for p in inner if p.name != 'FILM_Backlight']
    G = dict(caps=Geo('caps', caps), legends=Geo('legends', texts), shell=Geo('shell', W.upper() + W.lower() + film), inside=Geo('inside', inner + W.fasteners()),
             switch=Geo('switch', W.switch()), sample=Geo('sample', sample_parts()))
    print(f'WEB meshes {time.time() - t0:.1f}s')
    # occlusion: assembled on the desk, then open
    sw = [(k['x'], k['u'], 0) for k in L.KEYS]; hero = L.KEYS.index(L.BY_ID['G']); o = offsets(T.HOLD)
    a = bake([G['caps'], G['shell']], [G['caps'].V, G['shell'].V], [(G['switch'], sw)])
    G['caps'].ao[:, 0], G['shell'].ao[:, 0] = a
    at = lambda g: g.V + o[g.id[:, 1]]
    b = bake([G['caps'], G['shell'], G['inside'], G['switch']],
             [G['caps'].V + (0, 0, T.TRAVEL['KEYCAPS']), at(G['shell']), at(G['inside']), G['switch'].V + sw[hero] + np.array((0, 0, T.TRAVEL['SWITCHES']))],
             [(G['switch'], [np.array(s) + (0, 0, T.TRAVEL['SWITCHES']) for i, s in enumerate(sw) if i != hero])], floor=False)
    for n, v in zip(('caps', 'shell', 'inside', 'switch'), b):
        G[n].ao[:, 1] = v
    G['inside'].ao[:, 0] = G['inside'].ao[:, 1]; G['switch'].ao[:, 0] = G['switch'].ao[:, 1]
    rear = G['sample'].id[:, 1] < 4
    V = G['sample'].V.copy(); V[~rear, 2] -= 500                                     # front half out of the way: the open cut
    G['sample'].ao[:, 1] = bake([G['sample']], [V], reach=14, floor=False)[0]
    G['sample'].ao[:, 0] = bake([G['sample']], [G['sample'].V], reach=14, floor=False)[0]
    print(f'WEB occlusion {time.time() - t0:.1f}s')
    # field lines carry their own two values
    f = MP.field_lines(step=.45, sides=3, radius=.052); P, N, _ = MP.triangles(f); g = Geo('field', [W.Part('field', 0, P, N, RIG.index(('Rear', 'plunger')))])
    v = np.empty(len(f.vertices) * 3); f.vertices.foreach_get('co', v); v = v.reshape(-1, 3) / C.UNIT
    from mathutils.kdtree import KDTree
    kd = KDTree(len(v)); [kd.insert(p, i) for i, p in enumerate(v)]; kd.balance(); near = [kd.find(p)[1] for p in g.V]
    for j, n in enumerate(('arc', 'dim')):
        d = np.empty(len(v)); f.attributes[n].data.foreach_get('value', d); g.extra[:, j] = d[near]
    G['field'] = g
    # studio floor and wall
    s = bpy.data.objects['Backdrop_02'].data; P, N, _ = MP.triangles(s); G['floor'] = Geo('floor', [W.Part('floor', 0, P, N, 0)])
    size = glb(os.path.join(OUT, 'model', 'k75-raw.glb'), list(G.values()))
    fl = next(n for n in bpy.data.objects['Backdrop_02'].data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
    data = dict(
        fps=T.FPS, end=T.END, scenes=[dict(id=a, title=b, start=c) for a, b, c in T.SCENES], hero=list(T.HERO), lens=80, sensor=36,
        poses=[list(map(float, p)) for p in T.POSES], smooth=T._SMOOTH, statusOn=list(T.STATUS_ON), wave=dict(t=list(T.WAVE_T), r=T.WAVE_R, at=list(T._ind)),
        rise=list(T.RISE), split=list(T.SPLIT), sink=list(T.SINK), presses=[list(p) for p in T.PRESSES], lift=T.LIFT, float=T.FLOAT,
        open=T.OPEN, hold=T.HOLD, close=T.CLOSE, closeSpeed=T.CLOSE_SPEED, windows=T._WIN, travel=T.TRAVEL, gasketSlide=T.GASKET_SLIDE, tan=C.TAN,
        waves=list(T.WAVES), speed=T.SPEED, dip=T.DIP, down=T.DOWN, up=T.UP, dir=T._dir.tolist(), s0=T.S0, travelMm=C.TRAVEL, soft=BM.FRONT_SOFT,
        deck=dict(y0=C.DECK_Y0, z0=C.DECK_Z0, angle=C.TYPING_ANGLE), capSeat=C.CAP_SEAT, spring=[SW.SPRING['h0'], SW.SPRING['h1']],
        keys=[dict(id=k['id'], x=round(k['x'], 4), u=round(k['u'], 4), group=('alpha', 'mod', 'accent').index(k['group'])) for k in L.KEYS], sampleKey=T.IK,
        layers=list(W.LAYERS), rig=[f'{a}_{b}' for a, b in RIG], lamps=lamps, floorCopy=list(T.FLOOR_COPY),
        floor=dict(color=[round(c, 5) for c in fl['Base Color'].default_value[:3]], rough=round(fl['Roughness'].default_value, 3), f0=round(.04 * fl['Specular IOR Level'].default_value / .5, 5)),
        world=[round(c, 5) for c in bpy.context.scene.world.node_tree.nodes['Background'].inputs[0].default_value[:3]],
        materials=[dict(key=k, **material(n)) for k, n in MAT.items()], glow=dict(BM.GLOW, color=[round(c, 5) for c in library.lin(C.COLORS['backlight'])[:3]], status=[round(c, 5) for c in library.lin(C.COLORS['status'])[:3]]),
        ways={k: [[round(c, 5) for c in BM.way_colour(w)[:3]] for w in BM.WAYS[MAT[k]]] for k in ('alpha', 'mod', 'accent', 'legend', 'accent_legend', 'upper', 'lower', 'cut', 'engraved')})
    json.dump(data, open(os.path.join(OUT, 'src', 'scene.json'), 'w'), separators=(',', ':'))
    tris = {k: len(g.F) for k, g in G.items()}; total = sum(v for k, v in tris.items() if k != 'switch') + 82 * tris['switch']
    print('WEB triangles', tris, 'drawn with all switches', total)
    print('WEB vertices', {k: len(g.V) for k, g in G.items()})
    print(f'WEB raw GLB {size / 1e6:.2f} MB, scene.json {os.path.getsize(os.path.join(OUT, "src", "scene.json")) / 1e3:.0f} KB, {time.time() - t0:.1f}s')
    return G


if __name__ == '__main__':
    main()
