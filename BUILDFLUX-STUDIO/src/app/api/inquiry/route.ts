import { inquiry } from '@/content/inquiry';
import { checkBrief, emptyBrief, subjectOf, textOf, type Brief } from '@/utilities/brief';

/**
 * Optional delivery of briefs without the visitor's email application.
 *
 * Off by default. It forwards a brief to INQUIRY_WEBHOOK_URL when that is set, and answers 503 when
 * it is not, so the page can never claim that something was sent when nothing was.
 */
const say = (status: number, body: { ok: boolean; reason?: string }) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function parse(data: unknown): Brief | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const text = (k: keyof Brief, max: number) => (typeof d[k] === 'string' ? (d[k] as string).slice(0, max) : '');
  const known = new Set<string>(inquiry.services.map((s) => s.id));
  return {
    ...emptyBrief,
    services: Array.isArray(d.services) ? d.services.filter((s): s is string => typeof s === 'string' && known.has(s)) : [],
    description: text('description', 8000),
    // one line each: these two end up in a subject and a reply-to
    name: text('name', 200).replace(/[\r\n]+/g, ' '),
    email: text('email', 254).replace(/[\r\n]+/g, ''),
    company: text('company', 200).replace(/[\r\n]+/g, ' '),
    website: text('website', 400),
    budget: text('budget', 200),
    budgetUnsure: d.budgetUnsure === true,
    timeframe: text('timeframe', 200),
    references: text('references', 3000),
  };
}

export async function POST(request: Request) {
  const target = process.env.INQUIRY_WEBHOOK_URL;
  if (!target) return say(503, { ok: false, reason: 'not-configured' });

  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host')) return say(403, { ok: false, reason: 'origin' });
  if (Number(request.headers.get('content-length') ?? 0) > 32_000) return say(413, { ok: false, reason: 'too-long' });

  const data = await request.json().catch(() => null);
  const brief = parse(data);
  if (!brief) return say(400, { ok: false, reason: 'unreadable' });
  // a field people never see. Whatever fills it in is told that all is well
  if (typeof (data as { nickname?: unknown }).nickname === 'string' && (data as { nickname: string }).nickname) return say(200, { ok: true });
  if (Object.keys(checkBrief(brief)).length) return say(422, { ok: false, reason: 'incomplete' });

  const token = process.env.INQUIRY_WEBHOOK_TOKEN;
  const answer = await fetch(target, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify({ to: inquiry.to, replyTo: brief.email, subject: subjectOf(brief), text: textOf(brief), brief }),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  return answer?.ok ? say(200, { ok: true }) : say(502, { ok: false, reason: 'delivery' });
}
