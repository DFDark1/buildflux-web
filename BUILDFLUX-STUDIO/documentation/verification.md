# Verification

What was tested, what was measured, and what nobody has checked yet. Everything refers to the production build (`npm run build && npm start`), December 2026.

## Results

| | |
| --- | --- |
| Type check, lint | clean |
| Unit tests (`npm test`) | 139 of 139 pass |
| Browser checks (`npm run test:e2e`) | 454 of 454 pass |
| axe-core, WCAG 2.2 A and AA plus best practices | no violations on the home page (seven positions, and without motion), all project and service pages, the configurator, the portfolio, the contact page and the 404 page |
| Console errors, failed requests | none |
| Requests to other hosts | none |
| The published site | on 29 December 2026 all 450 browser checks of the version before this one were repeated against www.buildflux.dev and passed there too. Repeat them after publishing |

What the browser checks cover:

| Group | Checks | |
| --- | --- | --- |
| routes | 24 | pages, 404, redirects, titles, share pictures, sitemap, robots, links between them |
| links | 2 | every link on every page leads somewhere |
| clear | 12 | the first screen says who, names all four services and shows the way to an order, at eight window sizes. Plain section names in order, nothing pinned, how far down the services are |
| hero | 2 | nothing on the first screen moves while the page wakes up |
| home | 14 | VANTA apart and together, also after scrolling away and back, one live keyboard, MARGIN's film, the reel and that it really runs when it is made large, services with what one gets, what we did for each project, the questions, steps, the marked section in the bar |
| services | 13 | the page of each service, its first picture, the way to a brief with the right box ticked, and back from the projects. The showreel, the comparison and the demo work there as they do elsewhere |
| portfolio | 7 | every link from `/portfolio` stays inside, and no page there names an address, has a form or offers one, on the page or in its source. It stays out of search engines |
| configurator | 10 | "Make your own": links that open the right version, drag and click, views, taking it apart, the saved picture, only with the keyboard, nonsense in the address, on a phone |
| history | 7 | into a project, Back and Forward with scroll position, reload, the way back to the work, a service link into the form |
| margin | 6 | model, its pin in windows of any size, comparison by keyboard and pointer, the demo inside the page |
| vanta | 14 | the animations and their buttons, typing, mouse, touch, pictures without motion, graphics card or JavaScript |
| inquiry | 14 | see below |
| keyboard | 2 | skip link, reading order, visible focus that is never under the bar |
| phone | 7 | menu, films cut for the phone, also when the showreel is made large, touch targets of 44 px, turning the phone |
| again | 10 | every link to a place on the page works the second and third time too: the pictures of the first screen, the bar |
| whole | 64 | every part of the home page and of all projects fits the window, at eight computer sizes |
| sharp | 40 | every picture on every page is loaded large enough for its place, on ordinary and on fine screens |
| bar | 24 | the bar has a ground and can be read at every scroll position of every page, and goes with the section behind it on the home page |
| reach | 22 | every link and button can be hit in its middle and near its edges, on every page |
| sizes | 91 | nine screen sizes on ten pages: no sideways overflow, nothing cut off |
| collisions | 19 | nothing on the first screen lies on anything else or is cut off, at nineteen window sizes |
| calm | 4 | less motion: nothing live, nothing moving, everything readable. The showreel still runs for those who ask for it |
| plain | 4 | no JavaScript, no WebGL, no graphics card |
| loading | 21 | nothing jumps when the pictures arrive, slow scripts, scripts that never arrive |
| axe | 21 | accessibility rules |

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
| Home, desktop | 0.30 s | 0.0026 | 40 ms | 0 ms | 481 KB |
| Home, phone | 1.07 s | 0.0007 | 64 ms | 232 ms | 516 KB |
| VANTA, desktop | 0.25 s | 0.0017 | 24 ms | 0 ms | 431 KB |
| VANTA, phone | 0.72 s | 0.0016 | 32 ms | 171 ms | 425 KB |
| AUREL, desktop | 0.22 s | 0 | 16 ms | 0 ms | 342 KB |
| AUREL, phone | 0.77 s | 0.0016 | 32 ms | 98 ms | 343 KB |
| MARGIN, desktop | 0.25 s | 0.0017 | 24 ms | 0 ms | 418 KB |
| MARGIN, phone | 0.96 s | 0.0016 | 32 ms | 186 ms | 356 KB |
| Product animation, desktop | 0.26 s | 0.001 | 16 ms | 0 ms | 449 KB |
| Product animation, phone | 0.76 s | 0.0002 | 24 ms | 138 ms | 486 KB |
| Contact, desktop | 0.20 s | 0 | 24 ms | 0 ms | 280 KB |
| Contact, phone | 0.70 s | 0.0005 | 40 ms | 163 ms | 275 KB |

