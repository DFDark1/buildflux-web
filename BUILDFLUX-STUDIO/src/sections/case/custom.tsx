import type { ComponentType } from 'react';
import { ReelFilm } from '../home/reel/Reel';
import { Live } from './margin/Live';
import { MarkSheet } from './margin/MarkSheet';
import { Phones } from './margin/Phones';
import { Places } from './margin/Places';
import { Configurator } from './vanta/Configurator';
import { LiveKeyboard } from './vanta/LiveKeyboard';
import styles from './Case.module.css';

/** Blocks that only one page needs. Refer to them from a story as { type: 'custom', id }. */
export const custom: Record<string, ComponentType<{ first?: boolean }>> = {
  'margin/mark': MarkSheet,
  'margin/places': Places,
  'margin/phones': Phones,
  'margin/live': Live,
  'vanta/live': LiveKeyboard,
  'vanta/configurator': Configurator,
  'studio/reel': () => <ReelFilm className={styles.film} />,
};
