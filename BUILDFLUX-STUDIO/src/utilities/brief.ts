/** The project brief: what it holds, when it is complete, and how it reads as an email. No DOM in here. */
import { inquiry } from '@/content/inquiry';

export interface Brief {
  services: string[];
  description: string;
  name: string;
  email: string;
  company: string;
  website: string;
  budget: string;
  budgetUnsure: boolean;
  timeframe: string;
  references: string;
}

export type Field = 'services' | 'description' | 'name' | 'email' | 'website';
export type Errors = Partial<Record<Field, string>>;

export const emptyBrief: Brief = {
  services: [], description: '', name: '', email: '', company: '', website: '', budget: '', budgetUnsure: false, timeframe: '', references: '',
};

/** The order fields appear on the page, so the first problem is the first one a visitor meets. */
export const FIELD_ORDER: Field[] = ['services', 'description', 'name', 'email', 'website'];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;
const LINK = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}([/?#]\S*)?$/i;

export function checkField(b: Brief, field: Field): string | undefined {
  switch (field) {
    case 'services':
      return b.services.length ? undefined : 'Choose at least one. “Something else” is fine.';
    case 'description': {
      const n = b.description.trim().length;
      if (!n) return 'Tell us about the project. Two sentences are enough.';
      return n < 20 ? 'A little more, please. What is the product, and what should people see?' : undefined;
    }
    case 'name':
      return b.name.trim() ? undefined : 'Add your name so we know who we are writing to.';
    case 'email': {
      const e = b.email.trim();
      if (!e) return 'Add your email address. It is the only way we can answer.';
      if (!e.includes('@')) return 'This address is missing an @.';
      return EMAIL.test(e) ? undefined : 'Check the part after the @. It should look like company.com.';
    }
    case 'website': {
      const w = b.website.trim();
      return !w || LINK.test(w) ? undefined : 'This does not look like a web address. Leave it empty if there is none yet.';
    }
  }
}

export function checkBrief(b: Brief): Errors {
  const errors: Errors = {};
  for (const f of FIELD_ORDER) {
    const e = checkField(b, f);
    if (e) errors[f] = e;
  }
  return errors;
}

/** Share of the required parts that are done, 0 to 1. */
export function progress(b: Brief): number {
  const need: Field[] = ['services', 'description', 'name', 'email'];
  return need.filter((f) => !checkField(b, f)).length / need.length;
}

export const serviceLabels = (b: Brief) => inquiry.services.filter((s) => b.services.includes(s.id)).map((s) => s.label);

/** The optional lines that were filled in, in reading order. */
export function details(b: Brief): { term: string; detail: string }[] {
  return [
    { term: 'Company', detail: b.company.trim() },
    { term: 'Current website', detail: b.website.trim() },
    { term: 'Budget', detail: b.budgetUnsure ? inquiry.unsure : b.budget.trim() },
    { term: 'Timeframe', detail: b.timeframe.trim() },
    { term: 'References', detail: b.references.trim() },
  ].filter((d) => d.detail);
}

export function subjectOf(b: Brief): string {
  const who = b.company.trim() || b.name.trim();
  return `Project brief${who ? ` from ${who}` : ''}: ${serviceLabels(b).join(', ')}`;
}

export function textOf(b: Brief): string {
  const lines = [
    'PROJECT BRIEF',
    '',
    `Needed: ${serviceLabels(b).join(', ')}`,
    '',
    b.description.trim(),
    '',
    ...details(b).flatMap(({ term, detail }) => (detail.includes('\n') ? [`${term}:`, detail] : [`${term}: ${detail}`])),
    '',
    `Name: ${b.name.trim()}`,
    `Email: ${b.email.trim()}`,
  ];
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

/** Some email applications cut long links off. Beyond this length the brief travels by clipboard instead. */
export const LINK_LIMIT = 1900;

export function mailOf(b: Brief): { href: string; paste: boolean } {
  const make = (body: string) => `mailto:${inquiry.to}?subject=${encodeURIComponent(subjectOf(b))}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
  const href = make(textOf(b));
  if (href.length <= LINK_LIMIT) return { href, paste: false };
  return { href: make('(Paste the brief here. It has been copied for you.)\n\n'), paste: true };
}
