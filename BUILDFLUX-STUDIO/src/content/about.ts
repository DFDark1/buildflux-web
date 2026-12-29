/** Who does the work. Say only what is true: no name, no face, no history and no numbers that nobody gave. */
export const about = {
  title: 'About me',
  lead: 'BuildFlux is one person, not an agency. These four jobs are all done by me.',
  jobs: [
    { name: 'Designer', text: 'I work out how the product and the page around it should look.' },
    { name: '3D artist', text: 'I model it down to the screws, choose materials and set the light.' },
    { name: 'Animator', text: 'I turn it, open it, show what happens inside and cut the film.' },
    { name: 'Developer', text: 'I bring it into the browser, where people can use it themselves.' },
  ],
  notes: [
    { title: 'You write to me, and I answer', text: 'Nobody stands in between, so nothing gets lost on the way from your brief to the finished work.' },
    { title: 'It does not matter where you are', text: 'I work in English and in writing. You read and answer when it suits you.' },
    { title: 'What I work with', text: 'Blender for models, light and film. three.js and WebGL for 3D in the browser. React, Next.js and TypeScript for everything around it.' },
  ],
  set: {
    src: 'studio/set',
    alt: 'A virtual photo studio seen from the side: a cobalt backdrop, a steel sculpture in front of it, light panels around it and a camera.',
    caption: 'One of my photo studios. The camera, the lamps and the backdrop exist only in 3D.',
  },
} as const;
