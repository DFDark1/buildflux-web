# Architecture

Next.js (App Router), React, TypeScript and CSS Modules. There is no animation library, 3D library or UI kit: at runtime the site depends on `next`, `react` and `react-dom` only.

```
src/
  app/          routes, metadata, sitemap, error pages, the optional inquiry endpoint
  content/      all texts and project data
  sections/     the parts of the pages: home/, case/, contact/, lost/
  components/   navigation, links, pictures, wordmark
  graphics/     letterforms and the renderer for the sculpture
  animations/   the shared frame loop, springs, pinned scenes, resizing
  hooks/        useMotion (does this visitor want motion?), useMedia
  styles/       tokens, base, page transitions
  utilities/    checking a brief and turning it into an email
creative/       scripts and Blender scenes that made the pictures, the logo files and the reel
tests/          unit and browser tests
public/live/margin/   the finished MARGIN website, unchanged
```

## Pages

Every page is static HTML. Texts, pictures and the complete name are in the document before any script runs, so the site can be read without JavaScript, without WebGL and without motion. The inline script that draws the name waits for the stylesheet, so the first paint is already the right one.

## The opening

1. `metrics.ts` computes the layout for the window. `prelude.ts` runs as an inline script directly after the markup, so the first painted frame is already right for the screen. There is no jump later.
2. Right after the first paint the page finds out whether the device has a graphics card (`graphics/ribbon/support.ts`).
3. If it does, `TitleLive` loads the renderer, waits until the shaders are compiled beside the page, and `stage.ts` takes over: scroll, pointer, dragging, springs, pinned comments.
4. If it does not, the stage shows the finished title with a rendered still, and the two scenes stand one below the other. The same happens when a device turns out to be too slow even at the lowest resolution, and when the scripts cannot be loaded.
5. The live scene stops drawing when nothing moves, when it is off screen and in background tabs. It lowers its resolution before it drops frames.

"How a project moves" and MARGIN's model work the same way, with stills from `creative/scripts/steps.mjs`.

## Motion

- `onTick`: one animation frame loop for the whole site
- `onTrack`: a pinned scene as a function of scroll position. All scenes use it, so scrolling back gives exactly the same pictures
- `onResize`: ignores pages that are being taken down
- What moves with the scroll moves by `transform` and `clip-path` only, never by layout
- `html[data-motion]` is set before the first paint and follows the system setting. Without motion nothing is pinned, and nothing plays by itself

## Navigation bar

The bar is painted twice, in ink and in bone, and each copy is cut to the part of the bar that has its kind of ground underneath. Sections say what they are with `data-scheme="light"` or `"dark"`. Pinned scenes that leave room for the bar carry `data-clear`. Elsewhere it moves away while scrolling down.

## Pictures

`<Picture src="project/name">` reads sizes and colours from `src/content/media/*.json`, which the scripts in `creative/scripts` write. AVIF first, WebP as the fallback. Pictures inside something that is still closed are fetched by `utilities/fetchNear.ts`, because browsers do not count them as near. MARGIN's artwork is not duplicated. It comes from the published MARGIN site in `public/live/margin`.

## Inquiries

`utilities/brief.ts` checks a brief and writes the email. The form never says that something was sent unless a server confirmed it. By default nothing leaves the browser: the brief opens in the visitor's email application, or can be copied. Long briefs go through the clipboard, because some email applications cut long links. A draft survives a reload in the same tab (`sessionStorage`).

## Security

`next.config.ts` sends a Content-Security-Policy that allows the site's own address only. Analytics, embedded videos or an external form service have to be added there on purpose.
