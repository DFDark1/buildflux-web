# Adding a project

Three projects are public: VANTA K75 HE, AUREL H1 and MARGIN. AUREL went through these steps in December 2026 and is the shortest example: photographs and words, no film and nothing live.

A project can have its file in `src/content/projects` before it is finished. As long as `status` is `'awaiting assets'` there is no page, no mention and no sitemap entry.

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

`creative/scripts/aurel-assets.mjs` does this for AUREL and is a good template. Register the manifest in `src/components/Picture.tsx`:

```ts
const media = { aurel, margin, studio, vanta };
```

## 2. The project file

```ts
export const aurel: Project = {
  // ...
  status: 'published',
  kind: 'Over-ear headphones',
  did: 'One plain sentence: what is special about it.',
  scope: ['Product design', '3D model'], // in one or two words each: what went into it
  shows: ['visualization'], // which services it is an example of, the most important one first
  card: { src: 'aurel/whole' }, // the picture at the end of the project before it, 16:9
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

The blocks are `text`, `full`, `pair`, `compare` (two versions with a line to drag), `film`, `moment` (one of VANTA's animations) and `custom`. They can be used in any order. `full` and `compare` are as wide as the page. If nothing of a picture may be cut off in a low window, give it a `ground`: it then stays whole, on a panel of that colour. A `custom` block is a component that only one page needs, registered in `src/sections/case/custom.tsx`.

`first` puts a block directly below the facts, in place of the wide picture. `live` adds a button to a working demo: `{ href: '/live/aurel/index.html', label: 'Try the demo' }`. Files in `public/live/aurel/` are served as they are.

## 3. What happens by itself

- the page `/work/aurel`, with the same beginning as the others: name, what it is, facts. And the same page under `/portfolio/aurel`, without an address, for marketplaces
- a block in "Work" on the home page, in the project's colours, with its picture. To show something that moves there, add a component to `SHOWN` in `src/sections/home/work/Work.tsx`
- "Next project" at the end of every project page
- the sitemap

The order is `order` in the project file.

## 4. Check it

```bash
npm test        # fails if a picture is missing in any size, or a project claims something it should not
npm run build
```

Add the project to the order in `tests/unit/content.test.ts` ("the public ones are in this order") and to `PROJECTS` in `tests/e2e/run.mjs`.

The share picture can be made from the running site:

```bash
BASE=http://localhost:3000 node creative/scripts/share.mjs aurel
```

Add the project's picture to `PICTURES` in that script first.
