export interface World {
  id: string;
  name: string;
  what: string;
  text: string;
  ground: string;
  ink: string;
  /** landscape and portrait picture, or the live ident */
  wide?: string;
  tall?: string;
  alt?: string;
  live?: 'ident';
  /** colour around the portrait picture, if it has to be seen whole. Otherwise it fills its place */
  sheet?: string;
}

/** Work made inside the MARGIN project, so that its reviewers had something to review. */
export const worlds: World[] = [
  {
    id: 'form',
    name: 'FORM / 03',
    what: 'Campaign sculpture',
    text: 'Seven tubes on one curve. Modelled, lit and rendered so it reads as a 3 from one place only.',
    ground: '#1c30f0',
    ink: '#ffffff',
    wide: 'margin/form03-loop',
    tall: 'margin/form03-macro',
    alt: 'Close view of polished steel and brass tubes bending through a curve in front of a cobalt wall.',
  },
  {
    id: 'mono',
    name: 'MONO',
    what: 'Packaging range',
    text: 'Cartons, a bottle and a jar in one low sun. The shadow lines up with the label edge.',
    ground: '#cdc7bf',
    ink: '#111114',
    wide: 'studio/mono-range',
    tall: 'margin/mono-range-v2',
    alt: 'White cartons, a white bottle and a jar with black lids and black MONO lettering, lit by a low sun.',
  },
  {
    id: 'offset',
    name: 'OFFSET',
    what: 'Magazine identity',
    text: 'A magazine that prints its mistakes, with the plates pushed out of register on purpose.',
    ground: '#c3c4dc',
    ink: '#111114',
    wide: 'margin/offset-issues-v2',
    tall: 'margin/offset-poster-v2',
    alt: 'OFFSET in print: heavy black letters and overlapping red and blue shapes, out of register.',
    sheet: '#f3efe4',
  },
  {
    id: 'studio08',
    name: 'STUDIO 08',
    what: 'Motion ident',
    text: 'Drawn by the browser as you watch. Every ring has a gap that travels once around and closes.',
    ground: '#101013',
    ink: '#f6f6f3',
    live: 'ident',
  },
];
