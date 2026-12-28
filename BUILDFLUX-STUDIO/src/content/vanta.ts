import type { Art } from './types';

/**
 * The film inside VANTA's case study. The texts of the scenes are the ones of the approved product
 * page. `from`, `to` and `show` are seconds of the film: what a scene covers and when its text stands.
 */
export const film = {
  title: 'Now take it apart.',
  text: 'Scroll, and it opens. Scroll back, and it closes again. The keyboard is live 3D, not a video.',
  /** the same for people who see pictures instead, because of their settings or their device */
  calm: 'Three moments of the film. With motion switched on and a graphics card, the keyboard here is live 3D and opens as you scroll.',
  skip: 'Skip the film',
  scenes: [
    {
      id: 'switch',
      name: 'Magnetic switch',
      from: 7.4,
      to: 16.4,
      show: [9.9, 14.6],
      rest: 11.3,
      shade: 0,
      length: 370,
      title: 'Nothing touches.',
      text: 'A magnet sits in the stem, a sensor on the circuit board. The deeper the key goes, the stronger the field. So the keyboard knows where every key is, without a contact that could wear out.',
      still: { src: 'vanta/switch', alt: 'One switch of the keyboard, cut open and pressed down. Field lines run from the magnet in its orange stem to a glowing sensor on the circuit board.' },
    },
    {
      id: 'inside',
      name: 'Inside',
      from: 16.4,
      to: 26,
      show: [18.9, 23.9],
      rest: 21.2,
      shade: 0.85,
      length: 370,
      title: 'Eleven layers, eight screws.',
      text: 'The switch plate floats between twelve silicone mounts and never touches the case. Everything comes apart again.',
      still: { src: 'vanta/inside', alt: 'The keyboard taken apart into its layers, floating above each other: keycaps, switches, case, plate, foam, circuit board, lower case, screws and feet.' },
    },
    {
      id: 'editions',
      name: 'Editions',
      from: 26,
      to: 36,
      show: [26.4, 34.6],
      rest: 28.7,
      shade: 0.2,
      length: 420,
      title: 'Three editions.',
      text: '',
      still: { src: 'vanta/hero', alt: 'The keyboard in the Obsidian edition: charcoal keycaps, with Esc and Enter in orange.' },
    },
  ] satisfies {
    id: string;
    name: string;
    from: number;
    to: number;
    show: [number, number];
    /** where the scene bars jump to: everything is open, and the switch can be pressed */
    rest: number;
    /** how dark the corner behind the text gets */
    shade: number;
    /** scroll distance, in hundredths of a window */
    length: number;
    title: string;
    text: string;
    still: Art;
  }[],
  editions: [
    { name: 'Obsidian', still: 'vanta/hero' },
    { name: 'Chalk', still: 'vanta/chalk' },
    { name: 'Cobalt', still: 'vanta/cobalt' },
  ],
} as const;

/** What to do with a live keyboard, for people with a keyboard and for people without. `more` is left out in narrow windows. */
export const invitation = { typed: 'Type something.', more: 'It types along.', touched: 'Tap a key.' } as const;
