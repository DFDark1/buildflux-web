/** Who does the work. Say only what is true: no name, no face, no history and no numbers that nobody gave. */
export const about = {
  title: 'One person',
  lead: 'BuildFlux is not an agency. I do all four of these jobs myself, so nothing gets lost between them.',
  jobs: [
    { name: 'Designer', text: 'How the product and the page around it look.' },
    { name: '3D artist', text: 'The model down to the screws, its materials and its light.' },
    { name: 'Animator', text: 'How it turns, opens up and shows what happens inside.' },
    { name: 'Developer', text: 'The version in the browser that people can use themselves.' },
  ],
  notes: [
    { title: 'Nobody in between', text: 'You write to the person who does the work, from the first message to the last file.' },
    { title: 'Wherever you are', text: 'Everything is in English and in writing. Read and answer when it suits you.' },
    { title: 'Tools', text: 'Blender for models, light and film. three.js and WebGL for 3D in the browser. React, Next.js and TypeScript for everything around it.' },
  ],
  set: {
    src: 'studio/set',
    alt: 'A virtual photo studio seen from the side: a cobalt backdrop, a steel sculpture in front of it, light panels around it and a camera.',
    caption: 'One of the photo studios behind the pictures. The camera, the lamps and the backdrop exist only in 3D.',
  },
} as const;
