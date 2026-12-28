export const studio = {
  title: 'Studio',
  lead: 'BuildFlux is an independent creative studio working across 3D, motion and the web.',
  body: 'We bring products into digital spaces where people can explore them, interact with them and understand what makes them different.',
  notes: [
    { title: 'Independent', text: 'You write to the people who make the work. Nobody stands in between.' },
    { title: 'In detail', text: 'A light is moved until the edge is right. A line of code is rewritten until the motion is.' },
    { title: 'Anywhere', text: 'We work in English, in writing, with clients in any time zone.' },
    { title: 'Our tools', text: 'Blender for models, light and film. three.js and WebGL for 3D in the browser. React, Next.js and TypeScript for everything around it.' },
  ],
  set: {
    src: 'studio/set',
    alt: 'A virtual photo studio seen from the side: a cobalt backdrop, a steel sculpture in front of it, light panels around it and a camera.',
    caption: 'One of our photo studios. The camera, the lamps and the backdrop exist only in 3D.',
  },
} as const;
