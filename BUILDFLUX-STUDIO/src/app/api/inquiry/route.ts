/**
 * Optional delivery of briefs without the visitor's email application.
 *
 * Off by default. It forwards a brief to INQUIRY_WEBHOOK_URL when that is set, and answers 503 when
 * it is not, so the page can never claim that something was sent when nothing was.
 * Nothing is stored and nothing is logged here.
 */
import { inquiry } from '@/content/inquiry';
import { checkBrief, emptyBrief, subjectOf, textOf, type Brief } from '@/utilities/brief';

/** Characters. Longer than any brief needs to be; the page then offers email instead. */
const LIMIT = 32_000;

const say = (status: number, body: { ok: boolean; reason?: string }) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function parse(data: unknown): Brief | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const text = (k: keyof Brief) => (typeof d[k] === 'string' ? (d[k] as string) : '');
  // these end up in a subject and in a reply-to, where a line break would start a new header
  const line = (k: keyof Brief) => text(k).replace(/[\r\n]+/g, ' ').trim();
  const known = new Set<string>(inquiry.services.map((s) => s.id));
  return {
    ...emptyBrief,
    services: Array.isArray(d.services) ? [...new Set(d.services.filter((s): s is string => typeof s === 'string' && known.has(s)))] : [],
    description: text('description'),
    name: line('name'),
    email: line('email'),
    company: line('company'),
    website: line('website'),
    budget: line('budget'),
    budgetUnsure: d.budgetUnsure === true,
    timeframe: line('timeframe'),
    references: text('references'),
  };
}

export async function POST(request: Request) {
  const target = process.env.INQUIRY_WEBHOOK_URL;
  if (!target) return say(503, { ok: false, reason: 'not-configured' });

  // browsers always say where a request like this comes from. "null" is a page without an address
  const origin = request.headers.get('origin');
  if (origin && !(URL.canParse(origin) && new URL(origin).host === request.headers.get('host'))) return say(403, { ok: false, reason: 'origin' });

  if (Number(request.headers.get('content-length') ?? 0) > LIMIT * 4) return say(413, { ok: false, reason: 'too-long' });
  const body = await request.text().catch(() => '');
  if (body.length > LIMIT) return say(413, { ok: false, reason: 'too-long' });
  let data: unknown = null;
  try {
    data = JSON.parse(body);
  } catch {}
  const brief = parse(data);
  if (!brief) return say(400, { ok: false, reason: 'unreadable' });

  // a field people never see. Whatever fills it in is told that all is well
  if ((data as { nickname?: unknown }).nickname) return say(200, { ok: true });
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
