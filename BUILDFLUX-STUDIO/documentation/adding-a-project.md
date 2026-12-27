# Adding a project

VANTA K75 HE and AUREL H1 already have files in `src/content/projects`, with the texts from the brief. They are not public. As long as `status` is `'awaiting assets'` there is no page, no mention and no sitemap entry.

These steps were tested with stand-in pictures in a separate copy of the site.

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

`creative/scripts/studio-assets.mjs` does the same for the studio's pictures and is a good template. Register the manifest in `src/components/Picture.tsx`:

```ts
const media = { margin, studio, vanta };
```

## 2. The project file

```ts
export const vanta: Project = {
  // ...
  status: 'published',
  hero: {
    wide: { src: 'vanta/hero', alt: 'What the picture shows, in one sentence.' },
    tall: { src: 'vanta/hero-tall', alt: '' },
  },
  share: '/share/vanta.jpg',
  story: [
    { type: 'statement', text: 'One strong sentence.', body: ['A paragraph.'] },
    { type: 'full', art: { src: 'vanta/exploded', alt: '...' }, caption: '...' },
    { type: 'pair', left: { src: '...', alt: '...' }, right: { src: '...', alt: '...' } },
    { type: 'film', src: '/video/vanta.mp4', poster: { src: 'vanta/film', alt: '...' }, ratio: 16 / 9 },
  ],
};
```

The blocks are `statement`, `text`, `full`, `pair`, `compare` (two versions with a line to drag), `film` and `custom`. They can be used in any order. A `custom` block is a component that only one project needs, registered in `src/sections/case/custom.tsx`. That is the place for an interactive keyboard, for example.

`live` adds a link to a working demo: `{ href: '/live/vanta/index.html', label: 'Open the experience' }`. Files in `public/live/vanta/` are served as they are.

## 3. What happens by itself

- the page `/work/vanta`
- a scene on the home page, after MARGIN's: the project's world opens from a line beside its name
- "Next project" at the end of every case study
- the sitemap

The order is `order` in the project file. MARGIN stays in the opening of the home page, because its sculpture is the curve of the B.

## 4. Check it

```bash
npm test        # fails if a picture is missing in any size, or a project claims something it should not
npm run build
```

One test expects VANTA and AUREL to be unfinished (`tests/unit/content.test.ts`, "VANTA and AUREL are known but not public"), and the browser checks expect a 404 for them. Remove those lines when the projects go public.

The share picture can be made from the running site:

```bash
BASE=http://localhost:3000 node creative/scripts/share.mjs <render folder> vanta
```
