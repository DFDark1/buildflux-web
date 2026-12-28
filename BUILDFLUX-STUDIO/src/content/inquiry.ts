import { site } from './site';

/** Where a brief goes, and how. The address itself is set once, in site.ts. */
export const inquiry = {
  to: site.email,
  /**
   * 'email-app' writes the brief into an email in the visitor's own email application.
   * 'server' posts it to /api/inquiry, which needs INQUIRY_WEBHOOK_URL. See documentation/publishing.md.
   */
  mode: (process.env.NEXT_PUBLIC_INQUIRY_MODE === 'server' ? 'server' : 'email-app') as 'server' | 'email-app',

  title: 'Start a project',
  intro: ['Let’s make something worth showing.', 'Tell us what you are building. A few plain sentences are enough to start. We answer in writing.'],

  services: [
    { id: 'website', label: 'Website development' },
    { id: 'interactive', label: 'Interactive 3D experience' },
    { id: 'visualization', label: 'Product visualization' },
    { id: 'animation', label: 'Product animation' },
    { id: 'software', label: 'Software demonstration' },
    { id: 'other', label: 'Something else' },
  ],
  /** links on the services section arrive here with one of these */
  fromSection: { websites: 'website', visualization: 'visualization', animation: 'animation', digital: 'software' } as Record<string, string>,

  unsure: 'Not sure yet',
} as const;
