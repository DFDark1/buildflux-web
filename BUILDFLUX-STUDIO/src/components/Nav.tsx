'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { placeOf, portfolio } from '@/content/place';
import { cta, navigation, site } from '@/content/site';
import { ButtonLink } from './Button';
import { Go } from './Go';
import { Mark } from './Mark';
import { Wordmark } from './Wordmark';
import styles from './Nav.module.css';

/**
 * The bar stays where it is on every page, and always has a ground of its own, so nothing is read
 * through it. On the home page, which begins dark (data-over), the ground is dark or light like the
 * section behind it, and the bar marks the section on screen. On the other pages it is paper.
 * In the portfolio for marketplaces it shows no address (see content/place.ts).
 */
export function Nav() {
  const bar = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [here, setHere] = useState<string>();
  const path = usePathname();
  const place = placeOf(path);
  const links = place.contact ? navigation : portfolio.navigation;

  useEffect(() => {
    document.documentElement.dataset.alive = '';
  }, []);

  useEffect(() => {
    const el = bar.current!;
    let frame = 0;
    const look = () => {
      frame = 0;
      const h = el.offsetHeight;
      const behind = [...document.querySelectorAll<HTMLElement>('main > [data-scheme], #work > [data-scheme], footer[data-scheme]')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.top <= h / 2 && r.bottom > h / 2;
      });
      el.dataset.ground = document.querySelector('[data-over]') ? (behind.at(-1)?.dataset.scheme ?? 'dark') : 'light';
      // the last section whose beginning has passed the upper third of the window
      const names = links.map((n) => n.href.split('#')[1]).filter(Boolean) as string[];
      const passed = names.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.4);
      setHere(passed.at(-1));
    };
    const ask = () => {
      frame ||= requestAnimationFrame(look);
    };
    look();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [path, links]);

  const show = () => {
    dialog.current?.showModal();
    setOpen(true);
  };
  const hide = () => dialog.current?.close();
  const current = (href: string) => {
    const [page, section] = href.split('#');
    if (section) return path === (page || '/') && here === section ? 'true' : undefined;
    return path === href ? 'page' : undefined;
  };

  return (
    <header>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <nav ref={bar} className={styles.bar} aria-label="Main">
        <Go href={place.home} className={styles.brand} aria-label={`${site.name}, home`}>
          <Mark />
          <Wordmark height={21} />
        </Go>
        <div className={styles.links}>
          {links.map((n) => (
            <Go key={n.href} href={n.href} aria-current={current(n.href)}>
              {n.label}
            </Go>
          ))}
          {place.contact && (
            <ButtonLink main href={cta.href} className={styles.start}>
              {cta.label}
            </ButtonLink>
          )}
        </div>
        <button type="button" className={styles.menu} onClick={show} aria-expanded={open} aria-haspopup="dialog">
          Menu
        </button>
      </nav>

      <dialog ref={dialog} className={styles.sheet} aria-label="Menu" onClose={() => setOpen(false)}>
        <div className={styles.sheetTop}>
          <Go href={place.home} className={styles.brand} aria-label={`${site.name}, home`} onClick={hide}>
            <Mark />
            <Wordmark height={21} />
          </Go>
          <button type="button" onClick={hide}>
            Close
          </button>
        </div>
        <ul className={`wide ${styles.sheetLinks}`}>
          {links.map((n) => (
            <li key={n.href}>
              <Go href={n.href} onClick={hide}>
                {n.label}
              </Go>
            </li>
          ))}
        </ul>
        {place.contact && (
          <div className={styles.sheetFoot}>
            <ButtonLink main href={cta.href} onClick={hide}>
              {cta.label}
            </ButtonLink>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </div>
        )}
      </dialog>
    </header>
  );
}
