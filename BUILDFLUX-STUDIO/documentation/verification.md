# Verification

What was tested, what was measured, and what nobody has checked yet. Everything refers to the production build (`npm run build && npm start`), December 2026.

## Results

| | |
| --- | --- |
| Type check, lint | clean |
| Unit tests (`npm test`) | 114 of 114 pass |
| Browser checks (`npm run test:e2e`) | 126 of 126 pass |
| axe-core, WCAG 2.2 A and AA plus best practices | no violations on the home page (four positions, with and without motion), the case study, the contact page and the 404 page |
| Console errors, failed requests | none |
| Requests to other hosts | none |

What the browser checks cover:

| Group | Checks | |
| --- | --- | --- |
| routes | 13 | pages, 404, redirects, titles, share pictures, sitemap, robots, nothing about unfinished projects in public |
| links | 2 | every link on every page leads somewhere |
| title | 9 | opening, letters making room, dragging, button, exact reverse scrolling, comments, coming to rest |
| home | 10 | strip, ident, reel with its player, services, process, taking down 3D, navigation bar |
| history | 6 | into the case study, Back and Forward with scroll position, reload, link from a service into the form |
| case | 6 | model, revision, comparison by keyboard and pointer, the live product inside the page |
| inquiry | 14 | see below |
| keyboard | 3 | skip link, reaching the pinned scene, visible focus |
| phone | 7 | menu, tapping, touch targets, turning the phone |
| sizes | 28 | nine screen sizes on three pages, while resizing: no sideways overflow, nothing cut off |
| collisions | 8 | pins, comments, links, headlines and pictures do not stand on each other, at eight screen sizes |
| calm | 4 | less motion: nothing pinned, nothing moving, everything readable |
| plain | 5 | no JavaScript, no WebGL, no graphics card |
| loading | 4 | slow scripts, scripts that never arrive |
| axe | 7 | accessibility rules |

### Inquiry

Tested with invented people (Robin Example, Sam Sample). No email was sent.

- Empty and wrong entries are explained next to the field, and the first one gets the focus
- The email is addressed to the configured inbox and contains exactly what was written, including line breaks and special characters
- A double click opens one email
- Briefs that are too long for a link are copied, and the page says to paste them
- A reload keeps the draft
- The page says that nothing has been sent yet, and never claims otherwise
- Server delivery was tested against a stand-in on the same machine: delivered once, with token and reply address. When the stand-in answered with an error, the page said so and kept everything

### With a domain

A copy built with `NEXT_PUBLIC_SITE_URL` set had the right canonical links, share addresses, sitemap, robots file and structured data.

## Performance

Measured with `tests/perf/measure.mjs` in Chromium. *Phone* is an emulation of a mid-range phone on a slow mobile network: processor four times slower, 1.6 Mbit/s, 150 ms delay. **It is not a real phone.** The machine has no graphics card, so it gets stills instead of live 3D.

| | Largest paint | Layout shift, whole page scrolled | Interaction | Blocking | First load |
| --- | --- | --- | --- | --- | --- |
| Target | < 2.5 s | < 0.1 | < 200 ms | | < 2 MB |
| Home, desktop | 0.34 s | 0.0008 | 48 ms | 0 ms | 420 KB |
| Home, phone | 1.15 s | 0.0004 | 80 ms | 155 ms | 550 KB |
| Case study, desktop | 0.26 s | 0.0044 | 72 ms | 0 ms | 509 KB |
| Case study, phone | 0.76 s | 0.0023 | 120 ms | 191 ms | 409 KB |
| Contact, desktop | 0.23 s | 0 | 24 ms | 0 ms | 281 KB |
| Contact, phone | 0.73 s | 0 | 64 ms | 205 ms | 277 KB |

With live 3D, the phone version of the home page loads 391 KB in the first seconds, and the largest paint is text that is there with the first paint.

Lighthouse 13.9, which simulates a slow phone instead of slowing things down for real:

| | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Home | 96 to 98 mobile, 100 desktop | 100 | 100 | 100 with a domain |
| Case study | 100 mobile, 100 desktop | 100 | 100 | 100 with a domain |
| Contact | 99 mobile, 100 desktop | 100 | 100 | 100 with a domain |

Without a domain the SEO score is 66 to 69, because the site asks search engines to stay away. In Lighthouse's simulation the largest paint of the home page on a phone is 2.5 to 2.7 s, right at the target. That is the version with the still picture, which devices without a graphics card get.

**Animation.** Script, style and layout together take 0.4 to 1.2 ms per frame in every scene (`tests/perf/frames.mjs`). A frame at 60 per second has 16.7 ms. The graphics card's share could not be measured here, so **no frame rate is claimed**. If a device cannot keep up, the live scene first lowers its resolution and then hands over to stills.

## Reviewed as a demanding customer

The questions are those of the brief. The answers come from looking at the rendered pages at nine sizes, not from the code.

- **Would I remember it tomorrow?** Yes, for one thing: the metal B that drives its own name off the page.
- **Is the typography more than a font choice?** Yes. The name is drawn for this studio, and its letters react to what happens next to them.
- **Is it clear what can be commissioned?** Yes: in the first sentence, and again in four lines further down.
- **Does it look generated or generic?** The closest to ordinary are the lists of capabilities under each service. They are kept small on purpose.
- **Is the portfolio convincing?** What is there is. It is one project, though, and no design can hide that. VANTA and AUREL will change this page more than any further work on it.
- **Can I get in touch without confusion?** Yes. The way through the email application is honest but old-fashioned. Server delivery is ready for when it is wanted.

What this review changed, among other things:

| Found | Changed |
| --- | --- |
| MARGIN's white headline lay on the title until the scripts had loaded | closed from the first paint |
| Labels in the picture strip caused a layout shift of 0.24 | moved by transform, now 0.0008 |
| The whole page was restyled in every frame of the opening | 13 elements instead of 508 |
| Without a graphics card the opening was a slideshow | rendered stills |
| Grooves in the metal broke up into dashes at small sizes | several rays per pixel |
| On phones the reel showed the middle quarter of a wide film | a portrait cut of its own |
| Pins, comments, links and labels met on some phones | scenes measure the room they have, with a check for it |
| Further projects would not have appeared on the home page | a scene for each of them |
| The film's cobalt was greenish | encoded and labelled as HD colour |
| The case study hardly showed the interface | the commenting view and the project board |

## Not checked

- **Real devices.** No phone, tablet or computer with a graphics card was available. Touch, frame rate and battery use need a look on real hardware, especially an older Android phone.
- **Other browsers.** Only Chromium was available. By their documentation, current Safari and Firefox have everything the site needs, and page transitions are simply skipped where they are missing. Nobody has looked at it there yet.
- **Screen readers.** Structure, names and focus were checked by tools and by reading the code, not by listening.
- **Email applications.** The link that opens an email was checked, not what Outlook, Apple Mail or Gmail do with it.
- **Speed of the published site.** All measurements come from a local production build. The browser checks were repeated against www.buildflux.dev on 27 December 2026 and pass there too.

## Known limits

- The portfolio shows one project. VANTA K75 HE and AUREL H1 are prepared but have no pictures or films yet, so they do not appear. No replacement was made for them.
- The reel shows MARGIN and the work inside it, for the same reason.
- `/api/inquiry` has no rate limit of its own. Add one at the host before switching to server delivery.
- There is no legal notice and no privacy page. See [Privacy and legal](privacy-and-legal.md).
- MARGIN's demonstration is a separate finished site of about 15 MB in this repository. Visitors load only what they open.
- Back and Forward switch pages without the opening transition, so that the scroll position is exact.
