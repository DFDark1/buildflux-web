# BuildFlux

The website of BuildFlux: one person who makes interactive websites, 3D and motion.

It is a new project. It shares nothing with the older site in the parent folder and does not depend on it.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, with live reload
```

The production version, which is what the measurements in this repository refer to:

```bash
npm run build
npm start          # http://localhost:3000
```

## Edit it

Everything a person would want to change without touching code is in `src/content`:

| File | What it holds |
| --- | --- |
| `site.ts` | name, **inquiry email address**, titles, navigation |
| `projects/` | one file per project: facts, colours and the whole case study |
| `home.ts` | the words of the first screen and the introduction to the work |
| `services.ts` | the four services: their pictures and few words on the first screen, the section further down, and the page each of them has under `/services` |
| `questions.ts` | "Good to know": what people ask before they write, with the answers |
| `place.ts` | the portfolio for marketplaces under `/portfolio`: the same work without any address |
| `process.ts`, `about.ts`, `closing.ts`, `reel.ts` | the other sections of the home page |
| `vanta.ts` | which moments VANTA's animations show, and what their buttons say |
| `inquiry.ts` | the services people can choose, what happens after a brief, and the texts of the contact page |

BuildFlux is one person, so no text says "we", and `npm test` fails if one does. "I" is for the few places where somebody would really say it. The other sentences are about the product or the reader.

Colours, type sizes and spacing are in `src/styles/tokens.css`.

VANTA K75 HE, AUREL H1 and MARGIN are public.
[Adding a project](documentation/adding-a-project.md) explains how the next one gets there.

## Check it

```bash
npm run typecheck
npm run lint
npm test                  # unit tests
npm run build && npm start
npm run test:e2e          # in a second terminal: 496 checks in a real browser
```

The browser checks need [Playwright](https://playwright.dev) with Chromium (`npm i -g playwright && npx playwright install chromium`).
They use fictional names, send nothing, and fail if a page contacts any other host.

## Read more

- [Creative direction](documentation/creative-direction.md): the idea, the rule for motion, the letters
- [Architecture](documentation/architecture.md): how the parts work and where they are
- [Adding a project](documentation/adding-a-project.md)
- [Publishing](documentation/publishing.md): where the site runs, how a change goes live, inquiries by server
- [Privacy and legal](documentation/privacy-and-legal.md): facts for whoever writes the legal texts
- [Verification](documentation/verification.md): what was tested, measured results, known limits
