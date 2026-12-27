"""
Behind the scenes: the FORM / 03 set, seen from the side.

    MARGIN=/path/to/portfolio-pieces/MARGIN python creative/scenes/set.py --out set.png --width 2400

The sculpture, the backdrop, the five lights and the camera stand where form03.py puts them for
Version 02. In that file lights are invisible to the camera; here they get a plain housing and a
stand so the set can be read.
"""
import argparse, math, os, sys, time
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True); ap.add_argument("--width", type=int, default=960)
ap.add_argument("--aspect", type=float, default=1.6); ap.add_argument("--spp", type=int, default=24); ap.add_argument("--threads", type=int, default=0)
o = ap.parse_args()
sys.path.insert(0, os.path.join(os.environ["MARGIN"], "creative", "blender"))
import ribbon  # noqa: E402
import bpy, addon_utils  # noqa: E402
from mathutils import Vector  # noqa: E402

addon_utils.enable("cycles", default_set=True); bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable("cycles", default_set=True)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; cy = sc.cycles
cy.device = "CPU"; cy.samples = o.spp; cy.use_denoising = True; cy.max_bounces = 8; cy.sample_clamp_indirect = 8
if o.threads: sc.render.threads_mode = "FIXED"; sc.render.threads = o.threads
sc.view_settings.view_transform = "Khronos PBR Neutral"; sc.view_settings.exposure = -.3
sc.render.resolution_x = o.width; sc.render.resolution_y = round(o.width / o.aspect)


def material(name, color, metal=0, rough=.6, emit=0):
    m = bpy.data.materials.new(name)
    if m.node_tree is None: m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m


def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.update()
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me); me.materials.append(mat); sc.collection.objects.link(ob); return ob


def box(name, size, loc, mat, rot=None):
    x, y, z = (s / 2 for s in size)
    v = [(a, b, c) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
    ob = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat)
    ob.location = loc
    if rot: ob.rotation_euler = rot
    return ob


def rod(a, b, r, mat, n=12):
    a, b = Vector(a), Vector(b); d = (b - a); q = d.to_track_quat("Z", "Y")
    ring = [q @ Vector((r * math.cos(t), r * math.sin(t), 0)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    v = [a + p for p in ring] + [b + p for p in ring]
    return mesh("rod", v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], mat, True)


FLOOR = -3.4
steel, brass = material("steel", (.93, .94, .955), 1, .05), material("brass", (.985, .61, .30), 1, .06)
cobalt, black = material("cobalt", (.017, .046, .90), 0, .75), material("housing", (.014, .014, .015), 0, .5)
paper = material("floor", (.70, .685, .655), 0, .85)

TU, TD = ([0, .10, .24, .36, .44, .52, .64, .76, .90, 1], [10, 28, 92, 150, 177, 185, 206, 266, 322, 346])
def twist(u):
    uu = np.linspace(0, 1, 2000); v = np.interp(uu, TU, TD); k = np.hanning(301); k /= k.sum()
    return np.radians(np.interp(u, uu, np.convolve(np.pad(v, 150, mode="edge"), k, "valid")))

root = bpy.data.objects.new("sculpture", None); sc.collection.objects.link(root)
for i, c in enumerate(ribbon.lanes(count=7, spacing=.114, twist=twist, samples=520)[0]):
    v, f = ribbon.tube(c, .057 * .985, segments=28); ob = mesh(f"lane {i}", v, f, brass if i in (1, 2) else steel, True); ob.parent = root
root.rotation_euler = (0, 0, math.radians(-19)); root.location = (1.18, 0, .1); root.scale = (.9,) * 3
rod((1.18, .05, FLOOR), (1.3, .05, -1.95), .018, black)

# backdrop: a paper sweep on a pole instead of the endless wall in the file
wall, half = 1.75, 5.2; R = 1.1
arc = [(wall - R + R * math.sin(a), FLOOR + .02 + R - R * math.cos(a)) for a in np.linspace(0, math.pi / 2, 28)]
prof = [(-4.6, FLOOR + .02)] + arc + [(wall, 4.4)]; n = len(prof)
sweep = mesh("sweep", [(x, y, z) for x in (-half, half) for (y, z) in prof], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], cobalt, True)
rod((-half - .3, wall + .07, 4.4), (half + .3, wall + .07, 4.4), .085, material("core", (.42, .33, .24), 0, .8))
for x in (-half - .22, half + .22): rod((x, wall + .07, FLOOR), (x, wall + .07, 4.55), .03, black)
mesh("floor", [(-60, -60, FLOOR), (60, -60, FLOOR), (60, 60, FLOOR), (-60, 60, FLOOR)], [(0, 1, 2, 3)], paper)

