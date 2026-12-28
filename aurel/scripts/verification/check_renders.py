"""Check the delivered photographs: present, complete, readable, sensibly exposed, and still showing
exactly the product, light and camera of the master file that is delivered with them.

    blender -b --factory-startup blender/scenes/AUREL_H1_master.blend -P scripts/verification/check_renders.py -- [out.json]
"""
import json
import os
import re
import sys
import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'renders', 'final')
WANT = {'01_Hero': (2560, 1440), '02_FrontSilhouette': (2560, 1440), '03_SideProfile': (1600, 2000), '04_LeatherMacro': (2560, 1440),
        '05_MechanicalMacro': (2560, 1440), '06_TravelPosition': (2560, 1440), '07_ExplodedAssembly': (2560, 1440)}
R, ok = {}, True
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from verification.fingerprint import photo_codes                                # noqa: E402
CODE = photo_codes()
NOTE = os.path.join(ROOT, 'documentation', 'verification', 'final_renders.json')
note = json.load(open(NOTE)) if os.path.exists(NOTE) else {}
for n, (mw, mh) in WANT.items():
    f = os.path.join(OUT, n + '.png')
    if not os.path.exists(f):
        R[n] = dict(ok=False, why='missing'); ok = False; print('FAIL', n, 'missing'); continue
    raw = open(f, 'rb').read()
    whole = raw[:8] == b'\x89PNG\r\n\x1a\n' and raw[-8:-4] == b'IEND'
    # Blender can write scene paths and host names into PNG text chunks
    leak = [k.decode('latin1') for k in re.findall(rb'tEXt([ -~]{1,60})', raw)]
    im = bpy.data.images.load(f, check_existing=False)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(h, w, im.channels)[..., :3]
    white, black = float((a.min(-1) > .998).mean()), float((a.max(-1) < .004).mean())
    paper = np.median(np.concatenate([a[-h // 20:, :w // 4].reshape(-1, 3), a[h // 3:h // 2, :w // 40].reshape(-1, 3)]), 0)
    same = note.get(n, {}).get('code') == CODE[n]
    good = same and whole and w >= mw and h >= mh and white < .02 and black < .02 and not [k for k in leak if ':\\' in k or '/' in k]
    ok &= good
    R[n] = dict(ok=bool(good), matches_master=same, size=[w, h], mb=round(len(raw) / 1e6, 1), blown_pct=round(white * 100, 3), black_pct=round(black * 100, 3), paper='#%02X%02X%02X' % tuple(int(round(v * 255)) for v in paper))
    print('PASS' if good else 'FAIL', n, R[n], leak[:4])
    bpy.data.images.remove(im)
print('RENDERS', 'PASS' if ok else 'FAIL', f'{sum(r["ok"] for r in R.values())}/{len(WANT)}')
for x in sys.argv:
    if x.endswith('.json'):
        json.dump(R, open(x, 'w'), indent=1)
