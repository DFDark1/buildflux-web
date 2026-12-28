"""Build the complete VANTA K75 HE master scene.

    blender -b --factory-startup -P scripts/assembly/build.py -- [output.blend]

Rig controls (custom properties, no animation is created):
  VANTA_K75_ROOT["explode"]   0..1   separates every layer along the deck normal
  CAP_<key>["press_mm"]       0..3.8 moves cap, stem and magnet, compresses the spring
"""
import math
import os
import random
import sys
import time
import warnings

warnings.filterwarnings('ignore', category=DeprecationWarning)
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))

import bpy
import bmesh
import numpy as np
import config as C
from geometry import layout as L, meshlib as ML, keycaps, legends, housing as H, switch as SW, internals as I
from materials import library
from lighting import studio

FONTS = os.path.join(ROOT, 'assets', 'fonts')
FONT_LETTER = os.path.join(FONTS, 'Poppins-Regular.ttf')
FONT_WORD = os.path.join(FONTS, 'Poppins-Medium.ttf')

LAYERS = C.LAYERS


def driver(obj, path, index, expr, var, target, prop):
    f = obj.driver_add(path, index)
    d = f.driver
    d.type = 'SCRIPTED'
    v = d.variables.new()
    v.name, v.type = var, 'SINGLE_PROP'
    v.targets[0].id = target
    v.targets[0].data_path = f'["{prop}"]'
    d.expression = expr


def prop(obj, name, value, lo, hi, text):
    obj[name] = value
    obj.id_properties_ui(name).update(min=lo, max=hi, soft_min=lo, soft_max=hi, description=text)


class Flat:
    """Collects flat text and vector shapes into one mesh, in mm."""
    def __init__(self, font):
        self.font, self.bm = font, bmesh.new()

    def text(self, body, cap, x, top, face='word', spacing=1.0, align='L', mirror=False, z=0.0):
        self.font.font = self.font.faces[face]
        me = self.font._raw(body, cap / self.font.cap, 0, 0, spacing)
        co = np.array([v.co for v in me.vertices])
        x0, x1 = co[:, 0].min(), co[:, 0].max()
        dx = x - x0 if align == 'L' else x - x1 if align == 'R' else x - (x0 + x1) / 2
        for v in me.vertices:
            v.co.x += dx; v.co.y += top - cap; v.co.z = z
            if mirror:
                v.co.x = 2 * x - v.co.x if align == 'C' else v.co.x
        self.bm.from_mesh(me); bpy.data.meshes.remove(me)

    def shapes(self, loops, dx, dy, z=0.0):
        for l in loops:
            P = l.P + (dx, dy)
            Q, tri = ML.triangulate(P)
            vs = [self.bm.verts.new((q[0], q[1], z)) for q in Q]
            for t in tri:
                self.bm.faces.new([vs[i] for i in t])

    def mesh(self, name, material, flip=False):
        self.bm.normal_update()
        for f in self.bm.faces:
            if (f.normal.z < 0) != flip:
                f.normal_flip()
        for v in self.bm.verts:
            v.co *= C.UNIT
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me); self.bm.free()
        me.materials.append(material)
        return me


