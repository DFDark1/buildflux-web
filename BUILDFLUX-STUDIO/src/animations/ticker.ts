/**
 * One animation frame loop for the whole site. It runs only while something is subscribed,
 * and the browser suspends it in background tabs.
 */
export type Tick = (now: number, dt: number) => void;

const jobs = new Set<Tick>();
let frame = 0;
let last = 0;

function loop(now: number) {
  frame = requestAnimationFrame(loop);
  // a long pause (hidden tab, breakpoint) must not become one enormous step
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  for (const job of [...jobs]) job(now, dt);
}

export function onTick(job: Tick): () => void {
  jobs.add(job);
  if (jobs.size === 1) {
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }
  return () => {
    jobs.delete(job);
    if (jobs.size === 0) cancelAnimationFrame(frame);
  };
}

/** For tests: the number of running animations. */
export const activeJobs = () => jobs.size;