LIGHTS = [  # name, position, width, height, colour, radiance
    ("overhead", (0, -1.6, 4.9), 5.6, 2.5, (1, .97, .93), 5.0), ("left", (-5.6, -2.2, .4), 2.5, 5.6, (1, .90, .78), 6.0),
    ("right", (5.4, -3.4, .2), .5, 5.6, (.86, .92, 1), 7.0), ("bank", (-3.4, -8.4, 4.2), 2.6, 1.9, (1, .95, .88), 6.0), ("key", (-6.0, -6.6, 5.2), .5, .5, (1, .955, .90), 60.0)]
for name, loc, w, h, col, k in LIGHTS:
    q = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y"); e = q.to_euler()
    front = mesh(name, [(-w / 2, -h / 2, -.06), (w / 2, -h / 2, -.06), (w / 2, h / 2, -.06), (-w / 2, h / 2, -.06)], [(0, 3, 2, 1)], material(name, col, 0, .5, k)); front.location = loc; front.rotation_euler = e
    box(name + " box", (w + .14, h + .14, .11), loc, black, e)
    back = Vector(loc) + q @ Vector((0, 0, .06))
    if name != "overhead": rod((back.x, back.y, FLOOR), back, .032, black)
    else:
        for x in (-3.0, 3.0): rod((x, -1.6, FLOOR), (x, -1.6, 5.05), .032, black)
        rod((-3.0, -1.6, 5.05), (3.0, -1.6, 5.05), .032, black)
key = bpy.data.lights.new("key", "AREA"); key.size = .4; key.energy = 1500; key.color = (1, .955, .9)
ko = bpy.data.objects.new("key", key); ko.location = (-5.9, -6.5, 5.1); ko.rotation_euler = (Vector((.6, 0, 0)) - Vector((-5.9, -6.5, 5.1))).to_track_quat("-Z", "Y").to_euler(); ko.visible_camera = False; sc.collection.objects.link(ko)

# the camera that takes the picture (13 units away in the file; nearer here so it fits the frame)
C = (0, -9.4, .1)
box("body", (.95, .75, .72), C, black); box("top", (.42, .5, .2), (0, -9.4, .52), black)
lens = rod((0, -9.05, .1), (0, -8.2, .1), .3, black, 40); rod((0, -8.2, .1), (0, -8.12, .1), .33, material("ring", (.25, .25, .26), 1, .3), 40)
for a in (90, 210, 330): rod((0, -9.4, -.28), (1.15 * math.cos(math.radians(a)), -9.4 + 1.15 * math.sin(math.radians(a)), FLOOR), .035, black)

w = bpy.data.worlds.new("w"); sc.world = w
if w.node_tree is None: w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.93, .92, .90, 1); bg.inputs[1].default_value = .3
cam = bpy.data.cameras.new("view"); cam.lens = 43; co = bpy.data.objects.new("view", cam); co.location = (12.6, -21.4, 6.4)
co.rotation_euler = (Vector((-.1, -2.9, .42)) - co.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(co); sc.camera = co
sc.render.filepath = os.path.abspath(o.out); t = time.time(); bpy.ops.render.render(write_still=True); print(f"DONE {time.time() - t:.0f}s", flush=True)
