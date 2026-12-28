# VANTA K75 HE: Phase 02 storyboard

Motion previews, backlight design and browser test. Final-quality rendering and the website itself
are not part of this phase. What came out of it is in [phase02_results.md](phase02_results.md).

## Purpose

The website tells its story through scrolling. So the four scenes are planned as **one continuous
camera move** instead of separate clips: every scene ends exactly where the next one begins. The
visitor never sees a cut, whichever way they scroll.

This phase answers three questions before any expensive work starts:

1. Do camera, rhythm and order of the scenes work?
2. What does the backlight look like?
3. Which scenes can run live in the browser, and which have to be rendered beforehand?

## The four scenes

| | Scene | What happens | What it is for |
|---|---|---|---|
| 1 | **Power on** | Black. The three bars of the indicator light up one by one, then the legends light up in a wave across the board. The studio lights follow, chamfer first. The camera ends on the approved hero image. | first impression |
| 2 | **Magnetic switch** | The camera dives to the K key. The studio dims and a square sample is lifted out of the board, like a drill core. It is cut open: keycap, stem, magnet, spring, circuit board and sensor become visible. The key is pressed, the field reaches the sensor. | explains the technology |
| 3 | **Inside** | The sample sinks back. The board floats up and opens from the outside in: keycaps in a wave and screws first, the core last. The camera moves around it. Then everything closes from the inside out. | shows the construction |
| 4 | **Colours** | A wave of key presses runs across the board. Every key goes down in one colour and comes up in the next: Obsidian, Chalk, Cobalt and back. The last frame is the hero image again. | customisation, and a way back to the start |

## Rules for the motion

- Precise and damped, like machined parts: no bouncing, no overshoot.
- One movement leads at any time. If the parts move, the camera is calm.
- Every scene has a moment of rest in which a headline can be read.
- The left third of the picture stays free for text in scenes 2 and 3. In scenes 1 and 4 the text stands below the board.
- Everything has to work backwards too, because people scroll up.

## Decisions I made

| Decision | Reason |
|---|---|
| One timeline file controls both Blender and the browser | the preview and the live version can never drift apart |
| The approved master stays untouched; motion lives in its own file | the approved images can always be reproduced |
| Key K for the switch scene | K as in K75, close to the middle, charcoal cap that sets off the orange stem |
| Two extra colourways, *Chalk* and *Cobalt*, named after minerals like Obsidian | one light, one coloured, so the material system is tested at both ends |
| Backlight shines through the legends, with a soft glow at the foot of the keys and an ember in the orange caps | a light film alone was tried first; black caps swallow its light, so only specks remained |
| Everything is invisible when the light is off | no change to the approved look |

## What will be checked

- Joins between scenes, speed and smoothness of the camera, distance of the camera to all parts.
- No parts passing through each other while the layers separate and close.
- First and last picture against the approved hero image.
- Browser: frame time, download size, memory, and the picture compared with the Blender render.
- A real phone cannot be tested from here. The test page is prepared so that it can be opened on one.
