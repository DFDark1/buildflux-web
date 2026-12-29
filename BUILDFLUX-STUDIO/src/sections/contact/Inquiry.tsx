'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { inquiry } from '@/content/inquiry';
import { FIELD_ORDER, checkBrief, checkField, emptyBrief, mailOf, textOf, type Brief, type Errors, type Field } from '@/utilities/brief';
import { Sheet } from './Sheet';
import styles from './Inquiry.module.css';

const DRAFT = 'buildflux-brief';

type State =
  | { at: 'writing' }
  | { at: 'sending' }
  /** the email application was asked to open. Nothing has been sent from here */
  | { at: 'handed over'; paste: boolean; copied: boolean }
  /** only ever set by a positive answer from the server */
  | { at: 'received' }
  | { at: 'failed' };

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers and pages without clipboard permission
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

function Row({ label, hint, error, children, wide = false }: { label: string; hint?: string; error?: string; wide?: boolean; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode }) {
  const id = useId();
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={styles.row} data-wide={wide || undefined} data-error={error ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {children({ id, 'aria-describedby': notes || undefined, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** What already stands in the fields: with a slow connection, writing starts before the page is alive. */
function typed(form: HTMLFormElement): Partial<Brief> {
  const data = new FormData(form);
  const words = (['description', 'name', 'email', 'company', 'website', 'budget', 'timeframe', 'references'] as const)
    .map((key) => [key, String(data.get(key) ?? '')] as const)
    .filter(([, value]) => value);
  return { ...Object.fromEntries(words), services: data.getAll('services').map(String) };
}

/** Reads ?service=…, which links on the services section carry. */
function Asked({ onAsk }: { onAsk: (service: string) => void }) {
  const asked = inquiry.fromSection[useSearchParams().get('service') ?? ''];
  // Layout effects here and below: ordinary ones only run once the page transition is over,
  // and by then somebody may have started to write.
  useLayoutEffect(() => {
    if (asked) onAsk(asked);
  }, [asked, onAsk]);
  return null;
}

export function Inquiry() {
  const [brief, setBrief] = useState<Brief>(emptyBrief);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<State>({ at: 'writing' });
  const [copied, setCopied] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);
  const busy = useRef(false);

  // A draft survives a reload and a wrong turn, in this tab only.
  useLayoutEffect(() => {
    let draft = emptyBrief;
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as Partial<Brief> | null;
      if (saved) draft = { ...emptyBrief, ...saved };
    } catch {}
    const now = typed(form.current!);
    loaded.current = true;
    setBrief((b) => ({ ...draft, ...now, services: [...new Set([...draft.services, ...now.services!, ...b.services])] }));
  }, []);
  const ask = useCallback((service: string) => setBrief((b) => (b.services.includes(service) ? b : { ...b, services: [...b.services, service] })), []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      sessionStorage.setItem(DRAFT, JSON.stringify(brief));
    } catch {}
  }, [brief]);

  const change = <K extends keyof Brief>(key: K, value: Brief[K]) => {
    const next = { ...brief, [key]: value };
    setBrief(next);
    setCopied(false);
    if (state.at === 'handed over' || state.at === 'failed') setState({ at: 'writing' });
    // once a problem has been pointed out, it goes away as soon as it is solved
    if (tried || errors[key as Field]) setErrors((e) => ({ ...e, [key]: checkField(next, key as Field) }));
  };
  const leave = (field: Field) => {
    if (brief[field].length) setErrors((e) => ({ ...e, [field]: checkField(brief, field) }));
  };

  const complete = useCallback(() => {
    const found = checkBrief(brief);
    setTried(true);
    setErrors(found);
    const first = FIELD_ORDER.find((f) => found[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    return !first;
  }, [brief]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy.current || state.at === 'received' || !complete()) return;
    busy.current = true;
    if (inquiry.mode === 'server') {
      setState({ at: 'sending' });
      const nickname = new FormData(e.currentTarget as HTMLFormElement).get('nickname');
      const answer = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...brief, nickname }),
      })
        .then((r) => r.json() as Promise<{ ok: boolean }>)
        .catch(() => ({ ok: false }));
      setState({ at: answer.ok ? 'received' : 'failed' });
      if (answer.ok) sessionStorage.removeItem(DRAFT);
      busy.current = false;
    } else {
      const { href, paste } = mailOf(brief);
      const done = paste ? await copy(textOf(brief)) : false;
      setState({ at: 'handed over', paste, copied: done });
      location.href = href;
      // a second click in the same moment must not open a second email
      setTimeout(() => (busy.current = false), 1800);
    }
    requestAnimationFrame(() => outcome.current?.focus());
  };

  const copyBrief = async () => {
    if (!complete()) return;
    setCopied(await copy(textOf(brief)));
  };

  const text = (key: 'name' | 'email' | 'company' | 'website' | 'budget' | 'timeframe') => ({
    name: key,
    value: brief[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change(key, e.target.value),
  });
  const server = inquiry.mode === 'server';

  return (
    <div className={styles.page} data-scheme="light">
      <Suspense fallback={null}>
        <Asked onAsk={ask} />
      </Suspense>
      <header className={styles.head}>
        <h1 className="wide">{inquiry.title}</h1>
        <div>
          {inquiry.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </header>

      <div className={styles.desk}>
        <form ref={form} onSubmit={submit} noValidate className={styles.form} aria-label="Project brief">
          <fieldset className={styles.services} data-error={errors.services ? '' : undefined} aria-describedby={errors.services ? 'services-error' : undefined}>
            <legend>What do you need?</legend>
            <p className={styles.hint}>Choose as many as you like.</p>
            <div>
              {inquiry.services.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    name="services"
                    value={s.id}
                    checked={brief.services.includes(s.id)}
                    aria-invalid={errors.services ? true : undefined}
                    onChange={(e) => change('services', e.target.checked ? [...brief.services, s.id] : brief.services.filter((x) => x !== s.id))}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </div>
            {errors.services && (
              <p id="services-error" className={styles.error}>
                {errors.services}
              </p>
            )}
          </fieldset>

          <Row wide label="What are you building?" hint="The product, who it is for, and what you want people to see." error={errors.description}>
            {(p) => (
              <textarea {...p} name="description" rows={6} required value={brief.description} onChange={(e) => change('description', e.target.value)} onBlur={() => leave('description')} />
            )}
          </Row>
          <Row label="Your name" error={errors.name}>
            {(p) => <input {...p} {...text('name')} type="text" autoComplete="name" required onBlur={() => leave('name')} />}
          </Row>
          <Row label="Business email" error={errors.email}>
            {(p) => <input {...p} {...text('email')} type="email" inputMode="email" autoComplete="email" spellCheck={false} required onBlur={() => leave('email')} />}
          </Row>

          <fieldset className={styles.more}>
            <legend>If you know it already</legend>
            <p className={styles.hint}>All of this is optional.</p>
            <div>
              <Row label="Company">{(p) => <input {...p} {...text('company')} type="text" autoComplete="organization" />}</Row>
              <Row label="Current website" error={errors.website}>
                {(p) => <input {...p} {...text('website')} type="text" inputMode="url" autoComplete="url" spellCheck={false} onBlur={() => leave('website')} />}
              </Row>
              <div className={styles.budget}>
                <Row label="Approximate budget" hint="A range is fine.">
                  {(p) => <input {...p} {...text('budget')} value={brief.budgetUnsure ? '' : brief.budget} disabled={brief.budgetUnsure} type="text" />}
                </Row>
                <label className={styles.check}>
                  <input type="checkbox" name="budgetUnsure" checked={brief.budgetUnsure} onChange={(e) => change('budgetUnsure', e.target.checked)} />
                  <span>I’m not sure yet</span>
                </label>
              </div>
              <Row label="When you need it" hint="A date, a season, or no rush.">
                {(p) => <input {...p} {...text('timeframe')} type="text" />}
              </Row>
              <Row wide label="Links to things you like" hint="One per line.">
                {(p) => <textarea {...p} name="references" rows={3} spellCheck={false} value={brief.references} onChange={(e) => change('references', e.target.value)} />}
              </Row>
            </div>
          </fieldset>

          <p className={styles.trap} aria-hidden="true">
            <label>
              Nickname <input name="nickname" type="text" tabIndex={-1} autoComplete="off" />
            </label>
          </p>

          <div className={styles.send}>
            <button type="submit" className={`wide ${styles.submit}`} disabled={state.at === 'sending' || state.at === 'received'} aria-describedby="send-note">
              {server ? (state.at === 'sending' ? 'Sending…' : 'Send the brief') : state.at === 'handed over' ? 'Open it again' : 'Open in my email app'}
            </button>
            <button type="button" className={styles.copy} onClick={copyBrief}>
              {copied ? 'Copied' : 'Copy the brief'}
            </button>
            <p id="send-note">
              {server ? (
                <>The brief goes straight to the inbox.</>
              ) : (
                <>
                  This opens a new email with your brief in it. <strong>Nothing is sent until you press send there.</strong>
                </>
              )}{' '}
              You can also write to <a href={`mailto:${inquiry.to}`}>{inquiry.to}</a>.
            </p>
          </div>

          <div ref={outcome} tabIndex={-1} role="status" className={styles.outcome} data-at={state.at}>
            {state.at === 'handed over' && (
              <>
                <h2>Your email app should be open now.</h2>
                <p>
                  {state.paste
                    ? state.copied
                      ? 'Your brief is long, so it has been copied. Paste it into the email and press send.'
                      : 'Your brief is too long for some email apps. Copy it with the button above, paste it into the email and press send.'
                    : 'The brief is already in the email. Press send there and it is on its way.'}{' '}
                  Nothing has been sent from this page.
                </p>
                <p>
                  Did nothing open? Copy the brief and send it to <a href={`mailto:${inquiry.to}`}>{inquiry.to}</a> from wherever you write email.
                </p>
              </>
            )}
            {state.at === 'received' && (
              <>
                <h2>Your brief has arrived.</h2>
                <p>The answer comes by email to {brief.email}.</p>
              </>
            )}
            {state.at === 'failed' && (
              <>
                <h2>The brief was not delivered.</h2>
                <p>
                  Everything you wrote is still here. Try again, or <a href={mailOf(brief).href}>open it in your email app</a> instead.
                </p>
              </>
            )}
          </div>
          <p role="status" className="sr-only">
            {copied ? 'The brief is on your clipboard.' : ''}
          </p>
        </form>

        <div className={styles.side}>
          <section className={styles.next} aria-labelledby="next-title">
            <h2 id="next-title">{inquiry.next.title}</h2>
            <ol>
              {inquiry.next.steps.map((s) => (
                <li key={s.title}>
                  <strong>{s.title}</strong> {s.text}
                </li>
              ))}
            </ol>
          </section>
          <Sheet brief={brief} />
        </div>
      </div>
    </div>
  );
}
