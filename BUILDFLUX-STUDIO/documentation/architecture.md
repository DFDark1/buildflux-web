# Architecture

Next.js (App Router), React, TypeScript and CSS Modules. There is no animation library and no UI kit. Besides `next`, `react` and `react-dom` the site uses `three`, for one thing: VANTA's keyboard, which was built with it. It is loaded after the page, and only by devices that can draw it.

```
src/
  app/          routes, metadata, sitemap, error pages, the optional inquiry endpoint
  content/      all texts and project data
  sections/     the parts of the pages: home/, case/, contact/, lost/
  components/   navigation, buttons, pictures, films, the keyboard in a picture
  graphics/     letterforms, VANTA's keyboard (k75/), the renderer for MARGIN's sculpture (ribbon/)
  animations/   the shared frame loop, springs, resizing
  hooks/        useMotion (does this visitor want motion?), useMedia
  styles/       tokens, base
  utilities/    checking a brief and turning it into an email
creative/       scripts and Blender scenes that made the pictures, the logo files and the reel
tests/          unit and browser tests
public/live/margin/   the finished MARGIN website, with one correction (see below)
```

**The correction in the MARGIN copy.** In its closing scene the headline stayed visible when a visitor scrolled back up, and covered the
pictures that return. It now fades out below 47 % of the scene and comes back on the way down. The change was made in the built files,
because the source of MARGIN is not in this repository. Carry it over to the source before copying a new build with `margin-assets.mjs`,
otherwise the overlap is back.

## Pages

Every page is static HTML that scrolls like any other. Texts, pictures and the complete name are in the document before any script runs, so the site can be read without JavaScript, without WebGL and without motion.

An inline script in the head sets `html[data-motion]` before the first paint. It follows the system setting, and turns motion off if the site's scripts cannot be loaded.

## The keyboard

VANTA K75 HE was finished and approved before it came to this site. Its model, light and choreography are used unchanged: `product.js`, `timeline.js`, `shaders.js` and `scene.json` in `src/graphics/k75`, and the model in `public/projects/vanta/live`, are byte-for-byte copies from `VANTA-K75/web-test`. A unit test compares them. When the project changes, copy the files again.

Around them:

- `place.ts` gives an element on the page the live keyboard. It fetches the program (about 180 KB) and the model (about 330 KB) when the element comes near. Without a graphics card, or when the visitor's browser asks to save data, it does nothing and the pictures stay.
- `stage.ts` puts the keyboard on a canvas. There is one per visit, and it goes to whichever picture shows the most of it, leaving its last frame behind. It draws only when something changes, lowers its resolution when a device is slow, and hands over to the pictures when that does not help.
- `views.ts` holds the camera for every place. The stills are drawn with the same numbers, so nothing jumps when the live keyboard replaces a picture. After changing a number there, run `creative/scripts/vanta-assets.mjs` again.
- `camera.ts` turns such a view into a camera for a window of any shape.
- `keys.ts` knows which key is where on the board and which key of the visitor's keyboard belongs to it. Typing is followed, never intercepted: the page still gets every key press, and text fields are left alone.

`components/KeyboardFigure.tsx` is one animation in one picture. It plays once when more than half of it is on screen, and its buttons do the rest.

## The first screen

`sections/home/hero` is plain HTML and CSS, without a script of its own. The name is drawn in four proportions, and the stylesheet shows the one that fits the window. The header is as high as the window. The pictures get the height that is left, up to 8:5. Their texts and files come from `content/services.ts`, so a service has the same name and picture in both places.

## Motion

- `onTick`: one animation frame loop for the whole site
- `onResize`: ignores pages that are being taken down
- Films (`components/Film.tsx`) play while they are on screen and can be paused. Without motion they are pictures

## Navigation bar

It stays at the top and always has a ground of its own, so nothing is read through it. On the home page, which begins dark (`data-over`), the ground is dark or light like the section behind it. On all other pages it is paper. On the home page it also marks the section on screen. Its ground is 0.4% transparent on purpose: under a fully opaque bar, Chrome 159 leaves out the wrong end of a WebGL picture.

Sections say with `data-scheme="light"` or `"dark"` what they stand on. Buttons take their hover colours from that.

## Pictures

`<Picture src="project/name">` reads sizes and colours from `src/content/media/*.json`, which the scripts in `creative/scripts` write. AVIF first, WebP as the fallback. MARGIN's artwork is not duplicated. It comes from the published MARGIN site in `public/live/margin`.

| Script | What it makes |
| --- | --- |
| `vanta-assets.mjs` | all pictures of VANTA, from its approved renders, `creative/scenes/vanta.py` (Blender) and the live keyboard |
| `vanta-steps.mjs` | the line drawing and the formats for "How we work" |
| `aurel-assets.mjs` | all pictures of AUREL, from its photographs in `aurel/renders` |
| `margin-assets.mjs`, `margin-app.mjs` | MARGIN's captures, and the clip of its application |
| `model.mjs` | the still of MARGIN's 3D model |
| `share.mjs` | the pictures shown when a page is shared |
| `brand.mjs` | logo files and favicon |

## Inquiries

`utilities/brief.ts` checks a brief and writes the email. The form never says that something was sent unless a server confirmed it. By default nothing leaves the browser: the brief opens in the visitor's email application, or can be copied. Long briefs go through the clipboard, because some email applications cut long links. A draft survives a reload in the same tab (`sessionStorage`).

## Security

`next.config.ts` sends a Content-Security-Policy that allows the site's own address only. It also allows WebAssembly (`'wasm-unsafe-eval'`), because the decoder of VANTA's model is written in it. Analytics, embedded videos or an external form service have to be added there on purpose.
