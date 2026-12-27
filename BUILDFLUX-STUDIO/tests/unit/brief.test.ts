import { describe, expect, it } from 'vitest';
import { site } from '@/content/site';
import { LINK_LIMIT, checkBrief, checkField, emptyBrief, mailOf, progress, subjectOf, textOf, type Brief } from '@/utilities/brief';

/** Fictional, like everything in these tests. */
const brief: Brief = {
  ...emptyBrief,
  services: ['animation', 'interactive'],
  description: 'A pocket-size field recorder with a machined body & a single dial.\nWe launch in autumn.',
  name: 'Robin Example',
  email: 'robin@example.com',
  company: 'Example Audio',
  budgetUnsure: true,
  timeframe: 'September',
};

describe('what has to be filled in', () => {
  it('asks for four things and nothing else', () => {
    expect(Object.keys(checkBrief(emptyBrief)).sort()).toEqual(['description', 'email', 'name', 'services']);
    expect(checkBrief(brief)).toEqual({});
  });
  it.each(['robin', 'robin@', 'robin@example', '@example.com', 'robin @example.com', 'robin@example.c'])('does not accept %s as an address', (email) => {
    expect(checkField({ ...brief, email }, 'email')).toBeTruthy();
  });
  it.each(['robin@example.com', 'r.o+bin@mail.example.co.uk', 'ROBIN@EXAMPLE.STUDIO'])('accepts %s', (email) => {
    expect(checkField({ ...brief, email }, 'email')).toBeUndefined();
  });
  it('is relaxed about web addresses, and does not need one', () => {
    for (const website of ['', 'example.com', 'https://www.example.com/shop?a=1', 'shop.example.co']) expect(checkField({ ...brief, website }, 'website')).toBeUndefined();
    for (const website of ['not yet', 'example', 'http://']) expect(checkField({ ...brief, website }, 'website')).toBeTruthy();
  });
  it('counts progress for the letterhead', () => {
    expect(progress(emptyBrief)).toBe(0);
    expect(progress({ ...emptyBrief, services: ['other'], name: 'Robin' })).toBe(0.5);
    expect(progress(brief)).toBe(1);
  });
});

describe('the email', () => {
  it('is addressed to the one configured inbox', () => {
    expect(mailOf(brief).href.startsWith(`mailto:${site.email}?subject=`)).toBe(true);
  });
  it('survives the trip through a link unchanged', () => {
    const url = new URL(mailOf(brief).href);
    expect(url.searchParams.get('body')!.replace(/\r\n/g, '\n')).toBe(textOf(brief));
    expect(url.searchParams.get('subject')).toBe(subjectOf(brief));
  });
  it('contains what was written and leaves out what was not', () => {
    const text = textOf(brief);
    expect(text).toContain('Needed: Interactive 3D experience, Product animation');
    expect(text).toContain('machined body & a single dial.\nWe launch in autumn.');
    expect(text).toContain('Budget: Not sure yet');
    expect(text).not.toContain('Current website');
    expect(text).not.toMatch(/undefined|null|\n{3}/);
  });
  it('hands long briefs over by clipboard, because some email apps cut links', () => {
    const long = mailOf({ ...brief, description: 'Long story. '.repeat(400) });
    expect(long.paste).toBe(true);
    expect(long.href.length).toBeLessThan(LINK_LIMIT);
    expect(decodeURIComponent(long.href)).toContain('Paste the brief here');
  });
});
