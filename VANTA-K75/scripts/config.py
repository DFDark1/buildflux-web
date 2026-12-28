"""VANTA K75 HE - single source of truth for every dimension.

All lengths are millimetres, all angles degrees. Geometry builders work in
millimetres and convert to Blender metres (x UNIT) only when a mesh is created,
so the .blend opens at real-world scale.

Two coordinate frames are used:
  WORLD  x right, y away from the user, z up. The desk is z = 0.
  DECK   x right, u away from the user, w normal to the switch plate.
         w = 0 is the top face of the plate. The deck is pitched by TYPING_ANGLE.
"""
from math import sin, cos, tan, radians

UNIT = 0.001                    # 1 mm in Blender metres

# --- product envelope (brief section 2) --------------------------------------
CASE_W = 324.0
CASE_D = 138.0                  # plan depth: outer walls are vertical in WORLD
TARGET_H = 39.0
TYPING_ANGLE = 6.0
CASE_CORNER_R = 5.0

SIN = sin(radians(TYPING_ANGLE))
COS = cos(radians(TYPING_ANGLE))
TAN = tan(radians(TYPING_ANGLE))

# --- key grid ----------------------------------------------------------------
U = 19.05
GRID_COLS_U = 16.0
F_ROW_GAP_U = 0.25              # gap below the function row and between F groups
GRID_ROWS_U = 6.0 + F_ROW_GAP_U
GRID_W = GRID_COLS_U * U        # 304.8
GRID_D = GRID_ROWS_U * U        # 119.0625

# --- vertical stack, DECK w --------------------------------------------------
PLATE_T = 1.5
PLATE_TO_PCB = 5.0              # plate top to PCB top, MX standard
PCB_T = 1.6
PCB_TOP = -PLATE_TO_PCB
PCB_BOT = PCB_TOP - PCB_T       # -6.6
FOAM_TOP_T = 3.3                # plate foam fills plate underside to PCB
FOAM_BOT_T = 1.2
FOAM_BOT_TOP = PCB_BOT - 0.2
SWITCH_TOP = 6.6                # upper switch housing above plate
STEM_TOP = 10.2                 # cross mount above plate (3.6 exposed)
CAP_SEAT = 6.0                  # keycap skirt above plate at rest
CAP_STEM_INSET = 0.6            # keycap post recessed above the skirt
TRAVEL = 3.8

DECK_Z0 = 17.7                  # height of plate-top centre above the desk

# --- enclosure ---------------------------------------------------------------
TOP_W = 8.0                     # upper housing top face
DECK_Y0 = TOP_W * SIN           # centres the key well in the top face
SEAM_UP = -0.60                 # underside of upper housing
SEAM_LO = -0.90                 # rim of lower housing (0.3 mm shadow gap)
TOP_CHAMFER = 1.25
WELL_CLEAR = 0.55               # key well beyond the key grid
WELL_R = 1.8
WELL_CHAMFER = 0.45
LEDGE_UP = 2.2                  # gasket seat in upper housing
LEDGE_LO = -3.7                 # gasket seat in lower housing
SKIRT_T = 0.6                   # light seal lip around every key well
SKIRT_GAP = 0.8                 # lip to plate, leaves room for gasket travel
CAV_X = 157.6                   # gasket cavity half width
CAV_U = (-65.2, 64.2)
TUB_X = 155.2                   # PCB tub half width
TUB_U = (-62.0, 60.7)            # rear wall clears the screw tunnels
FLOOR_W = -8.1
BOTTOM_Z = 1.6                  # underside above desk = foot protrusion
BOTTOM_CHAMFER = 2.0
LOWER_STEP = 0.4                # lower housing sits just inside the upper one

# --- fasteners, feet, plate --------------------------------------------------
# world (x, y); axes are vertical, drilled square to the underside
SCREWS = [(sx * 155.3, y) for sx in (-1, 1) for y in (-61.9, 62.5)] + \
         [(sx * 75.0, y) for sx in (-1, 1) for y in (-62.0, 63.5)]
