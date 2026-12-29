'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Film, TALL } from '@/components/Film';
import { Heading } from '@/components/Heading';
import { fileNear } from '@/components/Picture';
import { reel } from '@/content/reel';
import styles from './Reel.module.css';

/** What a film shows at this moment, as a picture. */
function still(film: HTMLVideoElement): string {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [film.videoWidth, film.videoHeight];
  canvas.getContext('2d')!.drawImage(film, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.85);
}

interface Large {
  tall: boolean;
  /** the second at which it goes on */
  from: number;
  /** what is seen until it runs */
  poster: string;
}

/** The film, and a button that makes it large. It goes on where it was, in full quality, and round and round. */
export function ReelFilm({ className }: { className?: string }) {
  const player = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const small = useRef<HTMLVideoElement>(null);
  const [large, setLarge] = useState<Large>();
  /** the project that is seen now. Nothing until the film runs, and where it never does */
  const [seen, setSeen] = useState<string>();

  const look = (seconds: number) => {
    const s = small.current;
    // the length is not known in the first moment, and not while the cut for phones takes the place of the other one
    if (!s?.duration) return;
    const at = (reel.begins + seconds) % s.duration;
    const end = s.videoHeight > s.videoWidth ? reel.name.tall : reel.name.wide;
    setSeen(at >= end ? '' : reel.seen.findLast(([from]) => at >= from)![1]);
  };
  const jump = (to: number) => {
    const s = small.current;
    if (!s?.duration) return;
    s.currentTime = (to - reel.begins + s.duration) % s.duration;
  };

  const enlarge = () => {
    const tall = matchMedia(TALL).matches;
    const s = small.current;
    const runs = s && s.readyState > 1;
    setLarge({
      tall,
      from: runs ? (reel.begins + s.currentTime) % s.duration : reel.begins,
      poster: runs ? still(s) : fileNear(tall ? reel.posterTall : reel.poster, 1200, 'webp'),
    });
  };
  useEffect(() => {
    if (!large) return;
    player.current!.showModal();
    // not before the film is there: a player without a film forgets that it was asked to play
    const f = film.current!;
    f.currentTime = large.from;
    f.play().catch(() => {});
  }, [large]);

  return (
    <>
      <Film
        className={className}
        src={reel.loop}
        ratio={16 / 9}
        tall={{ src: reel.loopTall, poster: reel.posterTall, ratio: 9 / 14 }}
        poster={{ src: reel.poster, alt: reel.alt }}
        rest={Boolean(large)}
        handle={small}
        onTime={look}
        below={
          <ul className={styles.parts} aria-label="In this film">
            {reel.parts.map((p) => {
              const words = (
                <>
                  <strong>{p.name}</strong> <span>{p.kind}</span>
                </>
              );
              return (
                <li key={p.slug} data-seen={seen === p.slug ? '' : undefined}>
                  {seen === undefined ? (
                    <div>{words}</div>
                  ) : (
                    <button type="button" aria-current={seen === p.slug || undefined} onClick={() => jump(p.from)}>
                      {words}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        }
      >
        <Button main onClick={enlarge}>
          {reel.open}
        </Button>
      </Film>
      <dialog ref={player} className={styles.player} aria-label={reel.title} onClose={() => setLarge(undefined)}>
        {large && (
          <video ref={film} src={large.tall ? reel.filmTall : reel.film} poster={large.poster} controls loop playsInline>
            <track kind="captions" src={large.tall ? reel.descriptionTall : reel.description} srcLang="en" label="Description" />
          </video>
        )}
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
