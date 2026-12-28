"""Mathematical layout validation. Runs in plain Python, before any geometry."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import config as C
from geometry import layout as L

results = []
def check(name, ok, detail=""):
    results.append(ok)
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f"  ({detail})" if detail else ""))

K, B = L.KEYS, L.BY_ID
expected = """Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Prt Del
Grave 1 2 3 4 5 6 7 8 9 0 Minus Equal Backspace Home
Tab Q W E R T Y U I O P LBracket RBracket Backslash PgUp
CapsLock A S D F G H J K L Semicolon Quote Enter PgDn
LShift Z X C V B N M Comma Period Slash RShift Up
LCtrl LWin LAlt Space RAlt Fn RCtrl Left Down Right""".split("\n")

check("exactly 82 keys", len(K) == 82, f"{len(K)}")
check("no duplicate ids", len(B) == len(K))
for i, line in enumerate(expected):
    got = [k["id"] for k in sorted((k for k in K if k["row"] == i), key=lambda k: k["x"])]
    check(f"row {i} membership and order", got == line.split(), f"{len(got)} keys")

widths = dict(Tab=1.5, Backslash=1.5, CapsLock=1.75, Backspace=2, Enter=2.25, LShift=2.25,
              RShift=1.75, Space=6.25, LCtrl=1.25, LWin=1.25, LAlt=1.25)
check("special key widths", all(B[k]["width_u"] == w for k, w in widths.items()))
check("all other keys 1u", all(k["width_u"] == 1 for k in K if k["id"] not in widths))

def gap(a, b):
    dx = abs(a["x"] - b["x"]) - (a["cap_w"] + b["cap_w"]) / 2
    du = abs(a["u"] - b["u"]) - (a["cap_d"] + b["cap_d"]) / 2
    return max(dx, du)
gaps = [gap(a, b) for i, a in enumerate(K) for b in K[i + 1:]]
check("no intersecting keycaps", min(gaps) > 0, f"smallest skirt gap {min(gaps):.3f} mm")
rows = {}
for k in K: rows.setdefault(k["row"], []).append(k)
in_row = [round(gap(a, b), 6) for r in rows.values() for a, b in zip(r, r[1:])]
check("in-row gaps are only 0.90 or 0.90 + 0.25u", set(in_row) <= {0.9, round(0.9 + .25 * C.U, 6)},
      f"{sorted(set(in_row))}")

st = lambda a, b: round((B[b]["x"] - B[a]["x"]) / C.U, 6)
check("stagger numbers>Q row 0.5u", st("1", "Q") == 0.5, f"{st('1','Q')}")
check("stagger Q>A row 0.25u", st("Q", "A") == 0.25, f"{st('Q','A')}")
check("stagger A>Z row 0.5u", st("A", "Z") == 0.5, f"{st('A','Z')}")
check("Up is directly above Down", B["Up"]["x"] == B["Down"]["x"])
check("arrow row pitch 1u", st("Left", "Down") == 1 and st("Down", "Right") == 1)
nav = [B[k]["x"] for k in ("Del", "Home", "PgUp", "PgDn", "Right")]
check("navigation column aligned", max(nav) - min(nav) < 1e-9)
check("stabilised keys", sorted(k["id"] for k in K if k["stab"]) == ["Backspace", "Enter", "LShift", "Space"],
      ", ".join(f"{k['id']} +/-{k['stab']}" for k in K if k["stab"]))

sx, su = L.status_cell()
sd = min(max(abs(k["x"] - sx) - k["cap_w"] / 2, abs(k["u"] - su) - k["cap_d"] / 2) for k in K)
check("status cell is free of keycaps", sd > C.U / 2 - 1e-6 + C.CAP_GAP / 2 - 1e-6, f"nearest skirt {sd:.2f} mm from cell centre")

bx = C.CASE_W / 2 - C.GRID_W / 2 - C.WELL_CLEAR
bu = (C.CASE_D / 2 / C.COS) - C.GRID_D / 2 - C.WELL_CLEAR
check("bezels slim and even", abs(bx - bu) < 0.4, f"sides {bx:.2f} mm, front/back {bu:.2f} mm")

# heights
def cap_edges(k):
    s = C.SCULPT[k["profile"]]
    from math import tan, radians
    t = tan(radians(s["tilt"]))
    for v in (-C.CAP_TOP_D / 2, C.CAP_TOP_D / 2):
        yield C.deck_to_world(0, k["u"] + C.CAP_TOP_SHIFT + v, C.CAP_SEAT + s["h"] - t * v)[2]
top = max(max(cap_edges(k)) for k in K)
check("assembled height near 39 mm", abs(top - C.TARGET_H) < 1.0, f"{top:.2f} mm")
front = C.plane_z(-C.CASE_D / 2, C.TOP_W); rear = C.plane_z(C.CASE_D / 2, C.TOP_W)
print(f"       case height front {front:.2f} mm, rear {rear:.2f} mm")

# clearances through the stack
z = lambda u, w: C.deck_to_world(0, u, w)[2]
check("front floor thickness >= 1.4 mm", z(C.TUB_U[0], C.FLOOR_W) - C.BOTTOM_Z >= 1.4, f"{z(C.TUB_U[0], C.FLOOR_W) - C.BOTTOM_Z:.2f} mm")
foot_edge = min(y for _, y in C.FEET) - C.FOOT_SIZE[1] / 2
fu = (foot_edge - C.DECK_Y0 + C.FLOOR_W * C.SIN) / C.COS
check("material above front feet >= 1.0 mm", z(fu, C.FLOOR_W) - C.BOTTOM_Z - C.FOOT_RECESS >= 1.0, f"{z(fu, C.FLOOR_W) - C.BOTTOM_Z - C.FOOT_RECESS:.2f} mm")
check("bottom foam clears PCB and floor", C.FOAM_BOT_TOP - C.FOAM_BOT_T >= C.FLOOR_W - 1e-9 and C.FOAM_BOT_TOP < C.PCB_BOT)
check("cap skirt clears switch flange at full travel", C.CAP_SEAT - C.TRAVEL > 1.0, f"{C.CAP_SEAT - C.TRAVEL:.2f} mm above plate, flange 1.0 mm")
usb_top = z(C.CASE_D / 2 / C.COS, C.USB_W) + C.USB_RECESS[1] / 2
seam_z = C.plane_z(C.CASE_D / 2, C.SEAM_LO)
check("USB recess clears housing seam", seam_z - usb_top > 1.5, f"{seam_z - usb_top:.2f} mm")
print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