def build():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    M = library.build()
    master = bpy.context.scene
    master.name = '00_Assembly'
    product = bpy.data.collections.new('VANTA_K75')
    master.collection.children.link(product)
    col = {}
    for n in ('HOUSING', 'KEYCAPS', 'LEGENDS', 'SWITCHES', 'STABILIZERS', 'PLATE', 'GASKETS', 'PCB', 'DAMPENING', 'FASTENERS', 'BRANDING', 'RIG'):
        col[n] = bpy.data.collections.new(n)
        product.children.link(col[n])

    root = ML.empty('VANTA_K75_ROOT', col['RIG'], size=20)
    prop(root, 'explode', 0.0, 0.0, 1.0, 'Exploded view: 0 assembled, 1 fully separated')
    deck = ML.empty('DECK', col['RIG'], root, (0, C.DECK_Y0, C.DECK_Z0), (math.radians(C.TYPING_ANGLE), 0, 0), 15)
    layer = {}
    for i, (n, d) in enumerate(LAYERS):
        e = ML.empty(f'LAYER_{i + 1:02d}_{n}', col['RIG'], deck, size=10)
        prop(e, 'travel_mm', float(d), -500, 500, 'Distance moved along the deck normal at explode = 1')
        if d:
            driver(e, 'location', 2, f'e*{d * C.UNIT:.6f}', 'e', root, 'explode')
        layer[n] = e
    # parts modelled in world space hang from a frame that cancels the deck pitch
    inv = ML.empty('LOWER_FRAME', col['RIG'], layer['LOWER_HOUSING'], size=5)
    fas = ML.empty('FASTENER_FRAME', col['RIG'], layer['FASTENERS'], size=5)
    from mathutils import Matrix
    back = (Matrix.Translation((0, C.DECK_Y0 * C.UNIT, C.DECK_Z0 * C.UNIT)) @ Matrix.Rotation(math.radians(C.TYPING_ANGLE), 4, 'X')).inverted()
    for f in (inv, fas):
        f.matrix_local = back

    # --- enclosure -----------------------------------------------------------
    up, wm = H.upper()
    upper = ML.new_object('HOUSING_Upper', up.to_mesh('HOUSING_Upper', [M['upper'], M['cut']]), col['HOUSING'], layer['UPPER_HOUSING'])
    ML.new_object('BRAND_Wordmark_Front', wm.to_mesh('BRAND_Wordmark_Front', [M['engraved']]), col['BRANDING'], upper)
    ML.new_object('HOUSING_Lower', H.lower().to_mesh('HOUSING_Lower', [M['lower']]), col['HOUSING'], inv)
    dm = H.status_diffuser().to_mesh('STATUS_Diffuser', [M['status']])
    for i, (x, u) in enumerate(H.status_centres()):
        ML.new_object(f'STATUS_Segment_{i + 1}', dm, col['HOUSING'], upper, (x, u, C.TOP_W))

    # --- fasteners, feet, identification plate ---------------------------------
    fm = H.foot().to_mesh('FOOT_Rubber', [M['rubber']])
    names = {(-1, -1): 'Front_L', (1, -1): 'Front_R', (-1, 1): 'Rear_L', (1, 1): 'Rear_R'}
    for x, y in C.FEET:
        ML.new_object('FOOT_' + names[(1 if x > 0 else -1, 1 if y > 0 else -1)], fm, col['FASTENERS'], fas, (x, y, 0))
    ls = {n: round(C.plane_z(y, C.SEAM_UP + 4.6) - C.BOTTOM_Z - C.SCREW_BORE_DEPTH, 1) for n, y in (('front', -62.4), ('rear', 63.0))}
    sm = {n: H.screw(v).to_mesh(f'SCREW_{n}', [M['screw'], M['steel']]) for n, v in ls.items()}
    for i, (x, y) in enumerate(C.SCREWS):
        ML.new_object(f'SCREW_{i + 1:02d}', sm['front' if y < 0 else 'rear'], col['FASTENERS'], fas,
                      (x, y, C.BOTTOM_Z + C.SCREW_BORE_DEPTH - 1.35), (math.pi, 0, random.Random(i).uniform(0, 1)))
    font = legends.LegendFont(FONT_LETTER, FONT_WORD)
    idp = ML.new_object('BRAND_ID_Plate', H.id_plate().to_mesh('BRAND_ID_Plate', [M['idplate']]), col['BRANDING'], inv,
                        (0, 0, C.BOTTOM_Z + C.ID_PLATE_RECESS - C.ID_PLATE_T), (math.pi, 0, 0))
    ML.new_object('BRAND_ID_Text', id_text(font, M['etch']), col['BRANDING'], idp)

    # --- internals -------------------------------------------------------------
    ML.new_object('PLATE_Aluminium', I.plate().to_mesh('PLATE_Aluminium', [M['plate']]), col['PLATE'], layer['PLATE'])
    ML.new_object('FOAM_Plate', I.foam_top().to_mesh('FOAM_Plate', [M['foam_top']]), col['DAMPENING'], layer['FOAM_PLATE'])
    ML.new_object('FOAM_Case', I.foam_bottom().to_mesh('FOAM_Case', [M['foam_bot']]), col['DAMPENING'], layer['FOAM_CASE'])
    gm = {k: I.gasket(k).to_mesh('GASKET_' + k, [M['gasket']]) for k in ('front', 'back', 'side')}
    g = layer['GASKETS']
    for i, (x, s) in enumerate(C.TABS[0]):
        ML.new_object(f'GASKET_{"Front" if s < 0 else "Rear"}_{i % 4 + 1}', gm['front' if s < 0 else 'back'], col['GASKETS'], g, (x, 0, 0), (0, 0, math.pi if s < 0 else 0))
    for i, (u, s) in enumerate(C.TABS[1]):
        ML.new_object(f'GASKET_{"Left" if s < 0 else "Right"}_{i % 2 + 1}', gm['side'], col['GASKETS'], g, (0, u, 0), (0, 0, math.pi / 2 if s < 0 else -math.pi / 2))
    electronics(M, col['PCB'], layer['PCB'], font)
    switches_and_caps(M, col, layer, font)
    stabilisers(M, col['STABILIZERS'], layer['STABILIZERS'])

    # --- shots -----------------------------------------------------------------
    for make in studio.SETS.values():
        make(product)
    master_view(master)
    bpy.context.view_layer.objects.active = root        # its sliders are the first thing to see
    root.select_set(True)
    for m in [m for m in bpy.data.meshes if not m.users]:
        bpy.data.meshes.remove(m)
    # legends are stored as mesh; a loaded font counts as used, so drop the links explicitly
    for f in [f for f in bpy.data.fonts if f.filepath != '<builtin>']:
        bpy.data.fonts.remove(f)
    print(f'BUILD {time.time() - t0:.1f}s  objects {len(product.all_objects)}  meshes {len(bpy.data.meshes)}  polygons(unique) {sum(len(m.polygons) for m in bpy.data.meshes)}')
    for n, f in ML.FOLDS.items():
        print('FOLD', n, f)
    return product


