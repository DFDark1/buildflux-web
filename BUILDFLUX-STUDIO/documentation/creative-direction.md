# Creative direction

## The idea

The first version of this site opened with a sculpture that pushed the name BuildFlux off the page. It was confusing: 11 of its 21 screens stood still while something happened, and what can be ordered came after 11 screens. It was replaced in December 2026.

**The products move. The page stays put.**

Everything that turns, opens, lights up or changes colour is a product in a picture. The page around it scrolls like any other page, and every part of it says what it is.

## One person

BuildFlux is one person, and the site says so where it matters: beside the headline, as the heading of a section ("One person"), and in the first answer under "Good to know". It never says "we".

It does not say "I" all the time either. For one day it did, 57 times on the home page, and it sounded forced. Now "I", "me" and "my" stand only where somebody would really say them: "I make products move.", "I do all four of these jobs myself", "I do, from the first message to the last file", "Tell me what you're building". Every other sentence is about the product or the reader. A unit test looks for every "we", "our" and "us", and the group `person` of the browser checks allows no more than six "I", "me" and "my" on a page.

What the site does not say: a name, a face, where that person lives, since when they do this, or what kind of business it is. Nobody has given these facts, so nothing stands in for them.

## Rules

- The first screen answers three questions: who is this, what do they do, where do I go.
- Every section has a plain name: Recent work, Showreel, Services, How it works, One person, Good to know. One sentence beside it says what is in it.
- A heading outweighs the pictures below it. "Services" is larger and has a line under it, because the first picture there has large words of its own.
- Corners are a little round: 8 px on buttons and fields, up to 14 px on pictures and films. What touches the edge of the window stays straight. The two sizes are `--round` and `--round-picture`.
- Nothing is pinned, nothing slides over anything else, and nothing appears only when the visitor scrolls to the right place.
- A product moves once, when it is seen, for less than five seconds. After that it rests until somebody presses its button. The button says what will happen: "Take it apart", "Press the key", "Cobalt".
- The main action of a screen is a filled vermilion button. Everything else is quieter.
- Nothing has to be opened to be read.
- No film begins with an empty picture, and no column stays empty beside a product. Where there is room, it says something: what went into a project, what one gets, what one has to send, which project the showreel is showing.
- A picture may lose some of its ground when it fills its place, but never a part of the product.
- Pictures reach from one side of the page to the other. In a low window a photograph loses a little of its ground above and below. Pictures of which nothing may be cut, like a program with words in it, stay whole on a coloured panel that is as wide as the page (`ground` in the content).
- On a computer every part is whole in the window: a project with its words, its picture and its buttons, the showreel, every picture of a case study, the end of the page. Large windows get wider margins, not larger content. The limits are `--page` and `--view` in `src/styles/tokens.css`, and the group `whole` of the browser checks watches them.

## The first screen

The name across the window, "I make products move." with one sentence beside it that says who that is, and below them a picture of each of the four things that can be ordered, with its name and a few words. All of it is in the window at once, on a phone as well.

Until December 2026 the live keyboard stood in front of the name. That showed one product and the brand, and visitors had to scroll to learn what BuildFlux does. The keyboard they can type on is now in "Work" and on VANTA's own page.

MARGIN's blue is the one strong colour among the four pictures. Black and white pictures of it were tried for a day in December 2026, and without the blue the screen looked empty. In the program the sculpture stands in the middle. In the website it stands in the middle below the headline, or beside it where the place is wide, and never behind the letters: at this size the thin tubes would make both hard to read. The page itself shows it larger. For these pictures it is seen from further away, rendered from MARGIN's own scene.

The places are almost square in most windows and wide in low ones, so three of the four have a second picture for low windows. Nothing of a product may be cut off in either.

There are no buttons here. Each picture leads to its service, and "Start a project" is in the bar.

## Letters

The wordmark is drawn in code (`src/graphics/letterforms.ts`), not set in a font: one stroke weight, any width. The curve of the B is a separate piece in every size, down to the 16 px favicon. At the end of every page it is vermilion.

