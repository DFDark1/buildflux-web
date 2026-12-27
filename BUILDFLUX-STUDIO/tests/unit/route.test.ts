import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/inquiry/route';
import { site } from '@/content/site';

/** Fictional, and never sent anywhere: fetch is replaced in every test. */
const brief = { services: ['animation', 'made-up'], description: 'A lamp that folds flat.\nFor people who travel.', name: 'Sam Sample', email: 'sam@example.com' };

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request('http://studio.test/api/inquiry', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { host: 'studio.test', ...headers } }));
const configured = (answer: () => Promise<Response>) => {
  vi.stubEnv('INQUIRY_WEBHOOK_URL', 'https://hook.example.com/brief');
  vi.stubEnv('INQUIRY_WEBHOOK_TOKEN', 'not-a-real-token');
  const sent = vi.fn(answer);
  vi.stubGlobal('fetch', sent);
  return sent as unknown as { mock: { calls: [string, RequestInit][] } };
};
const fine = () => Promise.resolve(new Response('ok'));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('the optional server delivery', () => {
  it('is off unless somebody sets it up', async () => {
    const sent = vi.fn(fine);
    vi.stubGlobal('fetch', sent);
    vi.stubEnv('INQUIRY_WEBHOOK_URL', '');
    const r = await post(brief);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false, reason: 'not-configured' });
    expect(sent).not.toHaveBeenCalled();
  });
  it('forwards a complete brief to the configured inbox', async () => {
    const sent = configured(fine);
    expect((await post(brief, { origin: 'http://studio.test' })).status).toBe(200);
    const [url, init] = sent.mock.calls[0]!;
    const body = JSON.parse(String(init.body)) as Record<string, unknown> & { brief: typeof brief };
    expect(url).toBe('https://hook.example.com/brief');
    expect(body.to).toBe(site.email);
    expect(body.replyTo).toBe('sam@example.com');
    expect(body.text).toContain('For people who travel.');
    // only services that exist
    expect(body.brief.services).toEqual(['animation']);
  });
  it('says so when delivery fails, instead of pretending', async () => {
    configured(() => Promise.reject(new Error('offline')));
    expect((await post(brief)).status).toBe(502);
    configured(() => Promise.resolve(new Response('no', { status: 500 })));
    expect(await (await post(brief)).json()).toEqual({ ok: false, reason: 'delivery' });
  });
  it.each([
    ['another site', 403, brief, { origin: 'https://elsewhere.example' }],
    ['a page without an address', 403, brief, { origin: 'null' }],
    ['something unreadable', 400, '{', {}],
    ['a missing address', 422, { ...brief, email: '' }, {}],
    ['only unknown services', 422, { ...brief, services: ['made-up'] }, {}],
    ['far too much text', 413, { ...brief, description: 'x'.repeat(40_000) }, {}],
  ])('refuses %s', async (_, status, body, headers) => {
    const sent = configured(fine);
    expect((await post(body, headers as Record<string, string>)).status).toBe(status);
    expect(sent.mock.calls).toHaveLength(0);
  });
  it('lets robots believe they succeeded, and forwards nothing', async () => {
    const sent = configured(fine);
    expect((await post({ ...brief, nickname: 'x' })).status).toBe(200);
    expect(sent.mock.calls).toHaveLength(0);
  });
  it('does not let a line break into the subject or the reply address', async () => {
    const sent = configured(fine);
    expect((await post({ ...brief, name: 'Sam\r\nBcc: other@example.com' })).status).toBe(200);
    const body = JSON.parse(String(sent.mock.calls[0]![1].body)) as { subject: string };
    expect(body.subject).not.toMatch(/[\r\n]/);
    expect((await post({ ...brief, email: 'sam@example.com\nBcc: other@example.com' })).status).toBe(422);
  });
});
