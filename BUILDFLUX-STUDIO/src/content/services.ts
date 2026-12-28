export interface Service {
  /** also the address of its place on the home page: /#websites */
  id: string;
  title: string;
  /** a few words for the first screen */
  short: string;
  text: string;
  capabilities: readonly string[];
  picture: { src: string; alt: string; focus?: string };
  film?: string;
}

export const servicesIntro = {
  title: 'Services',
  text: 'Four things you can order from us, one by one or together.',
  ask: 'Ask about this',
} as const;

export const services: Service[] = [
  {
    id: 'websites',
    title: 'Interactive websites',
    short: 'Websites that move and react',
    text: 'High-end websites that combine good design, motion and real-time interaction.',
    capabilities: ['Product landing pages', 'Interactive marketing websites', 'WebGL development', 'Scroll-driven experiences', 'Responsive frontend development'],
    picture: { src: 'margin/ui-hero', alt: 'The MARGIN website: a headline set across a cobalt picture of a steel sculpture.', focus: '50% 12%' },
  },
  {
    id: 'visualization',
    title: '3D product visualization',
    short: 'Photorealistic pictures of your product',
    text: 'Photorealistic pictures of your product, built around the details that make it different.',
    capabilities: ['Hard-surface modeling', 'Product rendering', 'Material development', 'Product variations', 'Studio lighting'],
    picture: { src: 'vanta/macro', alt: 'Rendered close view of an orange Esc key among black keys. The fine grain of the plastic is visible.', focus: '50% 34%' },
  },
  {
    id: 'animation',
    title: 'Product animation',
    short: 'Films that show how it works inside',
    text: 'Films that show how a product looks, moves and works inside.',
    capabilities: ['Product commercials', 'Exploded-view animations', 'Mechanical demonstrations', 'Launch films', 'Social media product sequences'],
    picture: { src: 'vanta/inside', alt: 'A frame from a product film: a keyboard taken apart into its layers, which float above each other.', focus: '72% 50%' },
    film: '/video/service-animation.mp4?v=2',
  },
  {
    id: 'digital',
    title: 'Digital experiences',
    short: 'Demos people use before they buy',
    text: 'Demos that let people use your software before they buy it, and digital identities to go with them.',
    capabilities: ['SaaS marketing websites', 'Interactive product demos', 'Motion graphics', 'Interface development', 'Creative coding'],
    picture: { src: 'margin/ui-app-3d', alt: 'The MARGIN application showing a sculpture in 3D with comments pinned to it.', focus: '40% 40%' },
  },
];
