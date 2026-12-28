# VANTA K75 HE: Phase 02 results

Motion previews, backlight and browser test. The plan is in [phase02_storyboard.md](phase02_storyboard.md),
the model itself in [build_notes.md](build_notes.md).

**Approved by the founder on 2026-12-26. Keep this version as it is.** It becomes part of the BuildFlux website
when that website is redone.

## The answer in short

**All four scenes can run live in the browser.** The live version looks almost the same as the Blender
render, needs a 0.5 MB download and leaves room on this computer. Rendering long image sequences for
the website is not necessary. What is still missing is the measurement on a real phone.

| Question | Answer |
|---|---|
| Do camera, rhythm and order work? | One continuous move of 36 seconds without a cut. To be judged by a person: `renders/motion` |
| What does the backlight look like? | Light through the legends, a soft glow at the foot of the keys, an ember in the two orange caps |
| Live or rendered beforehand? | Live, all four scenes |

## Measurements

### Speed on this computer (Radeon RX 5500 XT)

Time for one picture under full load. 60 pictures per second need 16.7 ms.

| Scene | 1920 × 1080 | 2880 × 1620 | Phone size, 780 × 1688 |
|---|---|---|---|
| Power on | 2.4 ms | 5.2 ms | 1.5 ms |
| Hero view | 5.2 ms | 10 ms | 3.0 ms |
| Magnetic switch | 4.3 ms | 8.7 ms | 3.5 ms |
| Open board | 5.2 ms | 10 ms | 3.0 ms |
| Colours | 3.5 ms | 7.0 ms | 2.0 ms |

"Phone size" only means the number of pixels. A phone has a much weaker graphics chip, so these values
must not be read as phone results. If a device is too slow, the page lowers its sharpness step by step.

### Size

| | |
|---|---|
| Whole page, transferred | about 530 KB: keyboard 288, program 182, lamp tables 43, typeface and rest 17 |
| Triangles drawn | 68,000 closed, about 104,000 open (master: 3.5 million) |
| Draw calls | 4 closed, 6 open, 8 with the cut sample |

### Picture compared with Blender

109 pictures, three per second of film. Average difference per colour value, on a scale of 255:

| Power on | Magnetic switch | Inside | Colours | Whole film |
|---|---|---|---|---|
| 3.4 | 4.4 | 7.5 | 4.1 | 4.9 |

The weakest moment is the open board at 23.7 seconds with 9.2. Visible there: the clear switch housings
look less glassy, and shadows between the layers are simpler. There is no depth of field in the live version.

### Checks

| Check | Result |
|---|---|
| `check_motion.py --part path` | 9 of 9: starts and joins, smooth camera, distance to all parts, layers never overtake each other |
| `check_motion.py --part collide` | no part passes through another, 51 moments tested; four accepted simplifications, see below |
| `check-timeline.mjs` | browser and Blender choreography equal at 721 moments in 18 channels |
| Approved model | master file unchanged, rebuild from the scripts identical |
| Film against the approved hero image | average difference 0.85 of 255 |

## What was not tested

- **No real phone and no other computer.** That is the most important open point.
- Only one browser, Chromium 156. Safari and Firefox are open.
- The clips in `renders/motion` were recorded from the live version, not rendered in Blender. Blender supplied
  109 comparison pictures.
- Screen readers were not tried. Texts, buttons and keyboard focus are built for them.

## Known imperfections

1. The clear switches are drawn as dark glass. You cannot see through them.
2. Seen directly, the light between the keys is drawn dimmer than physically correct. Otherwise it would show
   up as white specks.
3. When the board opens, snap clips, the USB socket and the stabiliser tabs pass their openings straight up.
   In reality clips bend and the plate comes off over the tabs.
4. The underside is not part of the light model, because no scene shows it.
5. Chalk and Cobalt are proposals and have not been worked out like Obsidian.

## Open the test page

```powershell
npm --prefix web-test run dev
```

Then open `http://localhost:5173`. Things to try: scroll, type, press K in the second scene, choose an
edition, *Compare with render*, *Speed test*.

**On a phone** in the same Wi-Fi: build once, then start the page for the network. Windows asks whether
Node.js may use private networks; that has to be allowed. The address for the phone is shown as *Network*.

```powershell
npm --prefix web-test run build
```

```powershell
npm --prefix web-test run preview -- --host
```

On the phone, tap *Speed test* and then *Copy results*.

## How it fits together

| File | Purpose |
|---|---|
| `scripts/motion/timeline.py` | the choreography, single source for Blender and browser |
| `scripts/motion/build_motion.py` | builds `blender/scenes/VANTA_K75_HE_motion.blend` with ordinary keyframes |
| `scripts/motion/render_film.py` | renders the film or parts of it in Blender |
| `scripts/web/export_web.py` | light model, lamps and values for the browser; then `npm run pack` in `web-test` |
| `web-test/src/shaders.js` | the studio in the browser: same lamps, same size, position and brightness as in Blender |
| `web-test/src/main.js` | page, scrolling, typing along, comparison |

## Before it goes into the BuildFlux website

1. Test on two or three real phones. The result decides how sharp the page may start.
2. Decide on the names and colours of the editions.
3. Rework the clear switches if there is time, because the open board shows them prominently.
