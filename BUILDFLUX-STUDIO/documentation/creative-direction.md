# Creative direction

## The idea

The first version of this site opened with a sculpture that pushed the studio's own name off the page. It was confusing: 11 of its 21 screens stood still while something happened, and what can be ordered came after 11 screens. It was replaced in December 2026.

**The products move. The page stays put.**

Everything that turns, opens, lights up or changes colour is a product in a picture. The page around it scrolls like any other page, and every part of it says what it is.

## Rules

- The first screen answers three questions: who is this, what do they do, where do I go.
- Every section has a plain name: Our work, Showreel, Services, How we work, Studio, Good to know. One sentence beside it says what is in it.
- A heading outweighs the pictures below it. "Services" is larger and has a line under it, because the first picture there has large words of its own.
- Corners are a little round: 8 px on buttons and fields, up to 14 px on pictures and films. What touches the edge of the window stays straight. The two sizes are `--round` and `--round-picture`.
- Nothing is pinned, nothing slides over anything else, and nothing appears only when the visitor scrolls to the right place.
- A product moves once, when it is seen, for less than five seconds. After that it rests until somebody presses its button. The button says what will happen: "Take it apart", "Press the key", "Cobalt".
- The main action of a screen is a filled vermilion button. Everything else is quieter.
- Nothing has to be opened to be read.
- No film begins with an empty picture, and no column stays empty beside a product. Where there is room, it says something: what we did, what one gets, what we need.
- Pictures that are narrower than the page begin where the words begin.
- On a computer every part is whole in the window: a project with its words, its picture and its buttons, the showreel, every picture of a case study, the end of the page. Large windows get wider margins, not larger content. The limits are `--page` and `--view` in `src/styles/tokens.css`, and the group `whole` of the browser checks watches them.

## The first screen

The studio's name across the window, "We make products move." with one sentence beside it, and below them a picture of each of the four things that can be ordered, with its name and a few words. All of it is in the window at once, on a phone as well.

Until December 2026 the live keyboard stood in front of the name. That showed one product and the brand, and visitors had to scroll to learn what the studio does. The keyboard they can type on is now in "Work" and on VANTA's own page.

There are no buttons here. Each picture leads to its service, and "Start a project" is in the bar.

## Letters

The wordmark is drawn in code (`src/graphics/letterforms.ts`), not set in a font: one stroke weight, any width. The curve of the B is a separate piece in every size, down to the 16 px favicon. At the end of every page it is vermilion.

Text is set in Mona Sans under the name "BF Sans", using its width axis: wide for headings, normal for reading. MARGIN keeps its own typeface, Special Gothic, where parts of its interface are shown. VANTA is set in the studio's type. The font and the buttons of its demonstration page are not used. Both families are under the SIL Open Font License, and the licence texts are next to the files.

## Colour

Paper `#F1EFEA`, ink `#0C0C0D`, and vermilion `#FF4D24` for the way forward: buttons, the numbers of the four steps, the curve at the end. All other colour comes from the work. Cobalt and lime belong to MARGIN, black and the orange of two keys to VANTA, and the warm paper of its photographs to AUREL.

## Work

The section begins with a dark band between the dark first screen and the black of VANTA. White was too hard a contrast there. The arrow beside "Our work" says that the work follows below, and leads to the first project.

Each project gets a block in its own colour, always in the same order: name, what it is, what we did (on computers also as a list), a button, and then the thing itself. A keyboard and headphones explain themselves. MARGIN does not, so what it is stands there in its own lime (`accent` in the project file). VANTA comes apart, and "Make your own" leads to the place where visitors put together their own version of it. AUREL is a photograph with the words in its free space. MARGIN is used by somebody. On the project pages the order is the same, with the facts beside it. They end with the services the project shows, because somebody who has read that far may want something like it.

All of them are called self-initiated concept projects wherever they appear, with the note that brand and product are invented. Every number on VANTA's page is from the project's own documentation, including the graphics card it was measured on. The numbers on AUREL's page are from its documentation too, and the page says that its circuit board does not work. There are no client logos, quotes, numbers or awards, because there are none to show.

## Services

Each of the four says in one sentence what it is, then what the customer gets and what we need to begin. Prices are not shown. The first answer to "What does it cost?" is that it depends on how much has to be made, and that a budget helps.

Behind each of them is a page of its own, for people who want to know more and for search engines. It is made like a project page and shows only our own work. Two of the pages begin with the live keyboard, because a product that comes apart in the browser says more than a description of it.

## How we work

The same keyboard four times, from the same camera: a line drawing, a model in clay, the finished product, the files a customer gets. All four come from the project's own Blender scene.

## The reel

A line opens until the picture is black, and in the black VANTA's bars light up. Its keys turn from Chalk to Cobalt until cobalt fills the picture, and then it is MARGIN's wall. Concentric rings become the lid of a jar, and the lid becomes the volume wheel of AUREL. There is no film of AUREL, so the camera moves slowly over its photographs, which are large enough for that. The dividing line of a comparison becomes the first letter of the studio's name, and that closes into the line from the beginning.

The silent film on the page is the same, from AUREL on and around. Its real beginning is black, and a black box looks like something that has not loaded.

"Watch it large" makes exactly this film large: it goes on in full quality where it was, and round and round until somebody closes it. On phones it is the upright cut.

## Copy

Plain sentences, written for the person who is thinking about sending a brief. A sentence that needs to be read twice is rewritten.
