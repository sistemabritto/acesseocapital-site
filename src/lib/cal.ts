// Agenda da Jéssica no Cal.com: evento "Simulação de crédito (15 min)", Google Meet,
// 5 min de intervalo antes de cada conversa, horários a cada 20 min.

export const CAL_USERNAME = 'jessica-souza-pqfrny';
export const CAL_EVENT_SLUG = 'simulacao';
export const CAL_PAGE_URL = `https://cal.com/${CAL_USERNAME}/${CAL_EVENT_SLUG}`;
export const TIME_ZONE = 'America/Sao_Paulo';
export const BLACK_NOVEMBER_DATE = '2026-11-30';

const calendarDate = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
export const dateInCalendar = (date: Date): string => calendarDate.format(date);

/** URL do /obrigado com o primeiro nome e o horário marcado. */
export function thanksUrl(name: string | undefined, startIso: string | undefined): string {
  const params = new URLSearchParams();
  const first = (name ?? '').trim().split(/\s+/)[0];
  if (first) params.set('nome', first.slice(0, 40));
  if (startIso && !Number.isNaN(Date.parse(startIso))) params.set('quando', new Date(startIso).toISOString());
  const qs = params.toString();
  return `/obrigado${qs ? `?${qs}` : ''}`;
}
