import type { Project } from '../types';

/** Every number here is from VANTA-K75/documentation. The texts inside the film are in content/vanta.ts. */
export const vanta: Project = {
  slug: 'vanta',
  name: 'VANTA K75 HE',
  status: 'published',
  order: 1,
  category: 'Interactive product experience',
  line: 'Eighty-two keys. One interactive experience.',
  summary: 'A magnetic keyboard explored through real-time 3D, mechanical motion and interactive product storytelling.',
  origin: 'Self-initiated concept',
  year: 2026,
  scope: ['Product design', '3D model', 'Materials and light', 'Product renders', 'Motion', 'Real-time 3D'],
  world: { ground: '#0b0b0c', text: '#e5e3de', accent: '#f4511e', scheme: 'dark' },
  opening: 'vanta/opening',
  hero: {
    wide: { src: 'vanta/hero', alt: 'A compact black keyboard with a bright line of light along its front edge. Esc and Enter are orange, and three small orange bars glow beside the arrow keys.' },
    tall: { src: 'vanta/hero-tall', alt: '' },
    matte: 'vanta/hero-matte.webp',
  },
  share: '/share/vanta.jpg',
  meta: {
    title: 'VANTA K75 HE, a keyboard in real-time 3D',
    description:
      'How BuildFlux designed, lit and animated VANTA K75 HE, a self-initiated concept: a magnetic keyboard of 917 parts that opens, changes colour and types along in the browser.',
  },
  story: [
    {
      type: 'statement',
      text: 'VANTA is a magnetic keyboard with eighty-two keys. It has never been built.',
      body: [
        'We designed the product, its name and its wordmark, then modelled all of it, down to the screws nobody sees. A product that comes apart on a screen has to be complete inside.',
        'It is a study in explaining a machine by letting people take it apart.',
      ],
    },
    { type: 'custom', id: 'vanta/film' },
    {
      type: 'text',
      title: 'Complete on the inside',
      body: [
        'The model has 917 separate parts. We tested 829 of them with the keys at rest, half pressed and fully pressed. Apart from the threads of the screws, none runs into another. That is why the layers can really come apart.',
        'Every keycap sits up to 0.04 mm out of place, and a touch crooked. That is on purpose. A real keyboard looks like that, and a perfect grid looks like a drawing.',
      ],
      list: [
        { term: 'Size', detail: '324 × 138 × 39 mm, tilted by six degrees' },
        { term: 'Magnet to sensor', detail: '4.5 mm at rest, 0.7 mm when the key is down' },
        { term: 'Materials', detail: '34, all calculated, without a single photo' },
      ],
    },
    {
      type: 'full',
      art: { src: 'vanta/overhead', alt: 'The keyboard from straight above on a grey ground. All legends are readable, with small letters in the upper left corner of each key.' },
      caption: 'From above: 55 charcoal keys, 25 black ones and two in orange.',
    },
    {
      type: 'text',
      title: 'Black on black needs a line',
      body: [
        'A black object in a dark room is only visible where it reflects something. So every lamp in this studio was placed for one surface: one draws the line along the front edge, one lies on the tops of the keys, one on their fronts, one on the floor.',
        'Some lamps leave out single parts. The one that gives the black keys their sheen does not reach Esc and Enter, because it would wash their orange out to salmon.',
      ],
    },
    {
      type: 'pair',
      lead: 'left',
      left: { src: 'vanta/side', alt: 'The keyboard exactly from the side: a wedge of black aluminium with a bright upper edge, and the orange Esc key standing at the back.' },
      right: { src: 'vanta/macro', alt: 'Close view of the orange Esc key with its fine grain, next to F1 and the number row.' },
    },
    {
      type: 'text',
      title: 'The same studio, in your browser',
      body: [
        'Blender took between three and a half and ten minutes for one of these pictures. A browser has about sixteen milliseconds. So we built the studio a second time, for the browser: the same lamps with the same size, position and brightness, calculated for every pixel.',
        'On the same graphics card, a Radeon RX 5500 XT, the view below now takes five milliseconds at 1920 × 1080. The model went from 3.5 million triangles to 68,000.',
      ],
    },
    {
      type: 'compare',
      before: { src: 'vanta/blender', alt: 'The keyboard as rendered in Blender.' },
      after: { src: 'vanta/browser', alt: 'The keyboard as drawn live in the browser. The two pictures are hard to tell apart.' },
      labels: ['Blender', 'Browser'],
    },
    {
      type: 'text',
      title: 'One timeline for both',
      body: [
        'The film is a list of numbers: when a key goes down, how far a layer has risen, where the camera is. Blender and the browser read the same list. We compared them at 721 moments, and they agree.',
        'So the film can be scrolled forwards and backwards, a key can be pressed in the middle of it, and the colours can change while the board turns.',
      ],
    },
    {
      type: 'full',
      art: { src: 'vanta/underside', alt: 'The underside of the keyboard: a black aluminium plate with eight screws, four rubber feet, a USB-C socket and an engraved plate with the VANTA wordmark.' },
      caption: 'The side nobody looks at, with its eight screws, four feet, socket and plate.',
    },
  ],
};