SCREW_HEAD_D = 4.3
SCREW_BORE_D = 4.8
BOSS_R = 2.15
SCREW_BORE_DEPTH = 1.7
FEET = [(-116.0, -53.5), (116.0, -53.5), (-116.0, 53.0), (116.0, 53.0)]
FOOT_SIZE = (56.0, 9.0)
FOOT_RECESS = 0.7
ID_PLATE = (92.0, 46.0)
ID_PLATE_RECESS = 0.7
ID_PLATE_T = 0.6

# --- USB-C -------------------------------------------------------------------
USB_X = -130.97                 # on the axis of the Esc / F1 bar, clear of the mouse
USB_SHELL = (8.94, 3.26)        # receptacle shell width, height
USB_LEN = 7.35
USB_W = PCB_BOT - USB_SHELL[1] / 2 - 0.02   # mounted on the PCB underside
USB_MOUTH_U = 65.5
USB_FLOOR_U = 65.3              # floor of the machined recess
USB_BAY = (6.8, 56.5, 64.0, -10.8)   # half width, u from, u to, floor w
USB_RECESS = (12.9, 7.0)        # clears a standard cable overmould

# --- gasket tabs -------------------------------------------------------------
PLATE_X = 154.0
PLATE_U = (-61.0, 60.0)
PCB_X = 153.2
PCB_U = (-60.4, 59.6)
TAB_LEN = 18.0
TABS = ([(x, s) for s in (-1, 1) for x in (-112.0, -37.5, 37.5, 112.0)],
        [(u, s) for s in (-1, 1) for u in (-24.0, 24.0)])

# --- stabilisers -------------------------------------------------------------
def stab_offset(width_u):
    """Cherry stabiliser half spacing for a key width, or None."""
    if width_u >= 6.0:
        return 50.0
    if width_u >= 2.0:
        return 11.938
    return None

# --- keycap sculpt -----------------------------------------------------------
# Measured reference: Cherry/GMK profile as published in the KeyV2 project.
CAP_GAP = 0.90                  # gap between neighbouring skirts
CAP_TOP_W = 12.2                # 1u top face width
CAP_TOP_D = 14.2
CAP_TOP_SHIFT = 1.15            # top face sits towards the back
CAP_BASE_R = 1.15
CAP_TOP_R = 2.1
CAP_DISH = 0.85
CAP_EDGE = 0.48                 # tangent length of the softened top edge
CAP_WALL = 1.45
CAP_ROOF = 1.55
# height at the centre of the rim plane, and how far the front edge is raised
SCULPT = {
    "R0": dict(h=9.45, tilt=-2.0),   # function row
    "R1": dict(h=9.50, tilt=0.0),    # numbers
    "R2": dict(h=7.55, tilt=2.5),
    "R3": dict(h=6.65, tilt=5.0),    # home
    "R4": dict(h=7.10, tilt=11.5),
    "R5": dict(h=7.00, tilt=10.5),   # bottom row
    "SP": dict(h=7.55, tilt=5.0),    # convex spacebar
}

# --- status indicator --------------------------------------------------------
STATUS_SEG = (3.3, 1.25)
STATUS_DIV = 0.6
STATUS_RECESS = 0.28

# --- exploded view ------------------------------------------------------------
# layer: travel along the deck normal in mm
LAYERS = [('KEYCAPS', 150), ('SWITCHES', 108), ('STABILIZERS', 86), ('UPPER_HOUSING', 58), ('GASKETS', 27), ('PLATE', 20),
          ('FOAM_PLATE', 0), ('PCB', -20), ('FOAM_CASE', -40), ('LOWER_HOUSING', -72), ('FASTENERS', -104)]

# --- colours (brief section 8), sRGB hex -------------------------------------
COLORS = dict(
    upper="#191A1D", lower="#17181B", alpha="#303136", mod="#202125",
    legend="#E5E3DE", accent="#F4511E", accent_legend="#17181B",
    stem="#FF692B", pcb="#101214", status="#FF5B23", backlight="#FFF2D8",
)


# --- frame conversions -------------------------------------------------------
def deck_to_world(x, u, w):
    return (x, DECK_Y0 + u * COS - w * SIN, DECK_Z0 + u * SIN + w * COS)


def plane_z(y, w):
    """World z of the deck-parallel plane w at world depth y."""
    return DECK_Z0 + (y - DECK_Y0) * TAN + w / COS