def id_text(font, mat):
    """Wording exactly as in the brief, plus the three-bar motif of the indicator."""
    F = Flat(font)
    x, z = -39.5, .004
    loops, _ = H.wordmark_loops(6.2 / 2.7)
    F.shapes(loops, x, 11.4, z)
    F.shapes([ML.rrect(5.2, 1.25, .61, 5, 39.5 - 2.6 - i * 6.2, 0) for i in range(3)], 0, 14.5, z)
    F.text('K75 HE', 3.3, x, 6.9, spacing=1.06, z=z)
    F.text('MAGNETIC PERFORMANCE KEYBOARD', 1.85, x, 1.4, spacing=1.12, z=z)
    F.shapes([ML.rrect(79, .16, .07, 1)], 0, -3.6, z)
    for i, (a, b) in enumerate((('MODEL', 'K75-HE-01'), ('EDITION', 'OBSIDIAN'))):
        y = -6.3 - i * 3.7
        F.text(a, 1.75, x, y, spacing=1.10, face='letter', z=z); F.text(b, 1.75, x + 17, y, spacing=1.10, z=z)
    F.text('DESIGNED BY VANTA', 1.75, x, -16.2, spacing=1.12, z=z)
    return F.mesh('BRAND_ID_Text', mat)


def electronics(M, col, par, font):
    add = lambda n, me, loc=(0, 0, 0), rot=(0, 0, 0): ML.new_object(n, me, col, par, loc, rot)
    add('PCB_Board', I.pcb().to_mesh('PCB_Board', [M['mask'], M['fr4']]))
    add('PCB_Traces', I.traces().to_mesh('PCB_Traces', [M['trace']]))
    add('PCB_Gold', I.gold().to_mesh('PCB_Gold', [M['gold']]))
    add('PCB_Silkscreen_Lines', I.silk_lines().to_mesh('PCB_Silkscreen_Lines', [M['silk']]))
    zt, zb = C.PCB_TOP + .030, C.PCB_BOT - .030
    F = Flat(font)
    for i, k in enumerate(L.KEYS):
        right = k['row'] == 1                   # clear of the mounting rings
        F.text(f'H{i + 1:02d}', 1.0, k['x'] + (7.1 if right else -7.1), k['u'] + 8.9, z=zt, align='R' if right else 'L')
    loops, w = H.wordmark_loops(3.2 / 2.7)
    F.shapes(loops, 54, 36.6, zt)
    F.text('K75-HE-01  REV A', 1.3, 54 + w + 3, 38.7, z=zt, spacing=1.1)
    add('PCB_Silkscreen_Top', F.mesh('PCB_Silkscreen_Top', M['silk']))
    # underside artwork is drawn right-reading from below on its own flipped object
    F = Flat(font)
    loops, w = H.wordmark_loops(6 / 2.7)
    F.shapes(loops, -20, 26, 0)
    F.text('HALL EFFECT ARRAY  82 CH', 1.7, -20, 23, spacing=1.12)
    F.text('K75-HE-01  REV A', 1.7, -20, 19.6, spacing=1.12)
    for i, (x, u) in enumerate(I.MUX):
        F.text(f'U{i + 2}', 1.2, x - 3, -u + 6.0)
    F.text('U1', 1.2, I.MCU[0] - 4.6, -I.MCU[1] + 7.0)
    add('PCB_Silkscreen_Underside', F.mesh('PCB_Silkscreen_Underside', M['silk']), (0, 0, zb), (math.pi, 0, 0))

    ic = [M['ic'], M['tin'], M['silk']]
    sm = SW.sensor().to_mesh('PCB_Hall_Sensor', ic)
    lm = SW.led().to_mesh('PCB_RGB_LED', [M['ceramic'], M['led'], M['tin']])
    cm = I.passive().to_mesh('PCB_Passive_0402', [M['ceramic'], M['tin']])
    for k in L.KEYS:
        add('PCB_Sensor_' + k['id'], sm, (k['x'], k['u'], C.PCB_TOP + .03))
        add('PCB_LED_' + k['id'], lm, (k['x'], k['u'] + SW.LED_Y, C.PCB_TOP + .03))
        add('PCB_Cap_' + k['id'], cm, (k['x'] + 6.95, k['u'] + 3.0, C.PCB_TOP + .03), (0, 0, math.pi / 2))
    add('PCB_Controller', I.chip(9, 9, .85, 16, .5, 0).to_mesh('PCB_Controller', ic), (*I.MCU, C.PCB_BOT - .03), (math.pi, 0, 0))
    mm = I.chip(5.0, 4.4, 1.05, 8, .65, .95).to_mesh('PCB_Multiplexer', ic)
    for i, (x, u) in enumerate(I.MUX):
        add(f'PCB_Multiplexer_{i + 1}', mm, (x, u, C.PCB_BOT - .03), (math.pi, 0, 0))
    add('PCB_Crystal', I.crystal().to_mesh('PCB_Crystal', [M['ceramic'], M['steel']]), (I.MCU[0] - 9.5, I.MCU[1] + 1, C.PCB_BOT - .03), (math.pi, 0, 0))
    for i, (x, u) in enumerate(H.status_centres()):
        add(f'PCB_Status_LED_{i + 1}', cm, (x, u, C.PCB_TOP + .03))
    for i, (x, u, r) in enumerate(I.decoupling()):
        add(f'PCB_Decoupling_{i + 1:02d}', cm, (x, u, C.PCB_BOT - .03), (math.pi, 0, r))
    add('PCB_USB_C', H.usb_c().to_mesh('PCB_USB_C', [M['steel'], M['insulator'], M['gold']]))


