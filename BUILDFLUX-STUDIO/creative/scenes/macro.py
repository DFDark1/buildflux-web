"""
The macro glide along FORM / 03. Calls the project's own form03.py once per frame with a moving
camera; the scene file is not changed.

    export MARGIN=/path/to/portfolio-pieces/MARGIN PYTHONDONTWRITEBYTECODE=1
    python creative/scenes/macro.py --out frames/macro --width 1600 --frames 60
"""
import argparse, os, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True); ap.add_argument("--width", type=int, default=1600)
ap.add_argument("--frames", type=int, default=60); ap.add_argument("--spp", type=int, default=24)
ap.add_argument("--threads", type=int, default=0)
o = ap.parse_args()
scene = os.path.join(os.environ["MARGIN"], "creative", "blender", "form03.py")

# time, pan x, pan z, turn of the sculpture, focus distance
KEYS = [(0, -1.02, .92, -36, 7.0), (.5, -.52, .02, -25, 6.7), (1, .62, -.92, -12, 6.95)]


def at(t):
    """Catmull-Rom through the keys, with a soft start and stop."""
    t = t * t * (3 - 2 * t)
    i = 0 if t < .5 else 1
    u = (t - KEYS[i][0]) / .5
    p = [KEYS[max(0, i - 1)], KEYS[i], KEYS[i + 1], KEYS[min(2, i + 2)]]
    return [.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
            for a, b, c, d in zip(*[k[1:] for k in p])]


os.makedirs(o.out, exist_ok=True)
for f in range(o.frames):
    path = os.path.join(o.out, f"{f:03d}.png")
    if os.path.exists(path): continue
    x, z, az, focus = at(f / (o.frames - 1))
    sets = dict(lens=135, dist=7.0, pan=f"[{x:.4f},{z:.4f}]", az=f"{az:.3f}", dof=f"[{focus:.3f},1.1]")
    cmd = [sys.executable, scene, "--format", "loop", "--t", "1", "--width", str(o.width), "--spp", str(o.spp),
           "--threads", str(o.threads), "--out", path] + [a for k, v in sets.items() for a in ("--set", f"{k}={v}")]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print("FRAME macro", f, "ok" if os.path.exists(path) else r.stderr[-300:], flush=True)
