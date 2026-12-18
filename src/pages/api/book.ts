import type { APIRoute } from 'astro';
import { BLACK_NOVEMBER_DATE, CAL_EVENT_SLUG, CAL_USERNAME, TIME_ZONE, dateInCalendar } from '../../lib/cal';
import { allowedOrigin, clientIp, json, rateLimited, readJson } from '../../lib/http';
import { normalizePhoneBR } from '../../lib/lead.mjs';
import { guestNote, parseGuest } from '../../lib/guest.mjs';

// Marca a conversa na agenda da Jéssica (API pública de reservas do Cal.com),
// sempre com Google Meet.
export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!allowedOrigin(request.headers.get('origin'))) return json({ ok: false, error: 'origem não permitida' }, 403);
  if (rateLimited('book', clientIp(request, clientAddress), 6)) {
    return json({ ok: false, error: 'Muitas tentativas. Tente de novo em alguns minutos.' }, 429);
  }
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const errors: Record<string, string> = {};
  const start = typeof body.start === 'string' ? body.start : '';
  const startMs = Date.parse(start);
  if (!start || Number.isNaN(startMs) || startMs < Date.now()) errors.start = 'Escolha um horário.';
  if (!errors.start && body.plantao === true && dateInCalendar(new Date(startMs)) !== BLACK_NOVEMBER_DATE) {
    return json({ ok: false, error: 'O plantão da Black November acontece apenas em 30/11.' }, 422);
  }
  const nome = text(body.nome, 120);
  if (nome.length < 2 || !/\p{L}/u.test(nome)) errors.nome = 'Informe seu nome.';
  const email = (typeof body.email === 'string' ? body.email.trim().toLowerCase() : '');
  if (email.length > 160 || !EMAIL_RE.test(email)) errors.email = 'Informe um e-mail válido.';
  const whatsapp = normalizePhoneBR(typeof body.whatsapp === 'string' ? body.whatsapp : '');
  if (!whatsapp) errors.whatsapp = 'Informe um WhatsApp com DDD.';
  const { guest, errors: guestErrors } = parseGuest(body.convidado, email);
  Object.assign(errors, guestErrors);
  if (Object.keys(errors).length) return json({ ok: false, errors }, 422);
  // A linha do convidado vem primeiro, para a Jéssica ver logo.
  const notes = [guestNote(guest), text(body.notes, 1_000)].filter(Boolean).join('\n');

  try {
    const response = await fetch('https://api.cal.com/v2/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cal-api-version': '2024-08-13' },
      body: JSON.stringify({
        start: new Date(startMs).toISOString(),
        eventTypeSlug: CAL_EVENT_SLUG,
        username: CAL_USERNAME,
        location: { type: 'integration', integration: 'google-meet' },
        attendee: { name: nome, email, timeZone: TIME_ZONE, phoneNumber: whatsapp, language: 'pt' },
        // Sem `guests`: o convidado não recebe as notas nem e-mail automático (ver guestNote).
        bookingFieldsResponses: notes ? { notes } : {},
        metadata: { origem: 'acesseocapital.com.br' },
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(12_000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result?.status !== 'success') {
      console.error('Cal.com recusou a reserva', response.status);
      // E-mail recusado (de quem marca ou do convidado): não dizer que o horário foi ocupado.
      if ((response.status === 400 || response.status === 422) && /guest|e-?mail/i.test(String(result?.error?.message ?? ''))) {
        return json({ ok: false, error: 'A agenda não aceitou um dos e-mails. Confira os endereços e tente de novo.' }, 422);
      }
      const taken = response.status === 400 || response.status === 409;
      return json(
        { ok: false, taken, error: taken ? 'Esse horário acabou de ser ocupado. Escolha outro.' : 'Não conseguimos marcar agora. Tente de novo.' },
        taken ? 409 : 502,
      );
    }
    const booking = result.data ?? {};
    return json({ ok: true, start: booking.start ?? new Date(startMs).toISOString() });
  } catch (error) {
    console.error('Cal.com indisponível', (error as Error)?.name ?? 'erro');
    return json({ ok: false, error: 'Não conseguimos marcar agora. Tente de novo.' }, 502);
  }
};
