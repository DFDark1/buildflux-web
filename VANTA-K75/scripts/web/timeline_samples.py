"""Reference values of the choreography for web-test/tools/check-timeline.mjs. No Blender scene needed:

    blender -b --factory-startup -P scripts/web/timeline_samples.py
"""
import json
import os
import sys
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from motion import timeline as T

out = []
for t in np.round(np.linspace(0, T.END, 721), 4).tolist():
    k = T.keys(t); lv = T.lights(t)
    out.append(dict(t=t, camera=T.camera(t).tolist(), status=T.status(t).tolist(), backlight=T.backlight(t), sample=T.sample(t).tolist(),
                    layers={n: T.layer(t, n) for n in T._WIN if n not in ('KEYCAPS', 'SWITCHES')}, slide=T.gasket_slide(t), drift=T.screw_drift(T.layer(t, 'FASTENERS')), hover=T.hover(t),
                    fronts=T.fronts(t).tolist(), press=k[0].tolist(), cap=k[1].tolist(), sw=k[2].tolist(), phase=k[3].tolist(), lights=lv, exposure=T.exposure(t)))
p = os.path.join(ROOT, 'web-test', 'model', 'timeline-samples.json')
os.makedirs(os.path.dirname(p), exist_ok=True)
json.dump(out, open(p, 'w'))
print('SAMPLES', len(out), round(os.path.getsize(p) / 1e6, 1), 'MB')
