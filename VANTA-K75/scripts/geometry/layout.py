"""82-key 75 % ANSI layout, positions computed from unit widths (no bpy)."""
import config as C

ALPHA, MOD, ACCENT = "alpha", "mod", "accent"


def _row(*items):
    return items


# (id, width in u, colour group, legend). A float is a gap in u.
# Legends: str = single text, tuple = (shift, base) stacked pair, "@x" = drawn symbol.
ROWS = [
    ("R0", _row(("Esc", 1, ACCENT, "Esc"), .25,
                *[(f"F{i}", 1, ALPHA, f"F{i}") for i in range(1, 5)], .25,
                *[(f"F{i}", 1, MOD, f"F{i}") for i in range(5, 9)], .25,
                *[(f"F{i}", 1, ALPHA, f"F{i}") for i in range(9, 13)], .25,
                ("Prt", 1, MOD, "Prt"), ("Del", 1, MOD, "Del"))),
    ("R1", _row(("Grave", 1, ALPHA, ("~", "`")),
                *[(k, 1, ALPHA, (s, k)) for k, s in zip("1234567890", "!@#$%^&*()")],
                ("Minus", 1, ALPHA, ("_", "-")), ("Equal", 1, ALPHA, ("+", "=")),
                ("Backspace", 2, MOD, "Backspace"), ("Home", 1, MOD, "Home"))),
    ("R2", _row(("Tab", 1.5, MOD, "Tab"), *[(k, 1, ALPHA, k) for k in "QWERTYUIOP"],
                ("LBracket", 1, ALPHA, ("{", "[")), ("RBracket", 1, ALPHA, ("}", "]")),
                ("Backslash", 1.5, MOD, ("|", "\\")), ("PgUp", 1, MOD, "PgUp"))),
    ("R3", _row(("CapsLock", 1.75, MOD, "Caps Lock"), *[(k, 1, ALPHA, k) for k in "ASDFGHJKL"],
                ("Semicolon", 1, ALPHA, (":", ";")), ("Quote", 1, ALPHA, ('"', "'")),
                ("Enter", 2.25, ACCENT, "Enter"), ("PgDn", 1, MOD, "PgDn"))),
    ("R4", _row(("LShift", 2.25, MOD, "Shift"), *[(k, 1, ALPHA, k) for k in "ZXCVBNM"],
                ("Comma", 1, ALPHA, ("<", ",")), ("Period", 1, ALPHA, (">", ".")),
                ("Slash", 1, ALPHA, ("?", "/")), ("RShift", 1.75, MOD, "Shift"),
                ("Up", 1, MOD, "@up"), 1.0)),          # last 1u = status indicator island
    ("R5", _row(("LCtrl", 1.25, MOD, "Ctrl"), ("LWin", 1.25, MOD, "Win"), ("LAlt", 1.25, MOD, "Alt"),
                ("Space", 6.25, ALPHA, None),
                ("RAlt", 1, MOD, "Alt"), ("Fn", 1, MOD, "Fn"), ("RCtrl", 1, MOD, "Ctrl"),
                ("Left", 1, MOD, "@left"), ("Down", 1, MOD, "@down"), ("Right", 1, MOD, "@right"))),
]


def row_center_u(i):
    """DECK u of row i (0 = function row)."""
    top = C.GRID_D / 2
    gap = C.F_ROW_GAP_U * C.U if i > 0 else 0.0
    return top - gap - (i + 0.5) * C.U


def build():
    keys = []
    for i, (profile, items) in enumerate(ROWS):
        cursor = 0.0
        for it in items:
            if isinstance(it, float):
                cursor += it
                continue
            kid, w, group, legend = it
            keys.append(dict(
                id=kid, row=i, width_u=w, group=group, legend=legend,
                profile="SP" if kid == "Space" else profile,
                x=(cursor + w / 2) * C.U - C.GRID_W / 2,
                u=row_center_u(i),
                cap_w=w * C.U - C.CAP_GAP, cap_d=C.U - C.CAP_GAP,
                stab=C.stab_offset(w), start_u=cursor))
            cursor += w
        assert abs(cursor - C.GRID_COLS_U) < 1e-9, f"row {i} is {cursor}u wide, expected 16u"
    return keys


def status_cell():
    """Centre of the free 1u cell right of the Up key, above the Right key."""
    return (C.GRID_W / 2 - C.U / 2, row_center_u(4))


KEYS = build()
BY_ID = {k["id"]: k for k in KEYS}
