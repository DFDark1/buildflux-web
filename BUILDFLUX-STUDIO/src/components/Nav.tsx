'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cta, navigation, site } from '@/content/site';
import { Arrow } from './ArrowLink';
import { Wordmark } from './Wordmark';
import styles from './Nav.module.css';

function Items({ painted = false, onGo }: { painted?: boolean; onGo?: () => void }) {
  return (
    <>
      <span className={styles.brand}>
        {painted ? (
          <Wordmark height={21} />
        ) : (
          <Link href="/" aria-label={`${site.name}, home`} onClick={onGo}>
            <Wordmark height={21} />
          </Link>
        )}
      </span>
      <span className={styles.links}>
        {navigation.slice(0, -1).map((n) =>
          painted ? (
            <span key={n.href}>{n.label}</span>
          ) : (
            <Link key={n.href} href={n.href} onClick={onGo}>
              {n.label}
            </Link>
          ),
        )}
        {painted ? (
          <span>
            {cta.label} <Arrow />
          </span>
        ) : (
          <Link href={cta.href} onClick={onGo}>
            {cta.label} <Arrow />
          </Link>
        )}
      </span>
    </>
  );
}

/**
 * The bar is painted twice, in ink and in bone, and each copy is cut to the part of the bar that has
 * its kind of ground underneath. A section edge or the opening wall passes through the letters
 * instead of flipping them. The real links lie on top without colour of their own.
 */
export function Nav() {
  const bar = useRef<HTMLElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const bone = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const path = usePathname();

  const cut = useCallback(() => {
    const el = bar.current;
    if (!el || !ink.current || !bone.current) return;
    const h = el.offsetHeight;
    const wall = parseFloat(document.documentElement.style.getPropertyValue('--wall')) || 0;
    let edge = h; // where the ground changes inside the bar
    let first: string | undefined;
    let second: string | undefined;
    for (const s of document.querySelectorAll<HTMLElement>('[data-scheme]')) {
      const r = s.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= h || r.height === 0) continue;
      if (r.top <= 0) first = s.dataset.scheme;
      else {
        second = s.dataset.scheme;
        edge = r.top;
      }
      if (s.hasAttribute('data-title') && wall > 0 && r.top <= 0 && r.bottom >= h) {
        // the wall of the opening moves sideways
        bone.current.style.clipPath = `inset(0 calc(100% - ${wall}px) 0 0)`;
        ink.current.style.clipPath = `inset(0 0 0 ${wall}px)`;
        el.dataset.scheme = wall > innerWidth / 2 ? 'dark' : 'light';
        return;
      }
      if (s.hasAttribute('data-title') && wall > innerWidth / 2 && r.top <= 0) first = 'dark';
    }
    first ??= second ?? 'light';
    second ??= first;
    const part = (scheme: string) => {
      if (first === scheme && second === scheme) return 'inset(0)';
      if (first === scheme) return `inset(0 0 ${h - edge}px 0)`;
      if (second === scheme) return `inset(${edge}px 0 0 0)`;
      return 'inset(0 0 100% 0)';
    };
    ink.current.style.clipPath = part('light');
    bone.current.style.clipPath = part('dark');
    el.dataset.scheme = edge > h / 2 ? first : second;
  }, []);

  useEffect(() => {
    let frame = 0;
    const ask = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        cut();
      });
    };
    cut();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    // the opening wall is drawn in the same frame as the scroll that moves it, so look once more after
    addEventListener('grounds', ask);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
      removeEventListener('grounds', ask);
    };
  }, [cut, path]);

  const show = () => {
    dialog.current?.showModal();
    setOpen(true);
  };
  const hide = () => dialog.current?.close();

  return (
    <header>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <nav ref={bar} className={styles.bar} aria-label="Main">
        <div ref={ink} className={`${styles.paint} ${styles.ink}`} aria-hidden="true">
          <Items painted />
          <span className={styles.menu}>Menu</span>
        </div>
        <div ref={bone} className={`${styles.paint} ${styles.bone}`} aria-hidden="true">
          <Items painted />
          <span className={styles.menu}>Menu</span>
        </div>
        <div className={styles.real}>
          <Items />
          <button type="button" className={styles.menu} onClick={show} aria-expanded={open} aria-haspopup="dialog">
            Menu
          </button>
        </div>
      </nav>

      <dialog ref={dialog} className={styles.sheet} aria-label="Menu" onClose={() => setOpen(false)}>
        <div className={styles.sheetTop}>
          <Link href="/" aria-label={`${site.name}, home`} onClick={hide}>
            <Wordmark height={21} />
          </Link>
          <button type="button" onClick={hide}>
            Close
          </button>
        </div>
        <ul className={`wide ${styles.sheetLinks}`}>
          {navigation.map((n) => (
            <li key={n.href}>
              <Link href={n.href} onClick={hide}>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.sheetFoot}>
          <a href={`mailto:${site.email}`}>{site.email}</a>
          <Link href={cta.href} onClick={hide}>
            {cta.label} <Arrow />
          </Link>
        </div>
      </dialog>
    </header>
  );
}
