import type { ComponentType } from 'react';
import { Live } from './margin/Live';
import { MarkSheet } from './margin/MarkSheet';
import { Phones } from './margin/Phones';
import { Places } from './margin/Places';
import { LiveKeyboard } from './vanta/LiveKeyboard';

/** Blocks that only one project needs. Refer to them from a story as { type: 'custom', id }. */
export const custom: Record<string, ComponentType> = {
  'margin/mark': MarkSheet,
  'margin/places': Places,
  'margin/phones': Phones,
  'margin/live': Live,
  'vanta/live': LiveKeyboard,
};
