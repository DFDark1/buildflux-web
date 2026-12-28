# AUREL H1: known issues

State on 28 December 2026, after Phase 01 was finished.

The points below are sorted by how likely someone is to notice.

## Visible in the photographs

1. **The cushions look almost flawless from hero distance.** Grain and pores are there in the macro shots, but at that
   distance the denoiser softens most of them. A critical eye may find the contact face too perfect.
2. **The metal is very clean.** No dust, fingerprints or wear. That suits an advertisement and is also what gives away computer images.
3. **Travel position: the headband hovers 18 mm above the table.** This is correct, because the headphones rest on the
   thicker cushions, but the shadow under the band is soft enough to raise the question.
4. **Exploded view: small parts look lost.** Coil and magnet are shown at true scale between parts that are four times larger.
5. **Hero, side view and exploded view are not equally sharp everywhere.** At full size the far ear cup, the top of the headband
   and the cushion are 3 to 5 pixels soft. The travel photograph had the same weakness and was corrected; these three were left as they are on request.

## In the model

6. **The electronics are decoration.** Components, traces and labels are plausible, but there is no working circuit.
   The microphones on the board do not line up with the openings in the shell, and nothing connects the USB-C port,
   the keys or the crown to the board.
7. **Wiring is limited to the driver leads.** There is no cable through the headband between the cups and none to the battery.
8. **The bow is not hollow.** The slider runs into a closed shape. This is invisible from outside, but a cut-away view would show it.
9. **Nothing gives way.** When worn, the band is not pushed up by the head and the cushions are not compressed.
10. **Some parts are open shells,** for example the leather cover at its hidden inner seam. They are made for rendering
   and cannot be sent to a 3D printer or a milling machine.

## For the next phase

11. **Far too heavy for a web page:** 4.5 million polygons and 727,000 thread points.
12. **Materials exist only in Blender.** Other programs will import plain grey surfaces until leather, cloth and brushing are baked into textures.
13. **Exporting the headband cloth needs a conversion,** because the threads are curves and not a mesh.
14. **Graphite and Pearl are placeholders.** The switch works; each was rendered once in the hero light
    ([Graphite](../renders/previews/08_Graphite_test.png), [Pearl](../renders/previews/09_Pearl_test.png)). Neither has been designed or lit, and on
    Graphite the AUREL lettering almost disappears.
15. **Movement was tested in fixed positions, not in motion.** The 13 tested poses include the limits of every joint.
    Combinations in between were not all tried.
16. **Rendering animation is untested.** It is unknown whether fine weave and brushed metal stay calm from frame to frame.

## Differences from the brief

- Overall height is 198.8 mm instead of about 195 mm, ear cup depth 53.2 mm instead of about 52 mm. The reasons are in
  [specifications.md](specifications.md).
- Sennheiser Momentum 4 was not researched. For Focal Bathys and Bowers & Wilkins Px8 only general reviews were found.
