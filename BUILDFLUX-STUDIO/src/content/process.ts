export const process = {
  title: 'How a project moves',
  /** why there are no calls */
  note: 'Everything happens in writing. No calls, no calendar, no waiting for the other time zone to wake up. Every decision can be read again later.',
  steps: [
    { id: 'discover', name: 'Discover', text: 'You send a written brief: the product, references, goals and what you need delivered.' },
    { id: 'create', name: 'Create', text: 'We develop the visual direction, build it, and show you a first presentation.' },
    { id: 'refine', name: 'Refine', text: 'You review progress when it suits you and write down what you see. We answer point by point.' },
    { id: 'deliver', name: 'Deliver', text: 'You receive the agreed files: final renders, a finished film, source files or an optimized website.' },
  ],
  /** what the live sculpture shows, for visitors without 3D or without motion */
  stills: [
    { src: 'studio/step-line', alt: 'One black line in the shape of a 3.' },
    { src: 'studio/step-clay', alt: 'The line has become seven tubes in grey clay.' },
    { src: 'studio/step-metal', alt: 'The tubes in polished steel and brass on black.' },
  ],
  formats: [
    { src: 'margin/form03-landscape-v2', alt: 'The finished FORM / 03 campaign picture in landscape format.', label: 'Landscape' },
    { src: 'margin/form03-portrait-v2', alt: 'The same picture in portrait format.', label: 'Portrait' },
    { src: 'margin/form03-square', alt: 'The same picture as a square.', label: 'Square' },
    { src: 'margin/ui-mobile-hero', alt: 'The finished website on a phone.', label: 'Website' },
  ],
} as const;
