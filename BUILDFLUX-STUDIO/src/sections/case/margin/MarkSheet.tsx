import styles from './Margin.module.css';

const PIN = 'M23.5 0A13.5 13.5 0 0 1 37 13.5 13.5 13.5 0 0 1 23.5 27H10V13.5A13.5 13.5 0 0 1 23.5 0Z';

/** MARGIN's mark, and the one shape everything else in the interface is cut from. */
export function MarkSheet() {
  return (
    <section className={styles.sheet} data-after-text aria-label="The MARGIN mark">
      <div className={styles.sheetMark}>
        <svg viewBox="0 0 37 40" role="img" aria-label="The MARGIN symbol: a bracket the shape of a page margin with a comment pin in its corner.">
          <path d="M0 0h6v31h31v9H0z" fill="#304dff" />
          <path d={PIN} fill="#111114" />
        </svg>
      </div>
      <div className={styles.sheetPin}>
        <svg viewBox="10 0 27 27" aria-hidden="true">
          <path d={PIN} fill="#111114" />
        </svg>
      </div>
      <div className={styles.sheetRule}>
        <div aria-hidden="true">
          <span className={styles.sampleCard}>
            <b>Mara Lindqvist</b>Like this.
          </span>
          <span className={styles.sampleButton}>Try the demo</span>
          <span className={styles.samplePin}>2</span>
        </div>
        <p>The card, the button and the pin share three round corners and a sharp one.</p>
      </div>
    </section>
  );
}
