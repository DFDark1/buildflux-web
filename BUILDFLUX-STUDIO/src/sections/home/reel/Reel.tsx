'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Film } from '@/components/Film';
import { Heading } from '@/components/Heading';
import { fileNear } from '@/components/Picture';
import { reel } from '@/content/reel';
import styles from './Reel.module.css';

/** The film, and a button that opens it large and from the beginning. */
export function ReelFilm({ className }: { className?: string }) {
  const player = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  const play = () => {
    setOpen(true);
    player.current?.showModal();
    const f = film.current!;
    f.currentTime = 0;
    f.play().catch(() => {});
  };
  const close = () => {
    film.current?.pause();
    setOpen(false);
  };
  return (
    <>
      <Film
        className={className}
        src={reel.loop}
        ratio={16 / 9}
        tall={{ src: reel.loopTall, poster: reel.posterTall, ratio: 9 / 14 }}
        poster={{ src: reel.poster, alt: reel.alt }}
        rest={open}
      >
        <Button main onClick={play}>
          {reel.open}
        </Button>
      </Film>
      <dialog ref={player} className={styles.player} aria-label={reel.title} onClose={close}>
        <video ref={film} src={open ? reel.film : undefined} controls playsInline poster={open ? fileNear(reel.poster, 1200, 'webp') : undefined}>
          <track kind="captions" src={reel.description} srcLang="en" label="Description" />
        </video>
        <Button onClick={() => player.current?.close()}>Close</Button>
      </dialog>
    </>
  );
}

export function Reel() {
  return (
    <section id="reel" className={styles.section} data-scheme="light" aria-labelledby="reel-title">
      <Heading id="reel-title" title={reel.title}>
        {reel.text}
      </Heading>
      <ReelFilm className={styles.film} />
    </section>
  );
}
