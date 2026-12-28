# Adding a project

AUREL H1 already has a file in `src/content/projects`, with the texts from the brief. It is not public. As long as `status` is `'awaiting assets'` there is no page, no mention and no sitemap entry.

VANTA K75 HE went through these steps in December 2026 and is a good example.

## 1. Pictures

A project needs at least two:

- **wide**, for landscape screens: 2600 px wide or more, 3:2 to 2:1
- **tall**, for phones: 1200 px wide or more, 4:5 to 9:16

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
  kind: 'Over-ear headphones',
  did: 'One plain sentence: what we did with it.',
  hero: {
    wide: { src: 'aurel/hero', alt: 'What the picture shows, in one sentence.' },
    tall: { src: 'aurel/hero-tall', alt: '' },
  },
  share: '/share/aurel.jpg',
  story: [
    { type: 'text', title: 'A plain heading', body: ['A paragraph.'] },
    { type: 'full', art: { src: 'aurel/exploded', alt: '...' }, caption: '...' },
    { type: 'pair', left: { src: '...', alt: '...' }, right: { src: '...', alt: '...' } },
    { type: 'film', src: '/video/aurel.mp4', poster: { src: 'aurel/film', alt: '...' }, ratio: 16 / 9 },
  ],
};
```

The blocks are `text`, `full`, `pair`, `compare` (two versions with a line to drag), `film`, `moment` (one of VANTA's animations) and `custom`. They can be used in any order. A `custom` block is a component that only one project needs, registered in `src/sections/case/custom.tsx`.

`first` puts a block directly below the facts, in place of the wide picture. `live` adds a button to a working demo: `{ href: '/live/aurel/index.html', label: 'Try the demo' }`. Files in `public/live/aurel/` are served as they are.

## 3. What happens by itself

- the page `/work/aurel`, with the same beginning as the others: name, what it is, facts
- a block in "Work" on the home page, in the project's colours, with its picture. To show something that moves there, add a component to `SHOWN` in `src/sections/home/work/Work.tsx`
- "Next project" at the end of every project page
- the sitemap

The order is `order` in the project file.

## 4. Check it

```bash
npm test        # fails if a picture is missing in any size, or a project claims something it should not
npm run build
```

Tests expect AUREL to be unfinished (`tests/unit/content.test.ts`, "projects that are not finished") and a 404 for its page (`tests/e2e/run.mjs`). Change those lines when it goes public, and add its page to `PAGES` there.

The share picture can be made from the running site:

```bash
BASE=http://localhost:3000 node creative/scripts/share.mjs aurel
```

Add the project's picture to `PICTURES` in that script first.
