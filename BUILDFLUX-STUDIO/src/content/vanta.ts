/**
 * VANTA's animations as single pictures. `from` and `to` are seconds of the project's film, `seconds`
 * is how long the way takes here. Nothing plays for more than five seconds by itself.
 */
export const moments = {
  light: { from: 0.3, to: 6.75, seconds: 4.8 },
  switch: { from: 7.6, to: 13.4, seconds: 4.6 },
  inside: { from: 17.2, to: 21, seconds: 3.8 },
  colours: { from: 26.95, to: 26.95, seconds: 0 },
} as const;
export type MomentName = keyof typeof moments;
/** the ones that move by themselves. The colours are the visitor's: see Configurator.tsx */
export type FilmMoment = Exclude<MomentName, 'colours'>;

/** The three colours, in the order of the model. */
export const editions = [
  { name: 'Obsidian', picture: 'vanta/obsidian', swatch: '#29292d' },
  { name: 'Chalk', picture: 'vanta/chalk', swatch: '#d2cdc4' },
  { name: 'Cobalt', picture: 'vanta/cobalt', swatch: '#1f3f90' },
] as const;

export const figures = {
  light: { alt: 'The whole keyboard on a dark floor: charcoal keycaps, Esc and Enter in orange, a bright line of light along the front edge.', play: 'Switch it on' },
  switch: {
    alt: 'One switch of the keyboard, cut open and pressed down. Field lines run from the magnet in its orange stem to a glowing sensor on the circuit board.',
    press: 'Press the key',
    play: 'Play again',
  },
  inside: { alt: 'The keyboard taken apart. Its layers float above each other: keycaps, switches, case, plate, foam, circuit board, lower case, screws and feet.', open: 'Take it apart', close: 'Put it together' },
  colours: { alt: 'The keyboard in the edition' },
} as const;

/** Make your own: the words around the colours, which are in graphics/k75/looks.ts. */
export const configurator = {
  parts: { body: 'Case', keys: 'Keys', accents: 'Accent keys' },
  views: { front: 'Front', above: 'Top', behind: 'Back' },
  open: 'Take it apart',
  close: 'Put it together',
  turn: 'Drag to turn it',
  yours: 'Your version',
  save: 'Save the picture',
  link: 'Copy the link',
  copied: 'Link copied',
  /** where there is no live 3D */
  finished: 'Colour',
} as const;
