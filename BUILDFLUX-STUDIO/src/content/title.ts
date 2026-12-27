import type { PinnedComment } from './types';

/** Comments that ride on the sculpture. All of them are from MARGIN's own demo data. */
export const pinned: (PinnedComment & { settled?: boolean })[] = [
  { at: { lane: 2, u: 0.16 }, author: 'Mara Lindqvist', time: '09:58', body: 'The brass works. Keep it exactly here.' },
  { at: { lane: 2, u: 0.5 }, author: 'Ines Duarte', time: '11:12', body: 'Brass on these two lanes? It would carry the eye around the turn.', settled: true },
  { at: { lane: 0, u: 0.71 }, author: 'Mara Lindqvist', time: '11:26', body: 'This side goes flat. Try one hard light from the left.', settled: true },
];
