# Verification

What was tested, what was measured, and what nobody has checked yet. Everything refers to the production build (`npm run build && npm start`), December 2026.

## Results

| | |
| --- | --- |
| Type check, lint | clean |
| Unit tests (`npm test`) | 112 of 112 pass |
| Browser checks (`npm run test:e2e`) | 216 of 216 pass |
| axe-core, WCAG 2.2 A and AA plus best practices | no violations on the home page (six positions, and without motion), both project pages, the contact page and the 404 page |
| Console errors, failed requests | none |
| Requests to other hosts | none |

What the browser checks cover:

| Group | Checks | |
| --- | --- | --- |
| routes | 13 | pages, 404, redirects, titles, share pictures, sitemap, robots, nothing about unfinished projects in public |
| links | 2 | every link on every page leads somewhere |
| clear | 12 | the first screen says who, names all four services and shows the way to an order, at eight window sizes. Plain section names in order, nothing pinned, how far down the services are |
| hero | 5 | nothing on the first screen moves while the page wakes up, and its pictures are sharp on ordinary and on fine screens |
| home | 12 | VANTA apart and together, also after scrolling away and back, one live keyboard, MARGIN's film, the reel and its player, services, steps, the marked section in the bar |
| history | 7 | into a project, Back and Forward with scroll position, reload, the way back to the work, a service link into the form |
| margin | 6 | model, its pin in windows of any size, comparison by keyboard and pointer, the demo inside the page |
| vanta | 14 | the four animations and their buttons, typing, mouse, touch, pictures without motion, graphics card or JavaScript |
| inquiry | 14 | see below |
| keyboard | 2 | skip link, reading order, visible focus that is never under the bar |
| phone | 6 | menu, films cut for the phone, touch targets of 44 px, turning the phone |
| again | 9 | every link to a place on the page works the second and third time too: the pictures of the first screen, the bar |
| whole | 24 | every part of the home page and of both projects fits the window, at eight computer sizes |
| reach | 10 | every link and button can be hit in its middle and near its edges, on every page |
| sizes | 37 | nine screen sizes on four pages: no sideways overflow, nothing cut off |
| collisions | 19 | nothing on the first screen lies on anything else or is cut off, at nineteen window sizes |
| calm | 3 | less motion: nothing live, nothing moving, everything readable |
| plain | 4 | no JavaScript, no WebGL, no graphics card |
| loading | 3 | slow scripts, scripts that never arrive |
| axe | 14 | accessibility rules |

### Inquiry

Tested with invented people (Robin Example, Sam Sample). No email was sent.

- Empty and wrong entries are explained next to the field, and the first one gets the focus
- The email is addressed to the configured inbox and contains exactly what was written, including line breaks and special characters
- A double click opens one email
- Briefs that are too long for a link are copied, and the page says to paste them
- A reload keeps the draft
- The page says that nothing has been sent yet, and never claims otherwise
- Server delivery was tested in December against a stand-in on the same machine: delivered once, with token and reply address. When the stand-in answered with an error, the page said so and kept everything

## Performance

Measured with `tests/perf/measure.mjs` in Chromium. *Phone* is an emulation of a mid-range phone on a slow mobile network: processor four times slower, 1.6 Mbit/s, 150 ms delay. **It is not a real phone.** The machine has no graphics card, so it gets pictures instead of the live keyboard.

| | Largest paint | Layout shift, whole page scrolled | Interaction | Blocking | First load |
| --- | --- | --- | --- | --- | --- |
| Target | < 2.5 s | < 0.1 | < 200 ms | | < 2 MB |
| Home, desktop | 0.31 s | 0.0026 | 56 ms | 3 ms | 475 KB |
| Home, phone | 0.78 s | 0.0007 | 32 ms | 151 ms | 394 KB |
| VANTA, desktop | 0.25 s | 0.0017 | 24 ms | 0 ms | 411 KB |
| VANTA, phone | 0.68 s | 0.0016 | 32 ms | 189 ms | 362 KB |
| MARGIN, desktop | 0.24 s | 0.0017 | 24 ms | 0 ms | 408 KB |
| MARGIN, phone | 0.98 s | 0.0016 | 48 ms | 227 ms | 346 KB |
| Contact, desktop | 0.22 s | 0 | 24 ms | 0 ms | 267 KB |
| Contact, phone | 0.67 s | 0.0005 | 32 ms | 111 ms | 263 KB |

Devices with a graphics card load about 520 KB more for the live keyboard, after the page is there.

**Animation.** Script, style and layout together take 0.1 to 2.7 ms per frame, scrolling through any part of the site or while the keyboard moves (`tests/perf/frames.mjs`). A frame at 60 per second has 16.7 ms. The graphics card's share could not be measured here, so **no frame rate is claimed**. VANTA's own documentation measured 5 ms for its view on a Radeon RX 5500 XT. If a device cannot keep up, the keyboard first lowers its resolution and then hands over to pictures.

## Is it clear?

This is the question that ended the first version of the site. Both versions, measured on a 1440 × 900 screen:

| | First version | This one |
| --- | --- | --- |
| Length of the home page | 21 screens | 8 screens |
| Screens on which the page stands still while something happens | 11 | 0 |
| Until the first project is named and described | 2.5 screens | 1.3 screens |
| Until what can be ordered | more than 11 screens | on the first screen, in detail after 3.4 |
| Headings that name their section | few | all |

These are counts, not proof. **Nobody outside has been asked yet.** Ten seconds with somebody who does not know the studio will say more than this table.

What this round changed, among other things:

| Found | Changed |
| --- | --- |
| Nobody could tell what was happening | the page scrolls normally, products move inside pictures |
| The large title of a project page lay invisibly on the link above it, so clicks missed | the link is on top, and every link on every page is now checked |
| The first picture of VANTA's page was black until it was in the middle of the screen | it is lit from the start, and "Switch it on" plays the animation |
| Chrome 159 left out a strip of live pictures under the menu bar | the bar is 0.4% transparent |
| The first screen showed one product and the brand, not what the studio does | all four services are on it, with a picture each |
| Links to a place on the page worked once, and never again | `Go.tsx` goes there itself when the address is already the right one |
| On computers much was larger than the window | every part fits, large windows get wider margins |
| After scrolling away from the keyboard and back, a still copy lay on top of it and its button seemed to do nothing | the copy goes when the keyboard returns |
| The pin on MARGIN's model stayed behind when the window changed | it moves along, whether the model is drawn or not |
| A short film looped without a way to stop it | it plays once |
| The logo on the brief looked broken until the form was filled in | the preview says what it is, with the complete logo |

## Not checked

- **Real devices.** No phone, tablet or computer with a graphics card was available. Touch, frame rate and battery use need a look on real hardware, especially an older Android phone.
- **Other browsers.** Only Chromium was available. By their documentation, current Safari and Firefox have everything the site needs. Nobody has looked at it there yet.
- **Screen readers.** Structure, names and focus were checked by tools and by reading the code, not by listening.
- **Email applications.** The link that opens an email was checked, not what Outlook, Apple Mail or Gmail do with it.
- **Lighthouse.** The scores of the first version (96 to 100) were not measured again.

## Known limits

- The portfolio shows two projects. AUREL H1 is prepared but has no pictures or films yet, so it does not appear. No replacement was made for it.
- Both projects are the studio's own concepts, and the site says so. There is no work for clients to show yet.
- `/api/inquiry` has no rate limit of its own. Add one at the host before switching to server delivery.
- There is no legal notice and no privacy page. See [Privacy and legal](privacy-and-legal.md).
- MARGIN's demonstration is a separate finished site of about 15 MB in this repository. Visitors load only what they open.