def switches_and_caps(M, col, layer, font):
    parts = dict(LowerHousing=SW.lower_housing().to_mesh('SWITCH_LowerHousing', [M['nylon']]),
                 UpperHousing=SW.upper_housing().to_mesh('SWITCH_UpperHousing', [M['pc']]),
                 Stem=SW.stem().to_mesh('SWITCH_Stem', [M['stem']]),
                 Magnet=SW.magnet().to_mesh('SWITCH_Magnet', [M['nickel']]),
                 Spring=SW.spring().to_mesh('SWITCH_Spring', [M['steel']]))
    slen = SW.SPRING['h1'] - SW.SPRING['h0']
    cache = {}
    for k in L.KEYS:
        kid = k['id']
        rnd = random.Random('vanta-' + kid)
        j = lambda a: math.radians(rnd.uniform(-a, a)) / k['width_u']
        homing = kid in ('F', 'J')
        key = (k['width_u'], k['profile'], homing, k['group'])
        if key not in cache:
            me, S = keycaps.build(k['width_u'], k['profile'], homing)
            name = f'CAP_{k["profile"]}_{k["width_u"]:g}u_{k["group"]}' + ('_homing' if homing else '')
            cache[key] = me.to_mesh(name, [M[k['group']]], auto_normals=True, sharp_deg=44), S
        me, S = cache[key]
        cap = ML.new_object('CAP_' + kid, me, col['KEYCAPS'], layer['KEYCAPS'],
                            (k['x'] + rnd.uniform(-.03, .03), k['u'] + rnd.uniform(-.03, .03), C.CAP_SEAT), (j(.10), j(.10), j(.14)))
        prop(cap, 'press_mm', 0.0, 0.0, C.TRAVEL, 'Key travel in millimetres')
        cap['layout_mm'] = (k['x'], k['u'])
        driver(cap, 'location', 2, f'{C.CAP_SEAT * C.UNIT:.6f}-p*0.001', 'p', cap, 'press_mm')
        lm = legends.build('LEGEND_' + kid, k['legend'], S, font, M['accent_legend' if k['group'] == 'accent' else 'legend'])
        if lm:
            ML.new_object('LEGEND_' + kid, lm, col['LEGENDS'], cap)
        sw = ML.empty('SW_' + kid, col['SWITCHES'], layer['SWITCHES'], (k['x'], k['u'], 0), size=3)
        for p in ('LowerHousing', 'UpperHousing'):
            ML.new_object(f'SW_{kid}_{p}', parts[p], col['SWITCHES'], sw)
        pl = ML.empty(f'SW_{kid}_Plunger', col['SWITCHES'], sw, size=2)
        driver(pl, 'location', 2, '-p*0.001', 'p', cap, 'press_mm')
        for p in ('Stem', 'Magnet'):
            ML.new_object(f'SW_{kid}_{p}', parts[p], col['SWITCHES'], pl)
        sp = ML.new_object(f'SW_{kid}_Spring', parts['Spring'], col['SWITCHES'], sw, (0, 0, SW.SPRING['h0']))
        driver(sp, 'scale', 2, f'1-p/{slen:.4f}', 'p', cap, 'press_mm')


