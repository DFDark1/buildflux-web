# Adding a project

AUREL H1 already has a file in `src/content/projects`, with the texts from the brief. It is not public. As long as `status` is `'awaiting assets'` there is no page, no mention and no sitemap entry.

VANTA K75 HE went through these steps in December 2026 and is a good example.

## 1. Pictures

A project needs at least two:

- **wide**, for landscape screens: 2600 px wide or more, 3:2 to 2:1. The name stands at the top left and the text at the bottom left, so the product belongs in the middle or on the right.
- **tall**, for phones: 1600 px wide or more, 4:5 to 9:16. The text covers the lowest third.

Optional: **front**, the product alone on a transparent background, in the same frame as the wide picture. The project's name then passes behind it, as on the MARGIN page.

Each picture is needed as AVIF and WebP in several widths, named `<name>-<width>.avif` and `.webp`, in `public/projects/<project>/`. The widths and the size of the original go into a manifest, `src/content/media/<project>.json`:

```json
{
  "hero": { "w": 2600, "h": 1300, "widths": [480, 800, 1200, 1800, 2600], "color": "#121213" }
}
```

`creative/scripts/vanta-assets.mjs` does this for VANTA and is a good template. Register the manifest in `src/components/Picture.tsx`:

```ts
const media = { margin, studio, vanta, aurel };
```

## 2. The project file

```ts
export const aurel: Project = {
  // ...
  status: 'published',
  hero: {
    wide: { src: 'aurel/hero', alt: 'What the picture shows, in one sentence.' },
    tall: { src: 'aurel/hero-tall', alt: '' },
  },
  share: '/share/aurel.jpg',
  story: [
    { type: 'statement', text: 'One strong sentence.', body: ['A paragraph.'] },
    { type: 'full', art: { src: 'aurel/exploded', alt: '...' }, caption: '...' },
    { type: 'pair', left: { src: '...', alt: '...' }, right: { src: '...', alt: '...' } },
    { type: 'film', src: '/video/aurel.mp4', poster: { src: 'aurel/film', alt: '...' }, ratio: 16 / 9 },
  ],
};
```

The blocks are `statement`, `text`, `full`, `pair`, `compare` (two versions with a line to drag), `film` and `custom`. They can be used in any order. A `custom` block is a component that only one project needs, registered in `src/sections/case/custom.tsx`. VANTA's film is one.

`live` adds a link to a working demo: `{ href: '/live/aurel/index.html', label: 'Open the experience' }`. Files in `public/live/aurel/` are served as they are.

`opening` replaces the common first screen of the case study with one of the project's own, registered in the same file.

## 3. What happens by itself

- the page `/work/aurel`
- a scene on the home page, after VANTA's: the project's world opens from a line beside its name. For a scene of its own, as VANTA has one, add a component to `src/sections/home/more/More.tsx`
- "Next project" at the end of every case study
- the sitemap

The order is `order` in the project file. MARGIN stays in the opening of the home page, because its sculpture is the curve of the B.

## 4. Check it

```bash
npm test        # fails if a picture is missing in any size, or a project claims something it should not
npm run build
```

Tests expect AUREL to be unfinished (`tests/unit/content.test.ts`, "projects that are not finished") and a 404 for its page (`tests/e2e/run.mjs`). Change those lines when it goes public, and add its page to `PAGES` there.

The share picture can be made from the running site:

```bash
BASE=http://localhost:3000 node creative/scripts/share.mjs <render folder> aurel
```
