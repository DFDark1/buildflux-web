import { Picture } from '@/components/Picture';
import styles from './Margin.module.css';

export function Phones() {
  return (
    <section className={styles.phones} aria-label="MARGIN on a phone">
      <Picture src="margin/ui-mobile-hero" sizes="(max-width: 699px) 60vw, 26vw" alt="The home page on a phone: headline, sculpture and the first comment in one column." />
      <Picture src="margin/ui-mobile-compare" sizes="(max-width: 699px) 60vw, 26vw" alt="The version comparison on a phone, with the dividing line running through headline and artwork." />
      <Picture src="margin/ui-mobile-comments" sizes="(max-width: 699px) 60vw, 26vw" alt="The application on a phone: artwork above, comments in a sheet below." />
    </section>
  );
}
