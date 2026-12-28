import { KeyboardFigure } from '@/components/KeyboardFigure';
import styles from './LiveKeyboard.module.css';

/** The first picture of VANTA's page: the light comes on, and then it is the visitor's. */
export function LiveKeyboard() {
  return (
    <figure className={styles.live}>
      <KeyboardFigure show="light" />
      <figcaption>
        <span className={styles.typed}>This is not a video. Your browser draws the keyboard live, so it can type along with you. Try it.</span>
        <span className={styles.touched}>This is not a video. Your browser draws the keyboard live. Tap its keys.</span>
        <span className={styles.calm}>VANTA K75 HE, rendered in Blender.</span>
      </figcaption>
    </figure>
  );
}
