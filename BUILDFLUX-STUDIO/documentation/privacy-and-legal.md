# Privacy and legal

This is a description of what the site does, for the person who writes or checks the legal texts. It is not legal advice, and it is not published on the site.

## What the site does with data, as delivered

| | |
| --- | --- |
| Cookies | none |
| Analytics, advertising, tracking | none |
| Requests to other companies | none. Fonts, pictures, films and scripts come from the site itself, and the Content-Security-Policy blocks everything else |
| Contact form | works in the visitor's browser. Nothing is sent to the studio's server. On request it opens an email in the visitor's own application |
| Stored on the visitor's device | the unfinished brief, in `sessionStorage` under `buildflux-brief`, until the tab is closed. In the MARGIN demonstration under `/live/margin/`: comments and approvals people make there, in `localStorage` under `margin-demo`, until they reset the demo or clear their browser |
| Read from the visitor's device | whether it asks for less motion or less data, and the name of its graphics driver, to choose between live 3D and pictures. None of it leaves the browser |
| Make your own | the colours somebody chooses stay in the page. "Copy the link" puts them into an address, and "Save the picture" makes a file, both on the visitor's own device |
| Typing | while VANTA's keyboard is on screen, its keys move with the keys the visitor presses. Nothing about them is kept or sent, and text fields are left out |
| Server logs | whatever the hosting company, Vercel, records by itself, usually IP address, time and page |

The people, comments and companies in the MARGIN demonstration are invented. Nothing that visitors enter there leaves their device.

When somebody sends the email, their message is in the inbox at Google Mail. That is outside the site but usually belongs in a privacy text.

## What changes with server delivery

With `NEXT_PUBLIC_INQUIRY_MODE=server`, name, email address and the brief pass through the hosting company and the service behind `INQUIRY_WEBHOOK_URL`. The route itself stores and logs nothing.

## What is missing and only you can provide

- The legal form and name of the business, address and registration number. In many countries, among them the Czech Republic and Germany, a business website has to show them. The site contains none, because none were given.
- A privacy text that names the responsible person, the hosting company (Vercel) and the email provider (Google).
- Terms, if offers are made or accepted through the site.

There is room for these links in the last line of the footer (`src/sections/home/closing/Closing.tsx`).

## Rights

| Material | Source |
| --- | --- |
| MARGIN: identity, interface, artwork, films | the studio's own project |
| VANTA K75 HE: product, wordmark, model, film, live keyboard | the studio's own project |
| Further renders of the same scenes | made for this site from the scene files of MARGIN and VANTA |
| Mona Sans, as "BF Sans" | SIL Open Font License 1.1, licence in `src/fonts` |
| Special Gothic | SIL Open Font License 1.1, licence in `src/fonts` |
| Next.js, React, three.js | MIT License |

There are no stock photographs, no artificial testimonials and no logos of other companies.
