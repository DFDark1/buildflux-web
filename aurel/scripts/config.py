"""AUREL H1 - single source of truth for every dimension and colour.

All lengths are millimetres, all angles degrees. Geometry builders work in
millimetres and convert to Blender metres (x UNIT) only when a mesh is written,
so the .blend opens at real-world scale (1 Blender unit = 1 m).

WORLD frame   x  towards the wearer's left, y  towards the back of the head, z  up.
              The lowest point of the ear cups is z = 0.
CUP frame     w  outward (cushion -> faceplate), y  rear, z  up. Origin: centre of
              the plane where cushion and housing meet.
              left cup  x_world = +w,   right cup  x_world = -w
YOKE frame    same axes as CUP, origin on the tilt axis.
"""
import os

UNIT = 0.001
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

# --- ear cup outline ---------------------------------------------------------
# y = a((1+c)cos t - c cos 3t), z = b((1+c)sin t + c sin 3t): an ellipse with a
# slightly fuller shoulder. Unlike a superellipse its curvature never drops to
# zero, so reflections run around the rim without flat spots.
CUP_A = 42.0                    # half width  -> 84 mm
CUP_B = 52.0                    # half height -> 104 mm
CUP_C = 0.016

# --- stack along w -----------------------------------------------------------
CUSHION_T = 23.0                # cushion thickness (front 21.6 ... rear 24.4)
CUSHION_WEDGE = 1.4
CUSHION_SHIFT = .55              # cushion moved towards the shell: narrow shadow line
HOUSING_W0 = 0.75               # back edge of the aluminium shell
RIM_W = 26.9                    # outer rim of the shell
RIM_RHO = -7.6                  # rim edge, inwards from the outline
FACE_GAP = 0.8                  # floating faceplate: visible perimeter gap
GAP_DEPTH = 4.2
DECK_W = RIM_W - GAP_DEPTH      # recessed deck behind the faceplate
SHELL_T = 1.8
FACE_T = 2.0
FACE_DOME = 1.35                # crown of the faceplate over its edge
FACE_CH = 0.28                  # polished edge chamfer
CUP_W_MAX = RIM_W + FACE_DOME

# --- placement in the world --------------------------------------------------
CUP_X = 56.6                    # mounting plane; outer face at ~85
CUP_Z = 52.0
LEAN = 4.5                      # inward lean of slider and yoke at rest
TOE = 0.0

# --- yoke --------------------------------------------------------------------
YOKE_W = 12.2                   # centre plane of yoke, pivots and swivel (cup w)
PIVOT_Z = 21.0                  # tilt axis above the cup centre (cup z)
YOKE_AY = 40.5                  # inner half span of the arch
YOKE_AZ = 36.8                  # inner rise of the arch above the tilt axis
YOKE_T = 2.9                    # radial thickness at the ends ...
YOKE_T_TOP = 3.2                # ... and at the crown
YOKE_HW = 2.75                  # half band width at the ends ...
YOKE_HW_TOP = 3.7               # ... and at the crown
EYE_R = 3.9
BARREL_R = 4.3
BARREL_TOP = 43.4               # swivel seam above the tilt axis
COLLAR_H = 5.0                  # fixed swivel collar above the seam
SWIVEL_GAP = 0.25

# --- slider ------------------------------------------------------------------
SLIDER_R = 120.0                # the slider travels on this arc
SLIDER_HY, SLIDER_HX = 4.1, 2.35
EXTEND_REST = 4.5               # exposed slider length in the display pose
EXTEND_MAX = 25.0
SLIDER_STOP = .35               # gap between collar and bow when fully retracted

# --- headband ----------------------------------------------------------------
BOW_STRAIGHT = 6.0              # end of the bow that already runs on the slider arc
BOW_BLEND = 30.0                # length over which the shoulder eases into it
TOP_Z = 197.0                   # crown of the headband
BOW_HW_TOP = 17.0               # half width at the crown  -> 34 mm
BOW_HW_END = 6.3
BOW_T_TOP = 2.7
BOW_T_END = 7.2
BOW_CROWN = 0.75                # height of the transverse crown
TEXT_S = 78.0                   # textile attachment, arc length from the crown
TEXT_GAP = 6.2                  # crescent between bow and textile at the crown
TEXT_T = 5.2
TEXT_HW = 12.0                  # with the cord 26.6 mm: the widest band that stays hidden behind the bow in profile
CORD_OUT = .50                  # the leather cord stands out from the padding, so it alone draws the outline
TEXT_HW_END = 6.3
HEAD_HALF = 70.0                # half head width used for the listening pose

# --- ear opening -------------------------------------------------------------
OPEN_RHO = -20.4                # -> 43 x 63 mm

# --- drive unit --------------------------------------------------------------
DRIVER_D = 40.0

# --- controls (right cup, angle on the outline: 0 = rear, 90 = top) ----------
CROWN_Z = 3.6                   # centre height above the cup centre
CROWN_R = 5.6
CROWN_POCKET_R = 6.25
CROWN_PROUD = 3.6

# --- colours from the brief (sRGB hex) ---------------------------------------
COLORS = {
    'metal_main': 'C9BDA9', 'metal_face': 'D5C9B7', 'metal_edge': 'E5DAC7',
    'leather': 'DDD4C5', 'textile': 'B8AC99', 'acoustic': '756C60',
    'shadow': '39342F', 'engrave': '75634D', 'accent': '927248', 'studio': 'F2EFE9',
}
