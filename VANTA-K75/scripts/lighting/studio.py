"""Purpose-built studio sets, one Blender scene per inspection shot.

Every light is a shaped source (softbox, strip) placed from the mirror direction
of the surface it has to reveal. No HDRI is used.
"""
import math
import bpy
from mathutils import Vector
import config as C
from materials.library import Tree

MM = C.UNIT


def look(obj, loc, target, roll=0.0):
    a, b = Vector(loc) * MM, Vector(target) * MM
    obj.location = a
    q = (b - a).to_track_quat('-Z', 'Y')
    obj.rotation_euler = q.to_euler()
    if roll:
        obj.rotation_euler.rotate_axis('Z', math.radians(roll))
    return obj


def polar(target, az, el, dist):
    """Position around a target. az 0 = front of the board, 90 = right."""
    a, e = math.radians(az), math.radians(el)
    return (target[0] + dist * math.cos(e) * math.sin(a), target[1] - dist * math.cos(e) * math.cos(a), target[2] + dist * math.sin(e))


def softbox(col, name, loc, target, size, level, tint=(1, 1, 1), fade=None, roll=0.0, spread=180):
    """Rectangular source. level is the radiance of the panel in scene-linear
    units (1.0 = display white), independent of its size and distance.
    fade: ('x'|'y', lo, hi) brightness ramp across the panel, or ('c', lo, hi)
    from the rim (lo) to a soft hot spot in the centre (hi)."""
    l = bpy.data.lights.new(name, 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y = size[0] * MM, size[1] * MM
    l.energy = level * math.pi * l.size * l.size_y
    l.color = tint
    l.spread = math.radians(spread)
    if fade:
        l.use_nodes = True
        t = l.node_tree
        em = next(n for n in t.nodes if n.type == 'EMISSION')
        g = t.nodes.new('ShaderNodeNewGeometry')
        s = t.nodes.new('ShaderNodeSeparateXYZ')
        r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'
        t.links.new(g.outputs['Parametric'], s.inputs[0])
        if fade[0] == 'c':
            d = t.nodes.new('ShaderNodeVectorMath'); d.operation = 'DISTANCE'
            t.links.new(g.outputs['Parametric'], d.inputs[0]); d.inputs[1].default_value = (.5, .5, 0)
            r.inputs[1].default_value, r.inputs[2].default_value = .5, 0.0
            t.links.new(d.outputs['Value'], r.inputs[0])
        else:
            t.links.new(s.outputs[0 if fade[0] == 'x' else 1], r.inputs[0])
        r.inputs[3].default_value, r.inputs[4].default_value = fade[1], fade[2]
        t.links.new(r.outputs[0], em.inputs['Strength'])
    o = bpy.data.objects.new(name, l)
    o.visible_camera = False
    look(o, loc, target, roll)
    col.objects.link(o)
    return o


def exclude(light, *things):
    """Flag a light off product collections (by name) or single objects."""
    c = bpy.data.collections.new('FLAG_' + light.name)
    light.light_linking.receiver_collection = c
    for t in things:
        if isinstance(t, str):
            c.children.link(bpy.data.collections[t])
        else:
            c.objects.link(t)
    for ch in list(c.collection_children) + list(c.collection_objects):
        ch.light_linking.link_state = 'EXCLUDE'
    return light


def only(light, *things):
    """Snoot: the light reaches nothing but these objects."""
    c = bpy.data.collections.new('ONLY_' + light.name)
    light.light_linking.receiver_collection = c
    for t in things:
        c.objects.link(t)
    return light


def ORANGE():
    return [o for o in bpy.data.objects if o.name in ('CAP_Esc', 'CAP_Enter', 'LEGEND_Esc', 'LEGEND_Enter')]


def unit(v):
    v = Vector(v)
    return v / v.length


UP = (0.0, -C.SIN, C.COS)                       # top face of the enclosure
CH_FRONT = tuple(unit(Vector(UP) + Vector((0, -1, 0))))   # perimeter chamfers
CH_RIGHT = tuple(unit(Vector(UP) + Vector((1, 0, 0))))
CH_LEFT = tuple(unit(Vector(UP) + Vector((-1, 0, 0))))
CH_REAR = tuple(unit(Vector(UP) + Vector((0, 1, 0))))


def reveal(col, name, cam, point, normal, dist, size, level, shift=(0, 0, 0), **kw):
    """Softbox placed where the camera sees it mirrored in one given surface."""
    p, n = Vector(point), unit(normal)
    v = unit(Vector(cam) - p)
    r = 2 * v.dot(n) * n - v
    return softbox(col, name, tuple(p + r * dist + Vector(shift)), point, size, level, **kw)


def surface(name, colour, rough, spec=.5, grain=0.0, per_mm=.6):
    T = Tree(name)
    T.set(Base_Color=(*colour, 1) if len(colour) == 3 else colour, Roughness=rough, Specular_IOR_Level=spec)
    if grain:
        v = T.coords(False)
        T.set(Normal=T.bump(T.noise(v, per_mm, 5, .6), grain))
    return T.m


def sweep(col, name, material, z=0.0, back=900.0, front=-1600.0, width=6000.0, height=1800.0, radius=500.0):
    """Seamless cyclorama: floor, curved cove and wall."""
    prof = [(front, z), (back, z)]
    for i in range(1, 25):
        a = i / 24 * math.pi / 2
        prof.append((back + radius * math.sin(a), z + radius * (1 - math.cos(a))))
    prof.append((back + radius, z + height))
    v, f = [], []
    for y, h in prof:
        v += [(-width / 2 * MM, y * MM, h * MM), (width / 2 * MM, y * MM, h * MM)]
    for i in range(len(prof) - 1):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o


def camera(col, name, loc, target, lens=85, ortho=None, fstop=None, focus=None, roll=0.0, shift=(0, 0)):
    c = bpy.data.cameras.new(name)
    c.lens, c.clip_start, c.clip_end = lens, .005, 50
    c.display_size = .03                    # symbol in the 3D view, metres
    c.shift_x, c.shift_y = shift
    if ortho:
        c.type, c.ortho_scale = 'ORTHO', ortho * MM
    o = bpy.data.objects.new(name, c)
    look(o, loc, target, roll)
    if fstop:
        c.dof.use_dof = True
        c.dof.aperture_fstop = fstop
        c.dof.focus_distance = (Vector(focus or target) - Vector(loc)).length * MM
        c.dof.aperture_blades = 9
    col.objects.link(o)
    return o


def viewports(target, azimuth, elevation, distance, lens=85, near=10):
    """Window layout saved in the file: every 3D view opens close to the model. A smaller
    near limit costs depth precision, and the legends disappear in the cap surface."""
    q = (Vector(target) - Vector(polar(target, azimuth, elevation, distance))).to_track_quat('-Z', 'Y')
    for area in (a for s in bpy.data.screens for a in s.areas if a.type == 'VIEW_3D'):
        v = area.spaces.active
        v.lens, v.clip_start, v.clip_end = lens, near * MM, 100
        v.shading.show_cavity, v.shading.show_object_outline = True, False      # outlines would swallow the legends
        v.overlay.show_relationship_lines = False
        r = v.region_3d
        r.view_perspective, r.view_distance = 'PERSP', distance * MM
        r.view_location, r.view_rotation = Vector(target) * MM, q


def world(name, colour):
    w = bpy.data.worlds.new(name)
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*colour, 1)
    return w


