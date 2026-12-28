import type { ComponentType } from 'react';
import type { Project } from '@/content/types';
import { Live } from './margin/Live';
import { MarkSheet } from './margin/MarkSheet';
import { Phones } from './margin/Phones';
import { Places } from './margin/Places';
import { Revision } from './margin/Revision';
import { Film } from './vanta/Film';
import { Opening } from './vanta/Opening';

/** Blocks that only one project needs. Refer to them from a story as { type: 'custom', id }. */
export const custom: Record<string, ComponentType> = {
  'margin/mark': MarkSheet,
  'margin/places': Places,
  'margin/revision': Revision,
  'margin/phones': Phones,
  'margin/live': Live,
  'vanta/film': Film,
};

/** First screens that only one project has. Refer to them as `opening` in its file. */
export const openings: Record<string, ComponentType<{ project: Project }>> = {
  'vanta/opening': Opening,
};
