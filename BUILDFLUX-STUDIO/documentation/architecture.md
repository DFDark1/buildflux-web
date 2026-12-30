# Architecture

Next.js (App Router), React, TypeScript and CSS Modules. There is no animation library and no UI kit. Besides `next`, `react` and `react-dom` the site uses `three`, for one thing: VANTA's keyboard, which was built with it. It is loaded after the page, and only by devices that can draw it.

```
src/
  app/          routes, metadata, sitemap, error pages, the optional inquiry endpoint
  content/      all texts and project data
  sections/     the parts of the pages: home/, case/ (projects), service/, contact/, lost/
  components/   navigation, buttons, pictures, films, the keyboard in a picture
  graphics/     letterforms, VANTA's keyboard (k75/), the renderer for MARGIN's sculpture (ribbon/)
  animations/   the shared frame loop, springs, resizing
  hooks/        useMotion (does this visitor want motion?), useMedia
  styles/       tokens, base
  utilities/    checking a brief and turning it into an email
creative/       scripts and Blender scenes that made the pictures, the logo files and the reel
tests/          unit and browser tests
public/live/margin/   the finished MARGIN website, with two corrections (see below)
```

**The corrections in the MARGIN copy.** In its closing scene the headline stayed visible when a visitor scrolled back up, and covered the
pictures that return. It now fades out below 47 % of the scene and comes back on the way down. The change was made in the built files,
because the source of MARGIN is not in this repository. Carry it over to the source before copying a new build with `margin-assets.mjs`,
otherwise the overlap is back.

The second one is in the STUDIO 08 ident: the two circles of the 8 crossed each other, because their centres were 0.368 apart and their radii 0.188 each. They now have a radius of 0.180125 and stand at 0.308125 and 0.691875, which leaves the space between two rings between them, and a ring that is almost closed is drawn closed. In the source this is `src/graphics/studio08.ts`. The two script files got new names, because browsers keep them for ever. The showreel draws the 08 itself (`creative/showreel/studio08.ts`), and the film of the program and the picture of its board were made again from the corrected copy.

## Pages

Every page is static HTML that scrolls like any other. Texts, pictures and the complete name are in the document before any script runs, so the site can be read without JavaScript, without WebGL and without motion.

Projects (`/work/…`) and services (`/services/…`) are lists of the same blocks, drawn by `sections/case/Blocks.tsx`. What a page contains is in `content/projects` and `content/services.ts`.

## The portfolio for marketplaces

`/portfolio` shows the home page and all projects a second time, without an email address, without the form and without a link to either. Marketplaces such as Upwork do not allow contact details before there is a contract, so this is the address to give there.

It is not a copy. `content/place.ts` describes two places, the website and the portfolio, and every section that has links gets one of them as `place`. A new project or a changed text is in both at once. The bar finds out from the address where it is. Search engines are asked to leave the portfolio out, because it says the same as the website.

The group `portfolio` of the browser checks follows every link from there and fails if one leads out, or if an address, a form or "Start a project" can be found anywhere, in the page or in its source.

An inline script in the head sets `html[data-motion]` before the first paint. It follows the system setting, and turns motion off if the site's scripts cannot be loaded.

## The keyboard

VANTA K75 HE was finished and approved before it came to this site. Its model, light and choreography are the project's own: `product.js`, `timeline.js`, `shaders.js` and `scene.json` in `src/graphics/k75`, and the model in `public/projects/vanta/live`, are copies from `VANTA-K75/web-test`. They are the same byte for byte, except for one line of `product.js`. It decides when the inside is drawn, and in the original it waits for the first layer to move. The keycaps leave 0.45 s earlier, so there were empty places below them, and then all switches appeared at once. A unit test compares the files and knows about this line. When the project changes, copy the files again and correct it there too.

Around them:

- `place.ts` gives an element on the page the live keyboard. It fetches the program (about 180 KB) and the model (about 330 KB) when the element comes near. Without a graphics card, or when the visitor's browser asks to save data, it does nothing and the pictures stay.
- `stage.ts` puts the keyboard on a canvas. There is one per visit, and it goes to whichever picture shows the most of it, leaving its last frame behind. It draws only when something changes, lowers its resolution when a device is slow, and hands over to the pictures when that does not help.
- `views.ts` holds the camera for every place. The stills are drawn with the same numbers, so nothing jumps when the live keyboard replaces a picture. After changing a number there, run `creative/scripts/vanta-assets.mjs` again.
- `camera.ts` turns such a view into a camera for a window of any shape.
- `keys.ts` knows which key is where on the board and which key of the visitor's keyboard belongs to it. Typing is followed, never intercepted: the page still gets every key press, and text fields are left alone.

**Make your own.** `sections/case/vanta/Configurator.tsx` lets visitors choose the case, the keys and the accents, turn the board and open it. `looks.ts` holds the colours: the three finishes of the product come from `scene.json`, the others were made for this site. The model knows three colourways. A look of its own is written over Chalk or Cobalt, whichever is not on screen, and the keyboard changes to it with its own wave. The files of the project stay as they are, and the next picture on the page gets the original colours back. `turnedView` in `views.ts` moves the camera back as far as the board needs from any side. A version is part of the address (`?k75=navy-sand-lime`), so it can be sent to somebody. To add a colour, add a line to `parts` in `looks.ts`: buttons, words, address and the number of versions follow.

`components/KeyboardFigure.tsx` is one animation in one picture. It plays once when more than half of it is on screen, and its buttons do the rest.

## The first screen

`sections/home/hero` is plain HTML and CSS, without a script of its own. The name is drawn in five proportions, and the stylesheet shows the one that fits the window. The header is as high as the window. The pictures get the height that is left, until they are higher than wide, so no window has an empty band in the middle. Their texts and files come from `content/services.ts`, so a service has the same name in both places. Where its picture does not work in an almost square place, `card` names another one, and `card.wide` one for the low windows in which these places are wide. Which windows these are was measured and stands in `LOW` in `Hero.tsx`: measure again when heights change here.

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
| `vanta-steps.mjs` | the line drawing and the formats for "How it works" |
| `aurel-assets.mjs` | all pictures of AUREL, from its photographs in `aurel/renders` |
| `margin-assets.mjs`, `margin-app.mjs` | MARGIN's captures, and the clip of its application |
| `margin-scenes.mjs` | MARGIN's website and its program for the pictures of the services, and the picture of its board. It needs two renders of MARGIN's own Blender scene, described at its top, and refuses a picture in which the sculpture touches the headline |
| `model.mjs` | the still of MARGIN's 3D model |
| `share.mjs` | the pictures shown when a page is shared |
| `creative/showreel/compose.mjs` | the showreel, and the two silent films of it on the page |
| `brand.mjs` | logo files and favicon |

## Inquiries

`utilities/brief.ts` checks a brief and writes the email. The form never says that something was sent unless a server confirmed it. By default nothing leaves the browser: the brief opens in the visitor's email application, or can be copied. Long briefs go through the clipboard, because some email applications cut long links. A draft survives a reload in the same tab (`sessionStorage`).

## Security

`next.config.ts` sends a Content-Security-Policy that allows the site's own address only. It also allows WebAssembly (`'wasm-unsafe-eval'`), because the decoder of VANTA's model is written in it. Analytics, embedded videos or an external form service have to be added there on purpose.
