# AUREL H1, edition Champagne: specifications

Fictional product, Phase 01 (physical model and photography). Every dimension lives in
[scripts/config.py](../scripts/config.py); this page explains the choices.

## The design in five decisions

1. **Two crescents.** The arch of the yoke leaves a thin crescent of air above each cup. The textile band
   leaves the same crescent under the metal bow. One shape, seen from the side and from the front.
2. **A plate that floats.** The faceplate sits inside the shell, separated by a 0.8 mm gap that is 4.2 mm deep.
   It is turned on a lathe like a watch dial, so soft beams of light travel across it.
3. **One line for the hand.** Hinge, volume crown, key and power sit on one vertical line at the back of
   the right cup, where thumb and index finger land.
4. **Bronze only where something turns.** The hinge caps and the swivel washer are the only accent colour.
5. **Nothing glued to the bow.** The band hangs free between two tapered clasps, each held by two visible screws.

## Dimensions

Measured on the finished mesh in the display position (sliders 4.5 mm out) unless noted.

| | Brief | Built | Source |
|---|---|---|---|
| Overall height | ~195 mm | 198.8 mm (195.2 with sliders in) | measured |
| Overall width | ~170 mm | 169.7 mm | measured |
| Ear cup | 104 × 84 mm | 104.2 × 84.2 mm | measured |
| Ear cup depth with cushion | ~52 mm | 53.2 mm | measured |
| Cushion thickness | 21–25 mm | 21.6 mm front, 24.6 mm rear | calculated from the simulated leather |
| Ear opening | ~64 × 42 mm | 62.1 × 42.1 mm at its narrowest | calculated |
| Driver | 40 mm | 40.0 mm | measured |
| Headband width | 30–36 mm | 34.0 mm, tapering to 12.6 mm at the sliders | measured / by construction |
| Woven band | hangs free under the bow | 26.6 mm wide with its leather cord, 5.2 mm thick | measured / by construction |
| Extension per side | ~25 mm | 25 mm | by construction |
| Swivel | ~90° | −12° to 90° | tested for collisions |
| Tilt | plausible | ±22° | tested for collisions |
| Volume crown | 10–13 mm | 11.2 mm, 58 teeth, diamond knurl | by construction |
| Faceplate gap | 0.6–1 mm | 0.80 mm | by construction |
| USB-C opening | correct proportions | 8.34 × 2.56 mm, tongue 6.69 × 0.70 mm | by construction |

Further values: crescent above the cup 1.3 mm beside the hinge to 5.8 mm at the top; faceplate 67.2 × 87.2 mm
with 1.35 mm dome; 68 mm between the cushions at rest, 135 mm when worn (237 mm overall width).

### Deviations from the brief

- **Height, +3.8 mm.** A 104 mm cup, the crescent, a real swivel joint and room for a head above the ear
  do not fit into 195 mm without squashing the bow. Pushed in, the headphones are 195.2 mm high.
- **Depth, +1.2 mm.** The cushion is thicker behind the ear, which brings it closer to the shape of a head.

Weight, sound and battery life were not calculated.

## Construction of an ear cup

From the ear outwards. The last column is the travel of each layer in the exploded view.

| Layer | What it is | Travel |
|---|---|---|
| Cushion | leather cover, leather binding, stitches, foam core, backing plate with six magnets and two pins | −174 mm |
| Mounting ring | clips into the shell; steel seats for the magnets, two locating holes | −130 mm |
| Acoustic mesh | woven cloth with L or R, on its own frame | −105 mm |
| Baffle | 28 tuning vents, perforated metal grille in front of the driver | −80 mm |
| Diaphragm, voice coil, basket, magnet | 40 mm driver, four separate parts, twisted leads with plug | −56 to −9 mm |
| Damping | foam ring | 11 mm |
| Rear chamber | ribbed, with tuned port and cable opening | 34 mm |
| Main board (right) / battery (left) | see known issues for what is decoration | 61 / 76 mm |
| Support frame | six arms, four posts, four screws | 90 mm |
| Shell | machined from one piece, with all controls | 126 mm |
| Faceplate | on four hidden posts | 178 mm |

## Controls and openings

| Right cup | Left cup | Both |
|---|---|---|
| volume crown with engraved + and −, play key, power key, status light (0.8 mm), USB-C at the bottom | noise-cancelling key | three microphone groups of three 0.76 mm holes, 1.9 mm apart and 1.5 mm deep, with mesh inserts |

Keys travel 0.45 mm. Their pockets are 1.3 mm deep.

## Leather, thread and cloth

- The leather is **simulated, not painted**: a sheet with a little too much material near its seams is relaxed over
  a foam shape until the surplus buckles. Wrinkles are up to 0.4 mm high and appear only where
  a real hide would be compressed. Left and right cushion are different.
- **97 stitches per cushion**, 3.05 mm apart with small irregularities, each made of three twisted plies.
- **Headband cloth:** two-ply plain weave, 0.53 mm pitch, on both faces, with loose fibre ends and a leather-bound edge.
- **Acoustic cloth:** single thread, 0.42 mm pitch. L and R are woven in slightly lighter and sit 0.34 mm deeper.

## Colours

The brief defines colours as seen. Metal tints every reflection and threads shade each other, so
the pigments in the materials are adjusted to land near the brief in the photograph.

Measured at one or two spots each in the finished hero photograph; light makes every surface vary.

| Part | Brief | In the hero | |
|---|---|---|---|
| Studio paper | #F2EFE9 | #E9E2D6 | slightly darker on purpose, so the ivory leather stands out |
| Aluminium shell | #C9BDA9 | #C4B199 | close, a little warmer |
| Faceplate | #D5C9B7 | #C8B7A2 beside the light beam | close, brighter inside the beam |
| Leather | #DDD4C5 | #CABBA5 in the shade to #EEDFCB in the light | the brief lies in between |
| Headband cloth | #B8AC99 | #BCAB91 | close, a little warmer |
| Acoustic cloth | #756C60 | #494034 | clearly darker, it lies in the shade of the opening |
| Bronze accent | #927248 | #977244 | match |

## Editions

Champagne is finished. The scene property `aurel_edition` (0 Champagne, 1 Graphite, 2 Pearl) recolours the whole
product through one shared palette. The values for Graphite and Pearl are placeholders. Each was tried once in the hero light
([Graphite](../renders/previews/08_Graphite_test.png), [Pearl](../renders/previews/09_Pearl_test.png)); neither has been designed or lit.
