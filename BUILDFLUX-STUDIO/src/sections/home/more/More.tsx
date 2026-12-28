import type { ComponentType } from 'react';
import { others } from '@/content/projects';
import type { Project } from '@/content/types';
import { Scene } from './Scene';
import { Vanta } from './Vanta';

/** Projects with a scene of their own. All others get the common one. */
const own: Record<string, ComponentType<{ project: Project }>> = { vanta: Vanta };

/** One scene for every published project besides the one in the opening. */
export const More = () =>
  others.map((p) => {
    const Own = own[p.slug] ?? Scene;
    return <Own key={p.slug} project={p} />;
  });