def new_scene(name, product, res=(3840, 2160), samples=384, exposure=0.0, link_product=True):
    sc = bpy.data.scenes.new(name)
    if link_product:
        sc.collection.children.link(product)
    li = bpy.data.collections.new('LIGHTING_' + name[:2]); ca = bpy.data.collections.new('CAMERAS_' + name[:2])
    sc.collection.children.link(li); sc.collection.children.link(ca)
    sc.unit_settings.system, sc.unit_settings.length_unit = 'METRIC', 'MILLIMETERS'
    r = sc.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y, r.resolution_percentage = *res, 100
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGB'
    r.image_settings.color_depth, r.image_settings.compression = '8', 60
    r.dither_intensity = 1.0
    r.film_transparent = False
    r.use_stamp_filename = False            # keeps the folder path out of published images
    cy = sc.cycles
    cy.device, cy.samples = 'GPU', samples
    cy.use_adaptive_sampling, cy.adaptive_threshold = True, .008
    cy.use_denoising, cy.denoiser = True, 'OPENIMAGEDENOISE'
    cy.denoising_prefilter, cy.denoising_input_passes = 'ACCURATE', 'RGB_ALBEDO_NORMAL'
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces = 10, 4, 6
    cy.transmission_bounces, cy.transparent_max_bounces = 8, 8
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect, cy.blur_glossy = 8.0, .6
    vs = sc.view_settings
    # Standard keeps the specified hex colours exact and leaves the blacks open;
    # highlights are held inside the range by the light levels instead.
    vs.view_transform, vs.look, vs.exposure, vs.gamma = 'Standard', 'None', exposure, 1.0
    return sc, li, ca


