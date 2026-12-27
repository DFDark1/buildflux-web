"""
New camera work in MARGIN's own scenes.

    export MARGIN=/path/to/portfolio-pieces/MARGIN PYTHONDONTWRITEBYTECODE=1
    python creative/scenes/film.py mono   --out frames/mono   --width 1920 --frames 54
    python creative/scenes/film.py offset --out frames/offset --width 1920 --frames 40
    python creative/scenes/film.py mono   --out test --width 480 --at 0,.3,.7,1

The scene files are executed exactly as they are in the project. Only the calls that place the
camera and the sun and start the render are replaced, so nothing here is a copy of the artwork.
Needs `pip install bpy==5.3.1 numpy`, as MARGIN's own documentation describes.
"""
import argparse, math, os, sys, time

ap = argparse.ArgumentParser()
ap.add_argument("shot", choices=["mono", "offset", "label", "cap", "stack"])
ap.add_argument("--out", required=True)
ap.add_argument("--width", type=int, default=1920)
ap.add_argument("--aspect", type=float, default=16 / 9)
ap.add_argument("--spp", type=int, default=32)
ap.add_argument("--frames", type=int, default=0)
ap.add_argument("--at", default="")          # single moments, 0 to 1
ap.add_argument("--threads", type=int, default=0)
ap.add_argument("--v", type=int, default=2)
o = ap.parse_args()

SCENES = os.path.join(os.environ["MARGIN"], "creative", "blender")
sys.path.insert(0, SCENES)
import studio as S  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402


def ease(t): return t * t * t * (t * (t * 6 - 15) + 10)
def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b)) if isinstance(a, (tuple, list)) else a + (b - a) * t


def track(keys, t):
    """Values at t from [(time, value), ...], eased between keys."""
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1: return mix(a, b, ease((t - t0) / (t1 - t0)) if t > t0 else 0)
    return keys[-1][1]


def orbit(target, distance, azimuth, height):
    """Camera position from a distance, a compass angle (0 is the front) and an elevation."""
    a, h = math.radians(azimuth), math.radians(height)
    return tuple(c + distance * d for c, d in zip(target, (math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))))


SHOTS = {
    # the lid of the jar, straight down, then the whole range while the sun goes round
    "mono": dict(scene="mono", lens=[(0, 92), (1, 74)], fstop=5.6,
                 target=[(0, (-1.6, -7.2, 5.0)), (.18, (-1.6, -7.2, 5.0)), (1, (.6, -1.5, 7.4))],
                 orbit=[(0, (34, 0, 89.0)), (.14, (34, 0, 88.0)), (1, (64, -9, 13))],
                 sun=[(0, (.55, 1.0, -.95)), (1, (1.0, .22, -.36))]),
    "offset": dict(scene="offset", lens=[(0, 78), (1, 62)], fstop=8,
                   target=[(0, (-3.6, -2.2, 1.6)), (1, (1.4, .2, 0))],
                   orbit=[(0, (52, -5, 84)), (1, (84, 5, 71))]),
    # stills
    "label": dict(scene="mono", lens=[(0, 118)], fstop=3.2, target=[(0, (4.4, -5.6, 6.6))], orbit=[(0, (40, -24, 9))], sun=[(0, (1.0, .52, -.46))]),
    "cap": dict(scene="mono", lens=[(0, 120)], fstop=3.4, target=[(0, (.6, -6.2, 5.4))], orbit=[(0, (44, -30, 27))], sun=[(0, (1.0, .36, -.5))]),
    "stack": dict(scene="offset", lens=[(0, 92)], fstop=4, target=[(0, (4.6, -6.6, 1.2))], orbit=[(0, (52, 26, 24))]),
}
shot = SHOTS[o.shot]
state = {}

# the scene file parses its own arguments
sys.argv = [shot["scene"], "--v", str(o.v), "--width", str(o.width), "--spp", str(o.spp), "--threads", str(o.threads)]
original_scene, original_sun = S.scene, S.sun


def scene(a, _aspect, *rest, **kw):
    sc = original_scene(a, o.aspect, *rest, **kw)
    sc.render.use_persistent_data = True
    return sc


def sun(sc, *rest, **kw):
    state["sun"] = original_sun(sc, *rest, **kw)
    return state["sun"]


def camera(sc, *_ignored, **_kw):
    c = bpy.data.cameras.new("film"); cam = bpy.data.objects.new("film", c)
    c.clip_end = 5000; c.clip_start = .01; c.dof.use_dof = True; c.dof.aperture_fstop = shot["fstop"]
    sc.collection.objects.link(cam); sc.camera = cam; state["cam"] = cam
    return cam


def pose(t):
    cam = state["cam"]
    target = track(shot["target"], t); at = orbit(target, *track(shot["orbit"], t))
    cam.location = at
    cam.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = track(shot["lens"], t)
    cam.data.dof.focus_distance = (Vector(target) - Vector(at)).length
    if "sun" in shot and "sun" in state:
        state["sun"].rotation_euler = Vector(track(shot["sun"], t)).to_track_quat("-Z", "Y").to_euler()


def render(sc, _a):
    moments = [float(x) for x in o.at.split(",")] if o.at else [i / max(1, o.frames - 1) for i in range(o.frames)]
    os.makedirs(o.out, exist_ok=True)
    for i, t in enumerate(moments):
        path = os.path.abspath(os.path.join(o.out, f"{o.shot}-{t:g}.png" if o.at else f"{i:03d}.png"))
        if os.path.exists(path) and not o.at: continue
        pose(t); sc.render.filepath = path; t0 = time.time()
        bpy.ops.render.render(write_still=True); print(f"FRAME {o.shot} {i} {time.time() - t0:.1f}s", flush=True)


S.scene, S.sun, S.camera, S.render = scene, sun, camera, render
source = os.path.join(SCENES, shot["scene"] + ".py")
exec(compile(open(source).read(), source, "exec"), {"__name__": "__main__", "__file__": source})
