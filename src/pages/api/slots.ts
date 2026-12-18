import type { APIRoute } from 'astro';
import { BLACK_NOVEMBER_DATE, CAL_EVENT_SLUG, CAL_USERNAME, TIME_ZONE, dateInCalendar } from '../../lib/cal';
import { clientIp, json, rateLimited } from '../../lib/http';

// Horários livres da Jéssica nos próximos dias (API pública do Cal.com).
export const prerender = false;

const DAYS = 10;

export const GET: APIRoute = async ({ request, clientAddress, url: requestUrl }) => {
  if (rateLimited('slots', clientIp(request, clientAddress), 60)) return json({ ok: false, error: 'Muitas tentativas.' }, 429);

  const start = new Date();
  const plantao = requestUrl.searchParams.get('plantao') === '1';
  const today = dateInCalendar(start);
  const cache = { 'cache-control': 'no-store' };
  if (plantao && today > BLACK_NOVEMBER_DATE) return json({ ok: true, timeZone: TIME_ZONE, days: [] }, 200, cache);

  const end = new Date(start.getTime() + DAYS * 86_400_000);
  const url = new URL('https://api.cal.com/v2/slots');
  url.searchParams.set('eventTypeSlug', CAL_EVENT_SLUG);
  url.searchParams.set('username', CAL_USERNAME);
  url.searchParams.set('start', plantao ? BLACK_NOVEMBER_DATE : today);
  url.searchParams.set('end', plantao ? BLACK_NOVEMBER_DATE : dateInCalendar(end));
  url.searchParams.set('timeZone', TIME_ZONE);

  try {
    const response = await fetch(url, {
      headers: { 'cal-api-version': '2024-09-04' },
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error('Cal.com slots', response.status);
      return json({ ok: false, error: 'Agenda indisponível agora.' }, 502);
    }
    const body = await response.json();
    const data = (body?.data ?? {}) as Record<string, { start: string }[]>;
    const now = Date.now();
    const days = Object.entries(data)
      .filter(([date]) => !plantao || date === BLACK_NOVEMBER_DATE)
      .map(([date, slots]) => ({
        date,
        slots: slots.map((s) => s.start).filter((iso) => Date.parse(iso) > now + 30 * 60_000),
      }))
      .filter((d) => d.slots.length > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    return json({ ok: true, timeZone: TIME_ZONE, days }, 200, cache);
  } catch (error) {
    console.error('Cal.com slots falhou', (error as Error)?.name ?? 'erro');
    return json({ ok: false, error: 'Agenda indisponível agora.' }, 502);
  }
};
