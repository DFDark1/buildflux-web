import type { Project } from '../types';

/** Every number here is from VANTA-K75/documentation. The animations are described in content/vanta.ts. */
export const vanta: Project = {
  slug: 'vanta',
  name: 'VANTA K75 HE',
  status: 'published',
  order: 1,
  kind: 'A magnetic keyboard',
  did: 'I designed it down to the last screw, lit it like a photograph and brought it into the browser, where it comes apart.',
  summary: 'A keyboard I designed to show how a product can explain itself on a website: you can type on it, look inside it and change its colour.',
  origin: 'Self-initiated concept project',
  year: 2026,
  scope: ['Product design', '3D model', 'Materials and light', 'Product renders', 'Animation', 'Real-time 3D', 'Configurator'],
  shows: ['animation', 'websites', 'visualization'],
  also: { place: 'make-your-own', label: 'Make your own' },
  world: { ground: '#000000', text: '#f1efea', scheme: 'dark' },
  card: 'vanta/obsidian',
  hero: {
    wide: { src: 'vanta/hero', alt: 'A compact black keyboard with a bright line of light along its front edge. Esc and Enter are orange, and three small orange bars glow beside the arrow keys.' },
    tall: { src: 'vanta/home-tall', alt: '' },
  },
  first: { type: 'custom', id: 'vanta/live' },
  share: '/share/vanta.jpg',
  meta: {
    title: 'VANTA K75 HE, a keyboard in real-time 3D',
    description:
      'How BuildFlux designed, lit and animated VANTA K75 HE, a self-initiated concept: a magnetic keyboard of 917 parts that opens, changes colour and types along in the browser.',
  },
  story: [
    {
      type: 'moment',
      show: 'switch',
      title: 'The switch',
      body: [
        'Most keyboards close an electrical contact when you press a key. This one has no contact that could wear out. A magnet sits in the orange stem, and a sensor sits below it on the circuit board.',
        'The deeper the key goes, the stronger the field. So the keyboard always knows where every key is.',
      ],
    },
    {
      type: 'moment',
      show: 'inside',
      title: 'What is inside',
      body: [
        'Eleven layers and eight screws. The metal plate that holds the switches floats between twelve silicone mounts and never touches the case.',
        'I modelled all 917 parts, because a product that comes apart on a screen has to be complete inside.',
      ],
    },
    {
      type: 'text',
      title: 'Make your own',
      body: [
        'Choose the case, the keys and the accents. The new colour runs across the board as a wave: every key goes down in one colour and comes up in the next.',
        'In a shop, every choice could have its price, and the last button could ask for an offer. Here there is nothing to buy, because the keyboard is a concept.',
      ],
    },
    { type: 'custom', id: 'vanta/configurator' },
    {
      type: 'text',
      title: 'How I made it look real',
      body: [
        'A black object in a dark room is only visible where it reflects something. So every lamp was placed for one surface: one draws the line along the front edge, one lies on the tops of the keys, one on their fronts, one on the floor.',
        'Every key also sits up to 0.04 mm out of place, on purpose. Real keyboards do, and a perfect grid looks like a drawing.',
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
      type: 'pair',
      left: { src: 'vanta/side', alt: 'The keyboard exactly from the side: a wedge of black aluminium with a bright upper edge, and the orange Esc key standing at the back.' },
      right: { src: 'vanta/macro', alt: 'Close view of the orange Esc key with its fine grain, next to F1 and the number row.' },
      caption: 'From the side it is a wedge. Up close, every key has the fine grain of real plastic.',
    },
    {
      type: 'full',
      art: { src: 'vanta/night', alt: 'The keyboard in the dark, close up. The legends shine, light seeps out between the keys, the orange Enter key glows from within, and three bars beside the arrow keys are lit.' },
      caption: 'With the lamps off, only the light under the keys is left.',
    },
    {
      type: 'text',
      title: 'From minutes to milliseconds',
      body: [
        'Blender, the program I make my pictures with, needed three and a half to ten minutes for one of them. A browser has sixteen milliseconds. So I rebuilt the photo studio for the browser: the same lamps, with the same size, position and brightness.',
        'On the same graphics card, a Radeon RX 5500 XT, this view now takes five milliseconds at 1920 × 1080. Drag the line and compare.',
      ],
    },
    {
      type: 'compare',
      before: { src: 'vanta/blender', alt: 'The keyboard as rendered in Blender.' },
      after: { src: 'vanta/browser', alt: 'The keyboard as drawn live in the browser. The two pictures are hard to tell apart.' },
      labels: ['Blender, minutes', 'Browser, milliseconds'],
      caption: 'The same view twice, with the same lamps.',
    },
    {
      type: 'full',
      art: { src: 'vanta/underside', alt: 'The underside of the keyboard: a black aluminium plate with eight screws, four rubber feet, a USB-C socket and an engraved plate with the VANTA wordmark.' },
      caption: 'The underside, with its eight screws, four feet, socket and plate.',
    },
  ],
};
