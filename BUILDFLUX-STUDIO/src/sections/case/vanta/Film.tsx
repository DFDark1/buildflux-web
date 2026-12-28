'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { clamp, smoother, span } from '@/animations/math';
import { onTrack } from '@/animations/track';
import { Picture } from '@/components/Picture';
import { film } from '@/content/vanta';
import { keyboardIn, type OnPage, type View } from '@/graphics/k75/place';
import { useMotion } from '@/hooks/useMotion';
import styles from './Vanta.module.css';

const START = 6.75;
const { scenes, editions } = film;
const FIRST = scenes[0]!;

const bell = (t: number, a: number, b: number, c: number, d: number) => smoother(span(t, a, b)) * (1 - smoother(span(t, c, d)));

/** The approved framing: made for 16:9, closer and higher up on narrow screens, always clear of the text. */
function look(t: number): View {
  const aspect = innerWidth / innerHeight;
  if (aspect >= 1.2) return { t, lift: 0.17 * bell(t, 26.2, 27.4, 33, 35) + 0.06 * smoother(span(1.78 - aspect, 0, 0.5)) };
  const cut = bell(t, 8, 9.6, 14.7, 16.2);
  return { t, centre: 1, dist: 0.86 - 0.32 * cut - 0.14 * bell(t, 16.8, 18.6, 24.4, 26), lift: 0.16 + 0.14 * cut };
}