Devices with a graphics card load about 520 KB more for the live keyboard, after the page is there.

**Animation.** Script, style and layout together take 0.1 to 2.7 ms per frame, scrolling through any part of the site or while the keyboard moves (`tests/perf/frames.mjs`). A frame at 60 per second has 16.7 ms. The graphics card's share could not be measured here, so **no frame rate is claimed**. VANTA's own documentation measured 5 ms for its view on a Radeon RX 5500 XT. If a device cannot keep up, the keyboard first lowers its resolution and then hands over to pictures.

## Is it clear?

This is the question that ended the first version of the site. Both versions, measured on a 1440 × 900 screen:

| | First version | This one |
| --- | --- | --- |
| Length of the home page | 21 screens | 10 screens |
| Screens on which the page stands still while something happens | 11 | 0 |
| Until the first project is named and described | 2.5 screens | 1.3 screens |
| Until what can be ordered | more than 11 screens | on the first screen, in detail after 4.4 screens |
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
| On project pages at 1440 × 900 pictures were loaded too small and looked soft | the browser is told their real size |
| On phones a page jumped when a picture in upright format arrived | its place has the right shape from the start |
| Over the first screen the bar had no ground, and pictures slid through its words | it always has one, dark or light like the section behind it |
| "Work" was a white strip between two dark sections, and one word that explained little | a taller dark band, "Our work", with an arrow that leads to the first project |
| It was easy to miss what MARGIN is | the line that says it is larger and in MARGIN's lime |
| A short film looped without a way to stop it | it plays once |
| The logo on the brief looked broken until the form was filled in | the preview says what it is, with the complete logo |
| On many screens a black gap stood between the name and the headline, and the pictures below were small | the pictures and the name take that height |
| Beside each project most of a column was empty | it says what we did |
| The showreel began as a black box, almost a whole screen of it on a phone, and AUREL was missing | it begins with AUREL's volume wheel |
| The services were a list of terms | each says what one gets and what we need, and has a page of its own |
| Nobody said what happens after a brief, what it costs or why the brands are invented | "What happens next" and "Good to know" |
| Project pages ended without a way on for somebody who wants the same | they name the services they are an example of |
| From an address with a query, links to a place on the same page changed the address and stayed where they were | `Go.tsx` goes there itself |
| If the window changed at the moment MARGIN's model left the screen, its pin stayed behind | the pin is moved along once more |
| "Watch it large" showed a still picture. The film was asked to play before it had its file, and on a service page the player hung below the window, with its buttons out of reach. The checks had only asked whether a player opens | the film goes on where the small one was and fills the window. On phones it is the upright cut. The checks ask whether it runs |
| Straight from above, the letters on the Tab key sank into the key | letters are drawn a tenth of a millimetre higher |

## Not checked

- **Real devices.** No phone, tablet or computer with a graphics card was available. Touch, frame rate and battery use need a look on real hardware, especially an older Android phone.
- **Other browsers.** Only Chromium was available. By their documentation, current Safari and Firefox have everything the site needs. Nobody has looked at it there yet.
- **Screen readers.** Structure, names and focus were checked by tools and by reading the code, not by listening.
- **Email applications.** The link that opens an email was checked, not what Outlook, Apple Mail or Gmail do with it.
- **Lighthouse.** The scores of the first version (96 to 100) were not measured again.

## Known limits

- AUREL H1 has photographs only. In the showreel the camera moves over them. There is no film of it and no version for the browser.
- The colours in "Make your own" beyond the three finishes were chosen by eye for this site. They are not part of the approved product.
- All three projects are the studio's own concepts, and the site says so. There is no work for clients to show yet.
- `/api/inquiry` has no rate limit of its own. Add one at the host before switching to server delivery.
- There is no legal notice and no privacy page. See [Privacy and legal](privacy-and-legal.md).
- MARGIN's demonstration is a separate finished site of about 15 MB in this repository. Visitors load only what they open.
