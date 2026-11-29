import type { APIRoute } from 'astro';
import { validateLead } from '../../lib/lead.mjs';

// Roda como função na Vercel: recebe o /simule e cria o lead no CRM da Jéssica
// (formulário público "simule", que cria contato + card no funil "Simulação de crédito").
export const prerender = false;

const CRM_FORM_URL =
  process.env.CRM_FORM_URL ?? 'https://crm.acesseocapital.com.br/public/api/v1/forms/simule/submissions';
const ALLOWED_HOSTS = new Set(['acesseocapital.com.br', 'www.acesseocapital.com.br']);

// Limite simples por IP dentro da mesma instância da função (melhor esforço).
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 5;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function allowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const host = new URL(origin).hostname;
    return ALLOWED_HOSTS.has(host) || host.endsWith('.vercel.app') || host === 'localhost';
  } catch {
    return false;
  }
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_HITS;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!allowedOrigin(request)) return json({ ok: false, error: 'origem não permitida' }, 403);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'corpo inválido' }, 400);
  }

  // Campo isca: pessoas não veem, robôs preenchem. Responde como sucesso e descarta.
  if (typeof body._hp_url === 'string' && body._hp_url.trim() !== '') return json({ ok: true });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || 'desconhecido';
  if (rateLimited(ip)) return json({ ok: false, error: 'Muitas tentativas. Tente de novo em alguns minutos.' }, 429);

  const result = validateLead(body);
  if (!result.ok) return json({ ok: false, errors: result.errors }, 422);

  try {
    const response = await fetch(CRM_FORM_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ submission: result.data }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error('CRM recusou o lead', response.status, (await response.text()).slice(0, 300));
      return json({ ok: false, error: 'Não conseguimos registrar agora. Tente de novo.' }, 502);
    }
  } catch (error) {
    console.error('CRM indisponível', error);
    return json({ ok: false, error: 'Não conseguimos registrar agora. Tente de novo.' }, 502);
  }

  return json({ ok: true });
};