/** Three scenes, one camera move. The page's scrolling is the film's time, forwards and backwards. */
export function Film() {
  const root = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<OnPage | null>(null);
  const motion = useMotion();
  const [still, setStill] = useState(false);
  const [edition, setEdition] = useState(0);
  const [scene, setScene] = useState(-1);

  useEffect(() => {
    if (!motion) return;
    const el = root.current!;
    const parts = [...el.querySelectorAll<HTMLElement>('[data-part]')];
    const copies = [...el.querySelectorAll<HTMLElement>('[data-copy]')];
    const bars = [...el.querySelectorAll<HTMLElement>('[data-bar]')];
    const spans = [{ from: START, to: FIRST.from }, ...scenes];

    /** the second of the film this scroll position stands for */
    const second = (box: DOMRect) => {
      const max = box.height - innerHeight;
      const y = clamp(-box.top, 0, max);
      const i = Math.max(0, parts.findIndex((p, n) => n === parts.length - 1 || y <= p.offsetTop + p.offsetHeight));
      const a = parts[i]!.offsetTop;
      const b = Math.min(a + parts[i]!.offsetHeight, max);
      return spans[i]!.from + (spans[i]!.to - spans[i]!.from) * clamp((y - a) / Math.max(1, b - a));
    };
    const words = (t: number) => {
      const narrow = innerWidth / innerHeight < 1.2;
      let dark = 0;
      [{ show: [0, FIRST.from + 0.3], shade: 0.35 }, ...scenes].forEach((s, i) => {
        const on = clamp((t - s.show[0]!) / 0.45) * clamp((s.show[1]! - t) / 0.45);
        copies[i]!.style.opacity = on.toFixed(3);
        copies[i]!.toggleAttribute('data-on', on > 0.5);
        dark = Math.max(dark, on * (narrow ? Math.max(s.shade, 0.94) : s.shade));
      });
      el.style.setProperty('--dark', dark.toFixed(3));
      scenes.forEach((s, i) => bars[i]!.style.setProperty('--fill', span(t, s.from, s.to).toFixed(3)));
      setScene(scenes.findIndex((s) => t >= s.from && t < s.to));
    };

    const keyboard = keyboardIn(host.current!, look(START), {
      onFrame: (t, on) => {
        words(t);
        setEdition(on);
      },
      onGone: () => setStill(true),
    });
    live.current = keyboard;
    // only the browser knows its graphics card
    setStill(!keyboard);
    if (!keyboard) return;
    const { stop } = onTrack(el, (_, box) => {
      const t = second(box);
      keyboard.want(look(t));
      // as long as there is no live picture, the text follows the scrolling directly
      if (!keyboard.keyboard) words(t);
    });
    return () => {
      stop();
      keyboard.stop();
      live.current = null;
    };
  }, [motion]);

  /** To the moment a scene rests and its text can be read. */
  const go = (i: number, smooth: boolean) => {
    const el = root.current!;
    const part = el.querySelectorAll<HTMLElement>('[data-part]')[i + 1]!;
    const s = scenes[i]!;
    const room = i === scenes.length - 1 ? part.offsetHeight - innerHeight : part.offsetHeight;
    const rest = (s.rest - s.from) / (s.to - s.from);
    const top = pinned() ? el.getBoundingClientRect().top + scrollY + part.offsetTop + room * rest : part.getBoundingClientRect().top + scrollY;
    scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
  };
  const pinned = () => motion && !still;
  const choose = (i: number) => {
    if (live.current?.keyboard) live.current.repaint(i);
    else setEdition(i);
  };

  return (
    <section ref={root} className={styles.film} data-scheme="dark" data-clear data-still={still || undefined} aria-labelledby="film-title">
      <div className={styles.layer}>
        <div className={styles.stage}>
          {/* until the live keyboard is there */}
          <Picture src="vanta/hero" alt="" className={styles.still} style={{ opacity: scene < 0 ? 1 : 0 }} />
          <Picture src="vanta/switch" alt="" className={styles.still} style={{ opacity: scene === 0 ? 1 : 0 }} />
          <Picture src="vanta/inside" alt="" className={styles.still} style={{ opacity: scene === 1 ? 1 : 0 }} />
          {editions.map((e, n) => (
            <Picture key={e.name} src={e.still} alt="" className={styles.still} style={{ opacity: scene === 2 && n === edition ? 1 : 0 }} />
          ))}
          <div ref={host} className={styles.canvas} aria-hidden="true" />
          <div className={styles.shade} />
        </div>
      </div>
      <div className={`${styles.layer} ${styles.front}`}>
        <div className={styles.frame}>
          <div className={styles.bars}>
            {scenes.map((s, i) => (
              <button key={s.id} type="button" data-bar aria-label={`Scene ${i + 1}, ${s.name}`} aria-current={scene === i || undefined} onClick={() => go(i, true)}>
                <i />
              </button>
            ))}
          </div>
          <a href="#after-film">{film.skip}</a>
        </div>
      </div>
      <div className={`${styles.part} ${styles.intro}`} data-part style={{ '--length': 125 } as CSSProperties}>
        <div className={styles.pin}>
          <div className={styles.copy} data-copy>
            <h2 id="film-title">{film.title}</h2>
            <p className={styles.live}>{film.text}</p>
            <p className={styles.calm}>{film.calm}</p>
          </div>
        </div>
      </div>
      {scenes.map((s, i) => (
        <div key={s.id} className={styles.part} data-part data-id={s.id} style={{ '--length': s.length } as CSSProperties}>
          <div className={styles.pin}>
            {s.id === 'editions' ? (
              <div className={styles.moments}>
                {editions.map((e, n) => (
                  <Picture key={e.name} src={e.still} alt={n === edition ? `The keyboard in the ${e.name} edition.` : ''} className={styles.moment} style={{ opacity: n === edition ? 1 : 0 }} />
                ))}
              </div>
            ) : (
              <Picture src={s.still.src} alt={s.still.alt} className={styles.moment} />
            )}
            <div className={styles.copy} data-copy onFocusCapture={() => pinned() && scene !== i && go(i, false)}>
              <h3>{s.title}</h3>
              {s.text && <p>{s.text}</p>}
              {s.id === 'switch' && (
                <p className={styles.try}>
                  <span>Press K to try it.</span>
                  <span>Tap the switch to try it.</span>
                </p>
              )}
              {s.id === 'editions' && (
                <div className={styles.editions} role="group" aria-label="Edition">
                  {editions.map((e, n) => (
                    <button key={e.name} type="button" className={styles.cap} data-edition={e.name.toLowerCase()} aria-pressed={edition === n} onClick={() => choose(n)}>
                      <span>{e.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
      <span id="after-film" className={styles.after} tabIndex={-1} />
    </section>
  );
}
