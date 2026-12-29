/** The end of every page: how it begins. The same three steps are on /contact, in inquiry.ts. */
export const closing = {
  line: ['Have something', 'in mind?'] as const,
  steps: [
    { title: 'Tell me what you’re building', text: 'A few plain sentences are enough.' },
    { title: 'Get an offer in writing', text: 'What you get, by when, and what it costs.' },
    { title: 'Decide', text: 'It costs nothing until you say yes.' },
  ],
} as const;
