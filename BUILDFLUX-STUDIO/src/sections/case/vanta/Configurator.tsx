'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onTick } from '@/animations/ticker';
import { Button } from '@/components/Button';
import { Picture } from '@/components/Picture';
import { configurator as say, editions, figures } from '@/content/vanta';
import { FIRST, VERSIONS, choiceOf, lookOf, optionOf, parts, type Choice, type Option, type Part } from '@/graphics/k75/looks';
import { keyboardIn, type OnPage } from '@/graphics/k75/place';
import { NARROW_FIGURE, TURN, apartView } from '@/graphics/k75/views';
import { useMotion } from '@/hooks/useMotion';
import styles from './Configurator.module.css';

const PHONE = `(max-width: ${NARROW_FIGURE - 1}px)`;
/** round the board, and up, in degrees */
const SPOTS = { front: [TURN.az, TURN.el], above: [0, TURN.high], behind: [156, 34] } as const;
type Spot = keyof typeof SPOTS;
/** the address remembers a version: ?k75=navy-sand-lime */
const PARAM = 'k75';
const PLACE = 'make-your-own';

function Swatches({ name, title, options, chosen, onChoose }: { name: string; title: string; options: readonly Pick<Option, 'id' | 'name' | 'swatch'>[]; chosen: string; onChoose: (id: string) => void }) {
  return (
    <fieldset className={styles.part}>
      <legend>
        {title} <span>{options.find((o) => o.id === chosen)?.name}</span>
      </legend>
      <div>
        {options.map((o) => (
          <label key={o.id} title={o.name} data-none={o.swatch === 'transparent' || undefined} style={{ '--swatch': o.swatch } as CSSProperties}>
            <input type="radio" name={name} value={o.id} checked={o.id === chosen} onChange={() => onChoose(o.id)} />
            <span className="sr-only">{o.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * VANTA in the colours of the visitor. The keyboard is live: it can be turned, opened and typed on.
 * Without motion or a graphics card there are pictures of the three finished versions instead.
 */
export function Configurator({ first: early = false }: { /** the visitor sees it first */ first?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const keyboard = useRef<OnPage | null>(null);
  const steer = useRef<{ to(spot: Spot): void; open(on: boolean): void }>({ to() {}, open() {} });
  const motion = useMotion();
  const [still, setStill] = useState(false);
  const [choice, setChoice] = useState<Choice>(FIRST);
  const [spot, setSpot] = useState<Spot | undefined>('front');
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [edition, setEdition] = useState(0);
  const look = useMemo(() => lookOf(choice), [choice]);
  const first = useRef(look);

  useEffect(() => {
    const asked = new URLSearchParams(location.search).get(PARAM);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    if (asked) setChoice(choiceOf(asked));
  }, []);

  useEffect(() => {
    if (!motion) return;
    const now = { az: TURN.az as number, el: TURN.el as number, open: 0 };
    const goal = { ...now };
    /** how quickly it follows: a hand at once, a button calmly */
    let pace = 4;
    /** once, when it is seen first, it sways a little, to show that it can be turned */
    let greeting = 0;
    let seen = false;
    let live = false;
    let stop: (() => void) | undefined;
    const view = () => ({ ...apartView(now.az + 16 * Math.sin(Math.PI * greeting) ** 2, now.el, now.open, innerWidth < NARROW_FIGURE), exact: true });
    const show = () => page?.want(view());
    const run = () => {
      stop ??= onTick((_, dt) => {
        const k = 1 - Math.exp(-dt * pace);
        now.az += (goal.az - now.az) * k;
        now.el += (goal.el - now.el) * k;
        now.open = goal.open > now.open ? Math.min(1, now.open + dt / 2.8) : Math.max(goal.open, now.open - dt / 2.2);
        if (greeting) greeting = Math.min(1, greeting + dt / 2.6);
        const rests = Math.abs(goal.az - now.az) + Math.abs(goal.el - now.el) < 0.02 && now.open === goal.open && (!greeting || greeting === 1);
        if (rests) Object.assign(now, goal);
        show();
        if (!rests) return;
        greeting = 0;
        stop?.();
        stop = undefined;
      });
    };
    const greet = () => {
      if (!live || !seen || greeting < 0) return;
      greeting = 1e-3;
      run();
    };
    const page = keyboardIn(host.current!, view(), {
      onLive: (on) => {
        live = on;
        greet();
      },
      onGone: () => setStill(true),
      onDrag: (dx, dy) => {
        greeting = 0;
        pace = 16;
        goal.az -= dx * 0.36;
        goal.el = Math.min(TURN.high, Math.max(TURN.low, goal.el + dy * 0.26));
        setSpot(undefined);
        run();
      },
    });
    keyboard.current = page;
    setStill(!page);
    if (!page) return;
    page.wear(first.current);
    steer.current = {
      to(name) {
        pace = 4;
        const [az, el] = SPOTS[name];
        // the short way round
        goal.az = az + 360 * Math.round((now.az - az) / 360);
        goal.el = el;
        run();
      },
      open(on) {
        goal.open = on ? 1 : 0;
        run();
      },
    };
    const eye = new IntersectionObserver(
      ([e]) => {
        if (seen || !e!.isIntersecting) return;
        seen = true;
        greet();
      },
      { threshold: 0.7 },
    );
    eye.observe(host.current!);
    addEventListener('resize', show);
    return () => {
      eye.disconnect();
      stop?.();
      removeEventListener('resize', show);
      page.stop();
      keyboard.current = null;
    };
  }, [motion]);

  useEffect(() => {
    first.current = look;
    keyboard.current?.wear(look);
  }, [look]);

  const pictures = !motion || still;
  const choose = (part: Part, id: string) => {
    setChoice((c) => ({ ...c, [part]: id }));
    setCopied(false);
  };
  const [body, caps, accents] = [optionOf('body', choice.body), optionOf('keys', choice.keys), optionOf('accents', choice.accents)];
  const words = `${body.name} case, ${caps.name.toLowerCase()} keys, ${accents.id === 'plain' ? 'no' : accents.name.toLowerCase()} accents.`;

  const save = async () => {
    const file = await keyboard.current?.photo(2400);
    if (!file) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = `vanta-k75-${look.id}.jpg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const share = async () => {
    const link = `${location.origin}${location.pathname}?${PARAM}=${look.id}#${PLACE}`;
    await navigator.clipboard.writeText(link).then(() => setCopied(true), () => prompt(say.link, link));
  };

  return (
    <section id={PLACE} className={styles.configurator} data-scheme="dark" data-pictures={pictures || undefined} data-after-text aria-label="Make your own keyboard">
      <div className={styles.frame}>
        <Picture src="vanta/from-colours" tall="vanta/from-colours-tall" tallQuery={PHONE} alt={`${figures.colours.alt} ${editions[0].name}.`} first={early} className={styles.before} />
        {editions.map((e, i) => (
          <Picture key={e.name} src={e.picture} tall={`${e.picture}-tall`} tallQuery={PHONE} alt={pictures && i === edition ? `${figures.colours.alt} ${e.name}.` : ''} sizes="75vw" tallSizes="100vw" className={styles.finished} style={{ opacity: i === edition ? 1 : 0 }} />
        ))}
        <div ref={host} className={styles.canvas} role="img" aria-label={`The keyboard as you put it together: ${words}`} />
        <div className={styles.views} role="group" aria-label="View">
          <p>{say.turn}</p>
          {(Object.keys(SPOTS) as Spot[]).map((name) => (
            <Button
              key={name}
              aria-pressed={spot === name}
              onClick={() => {
                setSpot(name);
                steer.current.to(name);
              }}
            >
              {say.views[name]}
            </Button>
          ))}
          <Button
            onClick={() => {
              setOpen(!open);
              steer.current.open(!open);
            }}
          >
            {open ? say.close : say.open}
          </Button>
        </div>
      </div>
      <div className={styles.panel}>
        {(Object.keys(parts) as Part[]).map((part) => (
          <Swatches key={part} name={`k75-${part}`} title={say.parts[part]} options={parts[part]} chosen={choice[part]} onChoose={(id) => choose(part, id)} />
        ))}
        <div className={styles.yours}>
          <h3>{say.yours}</h3>
          <p role="status">
            {words} One of {VERSIONS}.
          </p>
          <div>
            <Button main onClick={save}>
              {say.save}
            </Button>
            <Button onClick={share}>{copied ? say.copied : say.link}</Button>
          </div>
        </div>
      </div>
      <div className={styles.stills}>
        <Swatches
          name="k75-finished"
          title={say.finished}
          options={editions.map((e) => ({ id: e.name, name: e.name, swatch: e.swatch }))}
          chosen={editions[edition]!.name}
          onChoose={(id) => setEdition(editions.findIndex((e) => e.name === id))}
        />
      </div>
    </section>
  );
}
