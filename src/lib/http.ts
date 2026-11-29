// Utilidades das funções /api: origem permitida, JSON e limite por IP.

const ALLOWED_ORIGINS = new Set(['https://acesseocapital.com.br', 'https://www.acesseocapital.com.br']);
const VERCEL_ORIGIN = /^https:\/\/acesseocapital-site(-[a-z0-9-]+)?-acesse-o-capital\.vercel\.app$/;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

export const allowedOrigin = (origin: string | null) => !!origin && (ALLOWED_ORIGINS.has(origin) || VERCEL_ORIGIN.test(origin));

const buckets = new Map<string, Map<string, number[]>>();

/** Limite simples por IP dentro da mesma instância (melhor esforço). */
export function rateLimited(bucket: string, ip: string, max: number, windowMs = 10 * 60_000): boolean {
  const hits = buckets.get(bucket) ?? new Map<string, number[]>();
  buckets.set(bucket, hits);
  if (hits.size > 5_000) hits.clear();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > max;
}

export const clientIp = (request: Request, fallback?: string) =>
  request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || fallback || '?';

/** Lê JSON de até maxBytes; devolve objeto ou uma Response de erro. */
export async function readJson(request: Request, maxBytes = 8_000): Promise<Record<string, unknown> | Response> {
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) return json({ ok: false, error: 'envie JSON' }, 415);
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return json({ ok: false, error: 'muito grande' }, 413);
  const raw = await request.text();
  if (raw.length > maxBytes) return json({ ok: false, error: 'muito grande' }, 413);
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'corpo inválido' }, 400);
    return body as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'corpo inválido' }, 400);
  }
}
