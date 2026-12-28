# VANTA K75 HE, edition Obsidian: specifications

Fictional product, Phase 01 (physical model only). Every dimension lives in
[scripts/config.py](../scripts/config.py); this page explains the choices.

## Dimensions

| | Brief | Built | How it was checked |
|---|---|---|---|
| Width | ~324 mm | 324.00 mm | measured on the mesh |
| Depth | ~138 mm | 138.00 mm | measured on the mesh |
| Maximum height | ~39 mm | 39.08 mm | measured, top of the function row caps |
| Case height, front / rear | not given | 18.4 / 32.9 mm | calculated |
| Typing angle | ~6° | 6.0° | by construction |
| Keys | 82 | 82 | counted |
| Key pitch | 19.05 mm | 19.05 mm | by construction |
| Gap between neighbouring caps | not given | 0.90 mm | calculated for every pair |
| Case corner radius | ~5 mm | 5.0 mm | by construction |
| Perimeter chamfer | subtle | 1.25 mm | by construction |
| Bezels, sides / front and rear | slim | 9.05 / 9.30 mm | calculated |

Each cap is shifted and turned by up to 0.04 mm and 0.14° on purpose, like a real assembled board.

## Layout

75 % ANSI, 82 keys: 15 / 15 / 15 / 14 / 13 / 10 per row.

- Stagger: 0.5u numbers to Q, 0.25u Q to A, 0.5u A to Z.
- Function row in groups Esc, F1–F4, F5–F8, F9–F12, Prt/Del, separated by bars of the case.
- Stabilised keys: Backspace, Enter, left Shift (±11.94 mm) and Space (±50 mm).
- Colours: 55 charcoal keys, 25 black modifiers (including F5–F8), Esc and Enter in orange.
- The status indicator occupies the empty cell to the right of ↑, above →.
- 81 legends. The space bar is blank on purpose.

## Layer stack

Heights along the deck normal; 0 is the top of the switch plate.

| Layer | From – to (mm) |
|---|---|
| Keycaps, at rest | +6.0 upwards |
| Cross mount of the stem | up to +10.2 |
| Switch, upper housing | up to +6.6 |
| Case top | +8.0 |
| Aluminium plate, 1.5 mm | 0 to −1.5 |
| Plate foam, 3.3 mm | between plate and PCB |
| Hall PCB, 1.6 mm | −5.0 to −6.6 |
| Case damping, 1.2 mm | below the PCB |
| Lower case, floor | −8.1 |

The plate floats in twelve silicone gaskets: four front, four rear, two on each side.
A 0.6 mm lip around every key well ends 0.8 mm above the plate. It keeps light from
leaking between key groups and leaves room for gasket travel.

## Magnetic switch (original design, fictional)

| | |
|---|---|
| Travel | 3.8 mm |
| Magnet to Hall sensor | 4.51 mm at rest, 0.71 mm fully pressed |
| Mounting | 14 mm plate cutout, MX-style cross mount |
| Parts | lower housing, clear upper housing with light guide, orange stem, magnet, spring |
| On the PCB | one Hall sensor on the magnet axis and one LED per key; no electrical contacts in the switch |

## Colours and finishes

The brief defines colours as seen under neutral light. A matte black surface also
reflects some white light, so the dark plastics use a darker pigment to land near
the specified colour. The dark parts still come out slightly lighter than specified.
Measured in the final overhead image:

| Part | Specified | Rendered | Finish |
|---|---|---|---|
| Charcoal caps | #303136 | #3A3B3E | matte moulded PBT, fine grain |
| Black modifiers | #202125 | #262628 | same, slightly drier |
| Esc, Enter | #F4511E | #F85B33 | same, faint light transport |
| Legends | #E5E3DE / #17181B | not sampled as a colour, contrast measured | second-shot plastic |
| Upper case | #191A1D | #252526 | bead-blasted anodised aluminium |
| Lower case | #17181B | not measured (not visible from above) | same, slightly rougher |
| Perimeter chamfer | not given | not measured | cut after anodising, fine tool marks along the edge |
| Switch stems | #FF692B | not measured | POM |
| PCB | #101214 | not measured | matte solder mask |
| Status indicator | #FF5B23 | not measured | recessed lit diffuser |
| Backlight | #FFF2D8 | off in the five renders | per-switch LED |

## Deviations from the brief, and why

1. **Light seal around the key wells, added.** Without it, light passed under the bars between the
   key groups and showed up as a coloured dot in the macro shot.
2. **Pigments differ from the hex values**, see above. Using the hex values directly
   made alphas and modifiers almost the same grey (measured 5–28 % apart in the hero;
   now about twice as bright).
3. **Switch travel 3.8 mm** was not specified. It is close to a real magnetic switch (Gateron
   KS-20: 4.1 mm) and leaves 0.7 mm between magnet and sensor when the key is fully pressed.
4. **ID plate** carries exactly the wording of the brief plus a small three-bar mark
   that repeats the status indicator. No certification marks.
5. **Backlight** is built (LED per key, light guide, level control) but switched off in
   the final images. At low levels it shows as specks between the keys instead of an
   even glow and needs its own design pass.

## References

Used for real-world proportions only. No artwork, branding or files were copied, and no
images are stored in the project.

- [MCHOSE Jet 75](https://www.mchose.store/products/mchose-jet-75-hall-effect-magnetic-switch-gaming-keyboard): 322 × 136.9 × 40.7 mm, gasket mount, aluminium plate
- [KeyV2 project, Cherry profile](https://raw.githubusercontent.com/rsheldiii/KeyV2/master/src/key_profiles/cherry.scad): cap sizes, tilts and dish depth
- [Cherry profile guide, keysfusion](https://keysfusion.com/blog/keycap-guides/what-is-cherry-profile/) and [Deskthority: Cherry profile](https://deskthority.net/wiki/Cherry_profile)
- [ai03: switch dimensions](https://wiki.ai03.com/books/case-and-plate-design/page/switch-dimensions-and-physical-specifications/revisions/97), [Cherry MX developer page](https://www.cherrymx.de/en/dev.html), [Deskthority: cross mount](https://deskthority.net/wiki/Cross_mount_clearinghouse)
- [Gateron KS-20 magnetic switch](https://www.gateron.com/products/gateron-ks-20-magnetic-orange-hall-sensor-switch-set)
- [GMMK PRO](https://www.gloriousgaming.com/products/glorious-gmmk-pro-75-barebone-black?currency=USD), [IQUNIX Zonex 75](https://www.iqunix.com/products/iqunix-super-zonex-75): other 75 % boards

Typeface: Poppins Regular and Medium, SIL Open Font License 1.1 (licence text in
`assets/fonts`). The VANTA wordmark is an original drawing.
