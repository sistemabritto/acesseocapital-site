import type { APIRoute } from 'astro';
import { validateLead } from '../../lib/lead.mjs';

// Roda como função na Vercel: recebe o /simule e cria o lead no CRM da Jéssica
// (formulário público "simule", que cria contato + card no funil "Simulação de crédito").
export const prerender = false;

// Destino fixo: só aceita o formulário público do CRM dela, em HTTPS.
const DEFAULT_CRM_URL = 'https://crm.acesseocapital.com.br/public/api/v1/forms/simule/submissions';
const CRM_FORM_URL = (() => {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const configured = env.CRM_FORM_URL ?? DEFAULT_CRM_URL;
  try {
    const url = new URL(configured);
    const ok = url.protocol === 'https:' && url.hostname === 'crm.acesseocapital.com.br' &&
      url.pathname.startsWith('/public/api/v1/forms/');
    return ok ? url.toString() : DEFAULT_CRM_URL;
  } catch {
    return DEFAULT_CRM_URL;
  }
})();

// Origens do navegador aceitas: o domínio e os deploys deste projeto na Vercel.
const ALLOWED_ORIGINS = new Set(['https://acesseocapital.com.br', 'https://www.acesseocapital.com.br']);
const VERCEL_ORIGIN = /^https:\/\/acesseocapital-site(-[a-z0-9-]+)?-acesse-o-capital\.vercel\.app$/;

const MAX_BODY_BYTES = 8_000;

// Limite por IP dentro da mesma instância da função (melhor esforço; o CRM tem a isca e a validação).
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 8;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

const allowedOrigin = (origin: string | null) => !!origin && (ALLOWED_ORIGINS.has(origin) || VERCEL_ORIGIN.test(origin));

function rateLimited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_HITS;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!allowedOrigin(request.headers.get('origin'))) return json({ ok: false, error: 'origem não permitida' }, 403);
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ ok: false, error: 'envie JSON' }, 415);
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return json({ ok: false, error: 'muito grande' }, 413);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json({ ok: false, error: 'muito grande' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'corpo inválido' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'corpo inválido' }, 400);
  const fields = body as Record<string, unknown>;

  // Campo isca: pessoas não veem, robôs preenchem. Descarta sem avisar.
  if (typeof fields._hp_url === 'string' && fields._hp_url.trim() !== '') return json({ ok: true });

  const ip = request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || '?';
  if (rateLimited(ip)) return json({ ok: false, error: 'Muitas tentativas. Tente de novo em alguns minutos.' }, 429);

  const result = validateLead(fields);
  if (!result.ok) return json({ ok: false, errors: result.errors }, 422);

  try {
    const response = await fetch(CRM_FORM_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ submission: result.data }),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // Só o status: o corpo pode trazer dados da pessoa.
      console.error('CRM recusou o lead', response.status);
      return json({ ok: false, error: 'Não conseguimos registrar agora. Tente de novo.' }, 502);
    }
  } catch (error) {
    console.error('CRM indisponível', (error as Error)?.name ?? 'erro');
    return json({ ok: false, error: 'Não conseguimos registrar agora. Tente de novo.' }, 502);
  }

  return json({ ok: true });
};
