export interface Service {
  id: string;
  /** the picture opens between these two parts */
  title: readonly [string, string];
  text: string;
  capabilities: readonly string[];
  picture: { src: string; alt: string; focus?: string };
  film?: string;
}

export const services: Service[] = [
  {
    id: 'websites',
    title: ['Interactive', 'websites'],
    text: 'High-end websites combining thoughtful design, motion and real-time interaction.',
    capabilities: ['Product landing pages', 'Interactive marketing websites', 'WebGL development', 'Scroll-driven experiences', 'Responsive frontend development'],
    picture: { src: 'margin/ui-hero', alt: 'The MARGIN website: a headline set across a cobalt picture of the steel sculpture.', focus: '50% 12%' },
  },
  {
    id: 'visualization',
    title: ['3D product', 'visualization'],
    text: 'Photorealistic product imagery built around the details that make a product distinctive.',
    capabilities: ['Hard-surface modeling', 'Product rendering', 'Material development', 'Product variations', 'Studio lighting'],
    picture: { src: 'studio/mono-cap', alt: 'Rendered close view of a black jar lid and a white bottle with MONO lettering in low sunlight.', focus: '50% 62%' },
  },
  {
    id: 'animation',
    title: ['Product', 'animation'],
    text: 'Cinematic motion that reveals how products look, move and work.',
    capabilities: ['Product commercials', 'Exploded-view animations', 'Mechanical demonstrations', 'Launch films', 'Social media product sequences'],
    picture: { src: 'studio/reel', alt: 'A frame from a product film: steel and brass tubes close up.' },
    film: '/video/service-animation.mp4',
  },
  {
    id: 'digital',
    title: ['Digital', 'experiences'],
    text: 'Interactive software demonstrations and expressive digital identities.',
    capabilities: ['SaaS marketing websites', 'Interactive product demos', 'Motion graphics', 'Interface development', 'Creative coding'],
    picture: { src: 'margin/ui-app-3d', alt: 'The MARGIN application showing the sculpture in 3D with comments pinned to it.', focus: '40% 40%' },
  },
];