# ---------------------------------------------------------------------- sets --
def overhead(product):
    sc, li, ca = new_scene('01_Overhead', product)
    sc.world = world('World_01', (.06, .06, .0605))
    floor = sweep(li, 'Backdrop_01', surface('Studio_01_Grey', (.37, .37, .373), .9, .1), back=3000, front=-3000)
    t = (0, 0, 20)
    softbox(li, 'Key_Left_Rear', polar(t, 222, 46, 1000), t, (900, 700), 6.0, fade=('x', .75, 1))
    softbox(li, 'Fill_Right', polar(t, 82, 34, 950), t, (700, 420), 3.0)
    softbox(li, 'Fill_Front', polar(t, 0, 28, 1000), t, (1000, 300), 3.2)
    top = softbox(li, 'Ceiling', (-240, -330, 1300), (0, 0, 0), (1100, 800), .55, fade=('x', .15, 1))
    # off the mirror-like plate, and off the orange caps so their dark legends keep contrast
    exclude(top, 'PLATE', 'SWITCHES', 'STABILIZERS', *ORANGE())
    # aimed at Enter, which gets less of the key light than Esc
    only(softbox(li, 'Accent_Fill', polar(t, 62, 42, 850), (95, 0, 30), (420, 420), 2.4), *ORANGE())
    # low ring that only the case sees: draws the perimeter chamfer as one continuous line
    for i in range(12):
        az = i * 30
        lv = (1.5 + .7 * math.cos(math.radians(az - 225))) * (1.0 + .9 * max(0, math.cos(math.radians(az))))
        exclude(softbox(li, f'Chamfer_Ring_{i:02d}', polar(t, az, 4, 760), t, (420, 110), lv), floor, 'KEYCAPS', 'LEGENDS', 'PLATE', 'SWITCHES', 'STABILIZERS')
    sc.camera = camera(ca, 'CAM_01_Overhead', (0, 0, 1500), (0, 0, 0), ortho=372)
    return sc


def hero(product):
    sc, li, ca = new_scene('02_Hero', product, samples=512)
    sc.world = world('World_02', (.006, .006, .0061))
    floor = sweep(li, 'Backdrop_02', surface('Studio_02_Dark', (.0125, .0126, .0129), .24, .30, grain=14, per_mm=.05), back=1300)
    t = (4, -6, 11)
    cam = polar(t, 31, 24, 960)
    far = 850
    sheen = reveal(li, 'Top_Sheen', cam, (-60, 30, 28), UP, far, (820, 330), 2.1, roll=-16, fade=('y', .05, 1))
    # the orange caps are flagged off the sheen, otherwise they wash out to salmon
    exclude(sheen, floor, *ORANGE())
    softbox(li, 'Overhead_Key', (-260, -90, 820), (0, 0, 20), (520, 420), 8.0, fade=('x', 1, .5))
    exclude(softbox(li, 'Rear_Rim', polar(t, 205, 21, 820), (0, 0, 25), (1000, 110), 7.5), floor, *ORANGE())
    # a dim strip seen only in the polished floor: lifts the silhouette off the dark
    only(softbox(li, 'Floor_Glow', polar(t, 216, 25, 900), t, (1350, 330), 2.1, fade=('c', 0, 1)), floor)
    reveal(li, 'Chamfer_Front', cam, (0, -68, 20), CH_FRONT, far, (1150, 130), 8.0)
    reveal(li, 'Chamfer_Right', cam, (161, 0, 26), CH_RIGHT, far, (620, 330), 5.5, fade=('y', .06, 1))
    front = softbox(li, 'Front_Edge', polar(t, -27, 5, 700), (60, -69, 12), (620, 110), 13.0, fade=('x', .35, 1))
    exclude(front, 'KEYCAPS', 'LEGENDS', floor)
    softbox(li, 'Cap_Fronts', polar(t, -30, 10, 1000), t, (900, 220), 2.6, fade=('x', 1, .3))
    softbox(li, 'Backdrop_Glow', (-230, 820, 300), (-300, 1650, 230), (420, 200), 3.4)
    sc.camera = camera(ca, 'CAM_02_Hero', cam, t, lens=80, fstop=45, focus=(60, -30, 28))
    return sc


def side(product):
    sc, li, ca = new_scene('03_Side_Profile', product)
    sc.world = world('World_03', (.008, .008, .0081))
    b = sweep(li, 'Backdrop_03', surface('Studio_03_Dark', (.022, .0222, .0227), .42, .30, grain=18, per_mm=.05), back=420, radius=1300, height=2600)
    b.rotation_euler[2] = math.radians(-90)
    cam = (-1500, -20, 42)
    t = (-162, -1, 21.5)
    reveal(li, 'Chamfer_Left', cam, (-161, 0, 26), CH_LEFT, 560, (320, 420), 5.5, fade=('y', 1, .5))
    reveal(li, 'Cap_Sides', cam, (-150, 10, 32), (-.95, .12, .30), 800, (420, 200), 5.2, fade=('x', .3, 1))
    reveal(li, 'Wall_Gradient', cam, (-162, 46, 18), (-1, .10, .13), 560, (330, 230), 8.5, fade=('x', .05, 1))
    # rims: thin highlights along the top edges make the row sculpt readable
    exclude(softbox(li, 'Rim_Top', (420, 0, 620), (0, 0, 30), (560, 200), 9.0), b)
    softbox(li, 'Rim_Rear', polar(t, 162, 30, 700), t, (420, 120), 8.0)
    softbox(li, 'Rim_Front', polar(t, 16, 26, 700), t, (420, 120), 7.0)
    only(softbox(li, 'Backdrop_Glow', (150, 30, 720), (1250, 30, 330), (900, 520), 32.0, fade=('c', 0, 1)), b)
    sc.camera = camera(ca, 'CAM_03_Side', cam, t, lens=265)
    return sc