That B on its own is the logo: a line, and the same line set in motion. The line is ink on light ground and bone on dark ground, the curve is always vermilion. It stands in the top left corner of every page, beside the name, and in the browser tab. `node creative/scripts/brand.mjs <folder>` writes it as PNG files for other places, with and without the name, and as profile pictures.

Text is set in Mona Sans under the name "BF Sans", using its width axis: wide for headings, normal for reading. MARGIN keeps its own typeface, Special Gothic, where parts of its interface are shown. VANTA is set in BuildFlux's type. The font and the buttons of its demonstration page are not used. Both families are under the SIL Open Font License, and the licence texts are next to the files.

## Colour

Paper `#F1EFEA`, ink `#0C0C0D`, and vermilion `#FF4D24` for the way forward: buttons, the numbers of the four steps, the curve at the end. All other colour comes from the work. Cobalt and lime belong to MARGIN, black and the orange of two keys to VANTA, and the warm paper of its photographs to AUREL.

## Work

The section begins with a dark band between the dark first screen and the black of VANTA. White was too hard a contrast there. The arrow beside "Recent work" says that the work follows below, and leads to the first project.

Each project gets a block in its own colour, always in the same order: name, what it is, what is special about it, on computers a list of what went into it, a button, and then the thing itself. A keyboard and headphones explain themselves. MARGIN does not, so what it is stands there in its own lime (`accent` in the project file). VANTA comes apart, and "Make your own" leads to the place where visitors put together their own version of it. AUREL is a photograph with the words in its free space. MARGIN is used by somebody. On the project pages the order is the same, with the facts beside it. They end with the four services, those that the project shows first, because somebody who has read that far may want something like it. Then comes the next project, with its picture.

All of them are called self-initiated concept projects wherever they appear, with the note that brand and product are invented. Every number on VANTA's page is from the project's own documentation. What only a technician would ask, like the graphics card it was measured on, is not on the page. The numbers on AUREL's page are from its documentation too, and the page says that its circuit board does not work. There are no client logos, quotes, numbers or awards, because there are none to show.

## Services

Each of the four says in one sentence what it is, then what the customer gets and what the customer sends. Prices are not shown. The first answer to "What does it cost?" is that it depends on how much has to be made, and that a budget helps.

Behind each of them is a page of its own, for people who want to know more and for search engines. It is made like a project page and shows only finished work. Two of the pages begin with the live keyboard, because a product that comes apart in the browser says more than a description of it.

## How it works

The same keyboard four times, from the same camera: a line drawing, a model in clay, the finished product, the files a customer gets. All four come from the project's own Blender scene.

## One person

The heading says it, and below it stand the four jobs in large letters: Designer, 3D artist, Animator, Developer. Beside them a picture of a photo studio that exists only in 3D. Below them how it is to work with one person.

## The end of every page

The question, three steps that say how it begins, and the button. The steps are the same as on the contact page.

## The reel

A line opens until the picture is black, and in the black VANTA's bars light up. Its keys turn from Chalk to Cobalt until cobalt fills the picture, and then it is MARGIN's wall. Concentric rings become the lid of a jar, and the lid becomes the volume wheel of AUREL. There is no film of AUREL, so the camera moves slowly over its photographs, which are large enough for that. The dividing line of a comparison becomes the first letter of the name, and that closes into the line from the beginning.

The silent film on the page is the same, from AUREL on and around. Its real beginning is black, and a black box looks like something that has not loaded.

"Watch it large" makes exactly this film large: it goes on in full quality where it was, and round and round until somebody closes it. On phones it is the upright cut.

Below or beside the film stand the three projects. The one that is seen is marked, and each of them can be jumped to. `parts` and `seen` in `src/content/reel.ts` say when that is. After a new cut they have to be set again; a unit test compares them with the film's description.

## Copy

Plain sentences, written for the person who is thinking about sending a brief. A sentence that needs to be read twice is rewritten.