def stabilisers(M, col, par):
    hm = I.stab_housing().to_mesh('STAB_Housing', [M['stab'], M['steel']])
    sm = I.stab_stem().to_mesh('STAB_Stem', [M['stem']])
    wires = {}
    for k in L.KEYS:
        if not k['stab']:
            continue
        s = k['stab']
        e = ML.empty('STAB_' + k['id'], col, par, (k['x'], k['u'], 0), size=3)
        for n, sx in (('L', -1), ('R', 1)):
            ML.new_object(f'STAB_{k["id"]}_{n}_Housing', hm, col, e, (sx * s, 0, 0))
            o = ML.new_object(f'STAB_{k["id"]}_{n}_Stem', sm, col, e, (sx * s, 0, 0))
            driver(o, 'location', 2, '-p*0.001', 'p', bpy.data.objects['CAP_' + k['id']], 'press_mm')
        if s not in wires:
            wires[s] = I.stab_wire(s).to_mesh(f'STAB_Wire_{s:g}', [M['steel']])
        w = ML.new_object(f'STAB_{k["id"]}_Wire', wires[s], col, e, (0, *I.WIRE_PIVOT))
        driver(w, 'rotation_euler', 0, f'-asin(p/{-I.WIRE_PIVOT[0]})', 'p', bpy.data.objects['CAP_' + k['id']], 'press_mm')


def master_view(sc):
    """Neutral working scene for editing and orbiting."""
    li = bpy.data.collections.new('LIGHTING_00'); ca = bpy.data.collections.new('CAMERAS_00')
    sc.collection.children.link(li); sc.collection.children.link(ca)
    sc.world = studio.world('World_00', (.25, .25, .26))
    studio.softbox(li, 'Work_Key', (-300, -200, 600), (0, 0, 20), (700, 500), 14)
    studio.softbox(li, 'Work_Rim', (300, 500, 350), (0, 0, 20), (700, 200), 14)
    sc.camera = studio.camera(ca, 'CAM_00_Assembly', studio.polar((0, 0, 15), -32, 34, 900), (0, 0, 15), lens=75)
    sc.render.engine = 'CYCLES'
    sc.cycles.device, sc.cycles.samples, sc.cycles.use_denoising = 'GPU', 128, True
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    sc.render.use_stamp_filename = False
    sc.view_settings.view_transform = 'Standard'
    sc.unit_settings.system, sc.unit_settings.length_unit = 'METRIC', 'MILLIMETERS'
    studio.viewports((0, 0, 15), 32, 34, 620)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = args[0] if args else os.path.join(ROOT, 'blender', 'scenes', 'VANTA_K75_HE_master.blend')
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    build()
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    print('SAVED', out, round(os.path.getsize(out) / 1e6, 1), 'MB')
