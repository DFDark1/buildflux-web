import { PAPER } from './projects/margin';
import type { Art, Block } from './types';

/** The four things that can be ordered. `id` is also the address of its place on the home page: /#websites */
export type ServiceId = 'websites' | 'visualization' | 'animation' | 'digital';

export interface Service {
  id: ServiceId;
  /** the address of its own page: /services/product-animation */
  slug: string;
  title: string;
  /** a few words for the first screen */
  short: string;
  /** one sentence for the home page */
  text: string;
  capabilities: readonly string[];
  /** what the customer has in the end, and what is needed to begin */
  get: string;
  need: string;
  picture: { src: string; alt: string; focus?: string };
  /**
   * For the first screen, where the place is almost square, if the picture above does not work there.
   * `wide`: another one for windows in which that place is much wider than high, see LOW in Hero.tsx.
   */
  card?: { src: string; focus?: string; wide?: string };
  film?: string;
  /** its own page: what it is in one or two sentences, what is shown first, and what follows */
  page: { intro: string; first: Block; story: Block[] };
  meta: { title: string; description: string };
}

export const servicesIntro = {
  title: 'Services',
  text: 'Four things you can order, one by one or together.',
  get: 'You get',
  need: 'You send',
  more: 'More about this',
  ask: 'Ask about this',
  /** at the end of a project, and of a service */
  alike: 'Want something like this for your product?',
  order: 'Four things you can order, one by one or together.',
  others: 'Other services',
  together: 'Each of them can be ordered by itself or together with the others.',
} as const;

const EXPLODED: Art = { src: 'aurel/inside', alt: 'One ear cup taken apart along a line: cushion, plates, speaker, magnet, circuit board, frame, metal shell and plate float beside each other.' };

