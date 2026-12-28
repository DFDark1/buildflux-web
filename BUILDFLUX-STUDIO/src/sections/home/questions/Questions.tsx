import { Heading } from '@/components/Heading';
import { questions } from '@/content/questions';
import styles from './Questions.module.css';

/** Every answer is open. Somebody who has a question should not have to look for the answer. */
export function Questions() {
  return (
    <section id="questions" className={styles.section} data-scheme="light" aria-labelledby="questions-title">
      <Heading id="questions-title" title={questions.title}>
        {questions.text}
      </Heading>
      <dl className={styles.list}>
        {questions.list.map((q) => (
          <div key={q.ask}>
            <dt>{q.ask}</dt>
            <dd>{q.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
