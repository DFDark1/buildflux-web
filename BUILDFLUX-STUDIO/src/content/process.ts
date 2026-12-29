export const process = {
  title: 'How it works',
  text: 'Everything happens in writing. No calls and no meetings, so you can answer when it suits you, in any time zone.',
  steps: [
    { id: 'discover', name: 'Discover', text: 'You describe your product, your goals and what you need. A short written brief is enough.', picture: { src: 'vanta/step-lines', alt: 'The keyboard as a line drawing on paper.' } },
    { id: 'create', name: 'Create', text: 'The look takes shape, and you see a first version with a written explanation.', picture: { src: 'vanta/step-clay', alt: 'The same keyboard as a model in grey clay.' } },
    { id: 'refine', name: 'Refine', text: 'You write down what you would change. Every point gets an answer, and you see the next version.', picture: { src: 'vanta/step-final', alt: 'The same keyboard finished, with its materials, its light and its two orange keys.' } },
    { id: 'deliver', name: 'Deliver', text: 'You get the finished website, film or pictures, with the source files that are in the offer.', picture: { src: 'vanta/step-files', alt: 'The finished keyboard in three formats side by side: wide, square and for phones.' } },
  ],
} as const;