export const services: Service[] = [
  {
    id: 'websites',
    slug: 'interactive-websites',
    title: 'Interactive websites',
    short: 'Websites that move and react',
    text: 'Websites that people use instead of only reading them, with motion, live 3D and a design made for your product.',
    capabilities: ['Product landing pages', '3D product configurators', 'Interactive marketing websites', 'WebGL development', 'Scroll-driven experiences', 'Responsive frontend development'],
    get: 'A finished website that works on phones and computers, with its code.',
    need: 'Your texts, your logo, and your product as a CAD file, as photos or as an idea.',
    picture: { src: 'margin/ui-hero-beside', alt: 'The MARGIN website: a large headline, and beside it a steel sculpture bent into the number 3, on cobalt blue.', focus: '50% 0%' },
    card: { src: 'margin/ui-hero-below', focus: '78% 0%', wide: 'margin/ui-hero-beside' },
    page: {
      intro: 'A website where people can turn your product, open it and put together their own version, instead of only looking at it.',
      first: { type: 'custom', id: 'vanta/configurator' },
      story: [
        {
          type: 'text',
          title: 'Not a video',
          body: [
            'The keyboard above is drawn live by your browser. That is why you can turn it, open it, put it together in 180 versions and even type on it.',
            'The same works for a lamp, a bike or a coffee machine: whatever people would like to hold in their hands before they buy it.',
          ],
          link: { label: 'See the whole project', project: 'vanta' },
        },
        {
          type: 'text',
          title: 'First the page, then the show',
          body: [
            'A beautiful website that takes ten seconds to appear has lost its visitors. So the words and pictures come first, and the 3D arrives after them.',
            'Phones that are too weak for live 3D get rendered pictures of the same thing. Nobody sees an empty box.',
          ],
        },
        { type: 'compare', before: { src: 'vanta/blender', alt: 'The keyboard as rendered in Blender.' }, after: { src: 'vanta/browser', alt: 'The keyboard as drawn live in the browser. The two pictures are hard to tell apart.' }, labels: ['Rendered picture', 'Live in the browser'], caption: 'Drag the line. On the left the keyboard as a rendered picture, on the right the one that your browser draws.' },
        {
          type: 'text',
          title: 'Websites for software',
          body: ['MARGIN is a review tool for design teams. Its website does not list features. It lets visitors do the thing itself: put a comment on a picture, and see that it stays there.'],
          link: { label: 'See the whole project', project: 'margin' },
        },
        { type: 'full', art: { src: 'margin/ui-hero', alt: 'The MARGIN website: the headline “Feedback belongs on the work” across a cobalt picture of a steel sculpture.' }, tall: 'margin/ui-mobile-hero', caption: 'The first screen of MARGIN’s website. The headline itself has a comment on it.', ground: PAPER },
        {
          type: 'text',
          title: 'What it is built with',
          body: ['three.js and WebGL for the 3D, React and Next.js for everything around it. You can host the finished website wherever you like.'],
        },
      ],
    },
    meta: {
      title: 'Interactive 3D websites and product configurators',
      description: 'Websites where people can turn a product, open it and put together their own version, live in the browser. Built by BuildFlux with three.js, WebGL and React.',
    },
  },
  {
    id: 'visualization',
    slug: '3d-product-visualization',
    title: '3D product visualization',
    short: 'Photorealistic pictures of your product',
    text: 'Photorealistic pictures of your product, built around the details that make it different.',
    capabilities: ['Hard-surface modeling', 'Product rendering', 'Material development', 'Product variations', 'Studio lighting'],
    get: 'Finished pictures in every size you need: website, shop, print and social media.',
    need: 'A CAD file, or photos and measurements if there is none.',
    picture: { src: 'aurel/whole', alt: 'Rendered headphones in brushed champagne metal and ivory leather, floating above a light ground.', focus: '50% 30%' },
    page: {
      intro: 'Pictures of your product that look like photographs, made from a 3D model. The product does not have to exist yet.',
      first: { type: 'full', art: { src: 'aurel/hero', alt: 'Over-ear headphones in champagne metal with ivory leather cushions, floating above a light ground.' }, tall: 'aurel/hero-tall', caption: 'AUREL H1. Not a photograph: every part of this picture was modelled and lit.', focus: '50% 25%' },
      story: [
        {
          type: 'text',
          title: 'Close enough to touch',
          body: [
            'From a distance, most renders look fine. The difference is up close: the grain of the leather, the thread in the seam, the light that runs along an edge.',
            'That is where most of the time goes, because that is where people decide whether they believe a picture.',
          ],
          link: { label: 'See the whole project', project: 'aurel' },
        },
        { type: 'full', art: { src: 'aurel/leather', alt: 'Very close view of an ivory leather cushion with fine grain, small folds and a twisted seam.' }, caption: 'The leather cushion of AUREL H1. The folds were not drawn, they were simulated.' },
        {
          type: 'text',
          title: 'One model, every version',
          body: ['When the model is finished, it can be shown from any side and in any colour, always in the same light. Your shop does not have to wait until the last version comes out of the factory.'],
        },
        { type: 'pair', left: { src: 'vanta/chalk', alt: 'The keyboard in a light edition: warm white keys, two of them orange.' }, right: { src: 'vanta/cobalt', alt: 'The same keyboard from the same side in cobalt blue.' }, caption: 'VANTA K75 HE in Chalk and Cobalt, from one model.' },
        {
          type: 'text',
          title: 'Pictures no camera can take',
          body: ['A model can be opened, cut in half, or shown with all its parts floating in the air. So a picture can explain what is inside, and not only what it looks like.'],
        },
        { type: 'full', art: EXPLODED, caption: 'The right ear cup of AUREL H1, from the cushion to the plate.' },
      ],
    },
    meta: {
      title: '3D product visualization and rendering',
      description: 'Photorealistic product renders from CAD files, photos or measurements: hero pictures, close-ups, colour versions and exploded views. Made by BuildFlux.',
    },
  },
  {
    id: 'animation',
    slug: 'product-animation',
    title: 'Product animation',
    short: 'Films that show how it works inside',
    text: 'Films that show how a product looks, moves and works inside.',
    capabilities: ['Product commercials', 'Exploded-view animations', 'Mechanical demonstrations', 'Launch films', 'Social media product sequences'],
    get: 'A finished film, cut for your website and for social media, wide and upright.',
    need: 'A CAD file, or photos and measurements, and the one thing the film has to explain.',
    picture: { src: 'vanta/inside', alt: 'A frame from a product film: a keyboard taken apart into its layers, which float above each other.', focus: '78% 50%' },
    card: { src: 'vanta/open', focus: '50% 45%', wide: 'vanta/open-wide' },
    film: '/video/service-animation.mp4?v=3',
    page: {
      intro: 'Short films that show how your product looks, how it moves and what is inside it.',
      first: { type: 'moment', show: 'inside', title: '', body: [] },
      story: [
        {
          type: 'text',
          title: 'Taken apart',
          body: [
            'An exploded view shows in four seconds what a page of text cannot: how much is in there, and how it fits together.',
            'All 917 parts of this keyboard were modelled, down to the screws, because a product that opens has to be complete inside.',
          ],
          link: { label: 'See the whole project', project: 'vanta' },
        },
        {
          type: 'moment',
          show: 'switch',
          title: 'How it works',
          body: ['Some products are only special on the inside. Here a magnet moves down and a sensor notices it. Cut open, everybody understands it. Press the key and see.'],
        },
        {
          type: 'text',
          title: 'For the launch, and for the feed',
          body: ['The same scenes can become a film for your website, a short one for social media and an upright one for phones. This showreel was made that way.'],
        },
        { type: 'custom', id: 'studio/reel' },
      ],
    },
    meta: {
      title: '3D product animation and exploded views',
      description: 'Product films made from a 3D model: exploded-view animations, mechanical demonstrations, launch films and short versions for social media. Made by BuildFlux.',
    },
  },
  {
    id: 'digital',
    slug: 'digital-experiences',
    title: 'Digital experiences',
    short: 'Demos people use before they buy',
    text: 'Demos that let people use your software before they buy it, and digital identities to go with them.',
    capabilities: ['SaaS marketing websites', 'Interactive product demos', 'Motion graphics', 'Interface development', 'Creative coding'],
    get: 'A demo that runs in the browser, which you can put on your own website.',
    need: 'Access to your software or its designs, and the two or three things people should try.',
    picture: { src: 'margin/ui-model-wide', alt: 'The MARGIN application with a steel and brass sculpture in 3D, bent into the number 3. A comment is pinned to it.', focus: '50% 70%' },
    card: { src: 'margin/ui-model', focus: '50% 55%', wide: 'margin/ui-model-low' },
    page: {
      intro: 'A version of your software that people can use in the browser before they buy it, without an account and without waiting for anybody.',
      first: { type: 'custom', id: 'margin/live' },
      story: [
        {
          type: 'text',
          title: 'Tried is better than told',
          body: [
            'A screenshot shows what a program looks like. A demo shows what it feels like: people click, something happens, and they understand.',
            'This one is filled with real work and starts again at the push of a button. What visitors do in it stays in their own browser.',
          ],
          link: { label: 'See the whole project', project: 'margin' },
        },
        { type: 'full', art: { src: 'margin/ui-board', alt: 'The project board of the MARGIN application with four pieces of work, each with its review status.' }, tall: 'margin/ui-mobile-comments', caption: 'The work inside the demo is real too: a campaign, a magazine, packaging and a moving logo.', ground: PAPER },
        {
          type: 'text',
          title: 'A look of its own',
          body: ['Software is easier to remember when it does not look like all the rest. MARGIN has its own name, its own sign, and one shape that everything in the program is cut from.'],
        },
        { type: 'custom', id: 'margin/mark' },
        {
          type: 'text',
          title: 'Also on a phone',
          body: ['Many people see your product for the first time on a phone. So the demo is not made smaller for it, but arranged anew.'],
        },
        { type: 'custom', id: 'margin/phones' },
      ],
    },
    meta: {
      title: 'Interactive software demos and SaaS websites',
      description: 'Demos that let people use your software in the browser before they buy it, websites for software companies, and digital identities. Made by BuildFlux.',
    },
  },
];

export const findService = (slug: string) => services.find((s) => s.slug === slug);
/** All four, those that a project shows first. */
export const servicesFor = (shown: readonly ServiceId[]) => [...services].sort((a, b) => (shown.indexOf(a.id) + 1 || 9) - (shown.indexOf(b.id) + 1 || 9));
