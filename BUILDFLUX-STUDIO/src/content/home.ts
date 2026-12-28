/** The first screen and the headings of the home page. Each heading says what the section is. */
export const hero = {
  title: ['We make', 'products move.'],
  text: 'BuildFlux is an independent studio. We design and build interactive websites, 3D product visuals and product films.',
  first: { label: 'See our work', href: '/#work' },
  /** beside the keyboard, once it is live. The second text is for screens without a keyboard */
  live: { typed: 'This keyboard is live 3D. Type something.', touched: 'This keyboard is live 3D. Tap the keys.' },
} as const;

export const work = {
  title: 'Work',
  text: 'Our own concept projects. The brands are invented. The design, the 3D and the code are real.',
} as const;
