'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { Spring, approach, clamp } from '@/animations/math';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { Button } from '@/components/Button';
import { Picture } from '@/components/Picture';
import { graphics } from '@/graphics/ribbon/support';
import { useMotion } from '@/hooks/useMotion';
import type { Pose, RibbonRenderer } from '@/graphics/ribbon/renderer';
import styles from './Margin.module.css';

/** Third tube, half way along: read from the positions MARGIN's scene exports for each picture. */
const PLACES = [
  { src: 'margin/form03-landscape-v1', x: 47.57, y: 57.3, label: 'First draft', alt: 'Version 01 with a comment pin on the waist of the sculpture.' },
  { src: 'margin/form03-landscape-v2', x: 58.46, y: 56.5, label: 'Revision', alt: 'Version 02 with the pin on the same spot of the sculpture, which has moved and turned.' },
  { src: 'margin/form03-portrait-v2', x: 44.84, y: 61.97, label: 'Poster', alt: 'The portrait format with the pin on the same spot.' },
];
const POINT = { lane: 2, u: 0.5 };
const TAU = Math.PI * 2;
/** Where the model stands. creative/scripts/steps.mjs and .modelStill use the same numbers. */
const poseIn = (W: number, H: number, angle = -0.33, twist = 0): Pose => ({ angle, twist, tilt: 0, x: W * 0.46, y: H * 0.49, size: Math.min(H * 0.178, W * 0.17) });

function Pin({ style }: { style?: CSSProperties }) {
  return (
    <span className={styles.pin} style={style} aria-hidden="true">
      <i>2</i>
    </span>
  );
}

/** The model: the pin stays on the metal while the visitor turns it. */
function Model() {
  const host = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const spin = useRef(new Spring(0, 0, 21, 5.2));
  const wake = useRef(() => {});
  const motion = useMotion();

  useEffect(() => {
    const el = host.current!;
    const marker = pin.current!;
    let live: RibbonRenderer | null = null;
    let stop: (() => void) | null = null;
    let fit: (() => void) | null = null;
    let gone = false;
    let drag: { x: number; v: number; t: number } | null = null;
    /** the angle that was drawn last. NaN: something has changed since, and it has to be drawn again */
    let last = NaN;
    /** moves the pin to where it belongs on the model at rest */
    let rest = () => {};
    let sway = 0;
    let awake = 0;
    const s = spin.current;

    const begin = async () => {
      const [{ RibbonRenderer, projectPoint }, { COBALT }] = await Promise.all([import('@/graphics/ribbon/renderer'), import('@/graphics/ribbon/rigs')]);
      if (gone || live) return;
      rest = () => {
        const p = projectPoint(POINT, poseIn(el.clientWidth, el.clientHeight));
        marker.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      };
      // when the window changes, the model is drawn again. While it is not drawn, the pin moves along on its own
      fit ??= onResize(el, () => {
        last = NaN;
        if (!stop) rest();
      });
      try {
        if (!graphics()) throw new Error('no graphics card');
        live = new RibbonRenderer(el, innerWidth < 700 ? 'light' : 'high');
        const made = live;
        await made.ready();
        if (gone || live !== made) return;
      } catch {
        live?.dispose();
        live = null;
        // a still takes over, with the pin on the same tube
        el.dataset.webgl = 'off';
        rest();
        return;
      }
      el.dataset.webgl = 'on';
      const draw = (now: number, dt: number) => {
        const W = el.clientWidth;
        const H = el.clientHeight;
        if (!drag) s.step(dt);
        // a short sway shows that it can be turned. Then it rests until somebody does
        if (drag || !s.still) awake = now + 2000;
        sway = approach(sway, motion && now < awake ? 1 : 0, 0.08, dt);
        const angle = -0.33 + Math.sin(now * 0.0009) * 0.2 * sway + s.x;
        if (Math.abs(angle - last) < 1e-4 && s.still) return;
        last = angle;
        live!.resize(W, H, Math.min(devicePixelRatio || 1, 2));
        const pose = poseIn(W, H, angle, clamp(s.v * 0.05, -0.4, 0.4));
        live!.render(pose, COBALT);
        const p = projectPoint(POINT, pose);
        marker.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        marker.dataset.behind = p.z < 0 ? '' : 'no';
      };
      // a new canvas is empty, even if the model has not turned since the last one
      last = NaN;
      awake = performance.now() + 2600;
      stop = onTick(draw);
      wake.current = () => (last = NaN);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting) {
        if (el.dataset.webgl !== 'off') begin();
      }
      else {
        stop?.();
        stop = null;
        live?.dispose();
        live = null;
        // the window changed at the last moment, and there will be no other picture to correct the pin
        if (Number.isNaN(last)) rest();
      }
    }, { rootMargin: '30% 0px' });
    io.observe(el);

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, v: 0, t: e.timeStamp };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const turn = (e.clientX - drag.x) / 190;
      s.x += turn;
      s.to = s.x;
      drag.v = drag.v * 0.6 + (turn / (Math.max(1, e.timeStamp - drag.t) / 1000)) * 0.4;
      drag.x = e.clientX;
      drag.t = e.timeStamp;
    };
    const up = () => {
      if (!drag) return;
      s.v = clamp(drag.v, -12, 12);
      s.to = Math.round((s.x + s.v * 0.3) / TAU) * TAU;
      drag = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      gone = true;
      io.disconnect();
      stop?.();
      fit?.();
      live?.dispose();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [motion]);

  return (
    <figure className={styles.model}>
      <div ref={host} className={styles.stage} role="img" aria-label="The sculpture as a model that can be turned, with the pin staying on the same tube.">
        <Picture src="studio/model" alt="" sizes="60vw" className={styles.modelStill} />
      </div>
      <div ref={pin} className={styles.modelPin}>
        <Pin />
      </div>
      <figcaption>
        3D model. Drag it to turn it.
        <Button
          onClick={() => {
            spin.current.to += TAU;
            spin.current.v += 2;
            wake.current();
          }}
        >
          Turn it
        </Button>
      </figcaption>
    </figure>
  );
}

export function Places() {
  return (
    <section className={styles.places} data-after-text aria-label="One comment in four places">
      <blockquote className={styles.said}>
        <Pin />
        <p>
          <b>Ines Duarte</b> Brass on these two lanes? It would carry the eye around the turn.
        </p>
      </blockquote>
      {PLACES.map((p) => (
        <figure key={p.src} className={styles.place}>
          <div>
            <Picture src={p.src} alt={p.alt} sizes="(max-width: 699px) 100vw, 50vw" />
            <Pin style={{ left: `${p.x}%`, top: `${p.y}%` }} />
          </div>
          <figcaption>{p.label}</figcaption>
        </figure>
      ))}
      <Model />
    </section>
  );
}