def macro(product):
    sc, li, ca = new_scene('04_Macro_Escape', product, samples=512)
    sc.cycles.denoising_prefilter = 'NONE'      # keeps the moulded grain carried by the normal pass
    sc.world = world('World_04', (.008, .008, .0081))
    floor = sweep(li, 'Backdrop_04', surface('Studio_04_Dark', (.016, .0162, .0166), .6, .3), back=700)
    t = (-129, 47, 31)
    cam = polar(t, -24, 33, 230)
    top = (0, -.139, .990)
    # raking key: low enough over the cap tops for the grain and the dish to cast relief
    exclude(softbox(li, 'Raking_Key', polar(t, 248, 24, 430), t, (260, 130), 15.0), 'HOUSING')
    sheen = reveal(li, 'Cap_Top_Sheen', cam, (-120, 52, 40), top, 420, (420, 150), 2.4, shift=(40, 110, 60), fade=('y', .05, 1))
    exclude(sheen, floor, *ORANGE())
    softbox(li, 'Overhead_Soft', (-200, -40, 430), t, (320, 260), 2.2)
    reveal(li, 'Chamfer_Left', cam, (-161, 40, 32), CH_LEFT, 420, (300, 160), 2.2)
    reveal(li, 'Cap_Fronts', cam, (-136, 44, 34), (0, -.94, .34), 460, (300, 100), 2.0, shift=(-40, 0, 40))
    softbox(li, 'Rim_Right_Rear', polar(t, 124, 22, 460), t, (300, 100), 7.0)
    softbox(li, 'Backdrop_Glow', (40, 330, 240), (140, 1000, 160), (420, 160), 12.0)
    sc.camera = camera(ca, 'CAM_04_Macro', cam, t, lens=100, fstop=36, focus=(-141, 46, 38))
    return sc


def underside(product):
    """The product is an instance here, turned over about its long axis."""
    sc, li, ca = new_scene('05_Underside', product, link_product=False)
    sc.world = world('World_05', (.008, .008, .0081))
    floor = sweep(li, 'Backdrop_05', surface('Studio_05_Dark', (.0125, .0126, .0129), .24, .30, grain=14, per_mm=.05), back=1200)
    inst = bpy.data.objects.new('VANTA_K75_Inverted', None)
    inst.instance_type, inst.instance_collection = 'COLLECTION', product
    inst.empty_display_size = .02
    tilt = 7.4
    inst.rotation_euler = (math.pi + math.radians(tilt), 0, 0)
    inst.location = (0, 0, .0325)
    li.objects.link(inst)
    t = (-5, -13, 24)
    cam = polar(t, -24, 43, 1000)
    base = (0, -math.sin(math.radians(tilt)), math.cos(math.radians(tilt)))
    sheen = reveal(li, 'Base_Sheen', cam, (95, 40, 34), base, 850, (640, 260), 7.6, roll=22, fade=('y', .02, 1))
    exclude(sheen, floor)
    softbox(li, 'Overhead_Key', (260, -160, 820), t, (620, 420), 3.6)
    reveal(li, 'Chamfer_Front', cam, (0, -68, 24), unit(Vector(base) + Vector((0, -1, 0))), 850, (1150, 130), 15.0)
    reveal(li, 'Chamfer_Left', cam, (-161, 0, 30), unit(Vector(base) + Vector((-1, 0, 0))), 850, (620, 260), 11.0)
    softbox(li, 'Front_Low', polar(t, 24, 8, 1000), t, (1000, 260), 5.0, fade=('x', .35, 1))
    exclude(softbox(li, 'Rim_Right', polar(t, 112, 24, 850), t, (620, 130), 5.0), floor)
    only(softbox(li, 'Floor_Glow', polar(t, 148, 40, 900), t, (1500, 460), 2.6, fade=('c', 0, 1)), floor)
    sc.camera = camera(ca, 'CAM_05_Underside', cam, t, lens=84, fstop=45)
    return sc


SETS = {'01_Overhead': overhead, '02_Hero': hero, '03_Side_Profile': side, '04_Macro_Escape': macro, '05_Underside': underside}
