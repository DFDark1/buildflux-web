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

/** The three colours, in the order of the model. */
export const editions = [
  { name: 'Obsidian', picture: 'vanta/obsidian' },
  { name: 'Chalk', picture: 'vanta/chalk' },
  { name: 'Cobalt', picture: 'vanta/cobalt' },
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
