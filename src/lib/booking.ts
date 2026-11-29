// Lógica da agenda compacta (componente Booking.astro).
import { thanksUrl, TIME_ZONE } from './cal';
import { normalizePhoneBR } from './lead.mjs';

export interface BookingPrefill {
  nome: string;
  email: string;
  whatsapp: string;
  notes?: string;
}

type Day = { date: string; slots: string[] };

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: TIME_ZONE });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: TIME_ZONE });
const hourMin = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
const longDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: TIME_ZONE });

// "2026-11-30" como meio-dia no fuso, para o nome do dia não escorregar.
const dayDate = (ymd: string) => new Date(`${ymd}T12:00:00-03:00`);

export function mountBooking(root: HTMLElement, prefill: () => BookingPrefill | null = () => null): { load: () => void } {
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const daysEl = root.querySelector<HTMLElement>('[data-days]')!;
  const slotsEl = root.querySelector<HTMLElement>('[data-slots]')!;
  const contact = root.querySelector<HTMLElement>('[data-contact]');
  const confirm = root.querySelector<HTMLButtonElement>('[data-confirm]')!;
  const needContact = root.dataset.needContact === 'true';
  let days: Day[] = [];
  let currentDay = '';
  let chosen = '';
  let loaded = false;
  let busy = false;

  const setError = (key: string, message = '') => {
    const el = root.querySelector<HTMLElement>(`[data-error="${key}"]`);
    if (el) el.textContent = message;
    root.querySelector(`[name="${key}"]`)?.setAttribute('aria-invalid', message ? 'true' : 'false');
  };

  function renderDays() {
    daysEl.innerHTML = '';
    for (const day of days) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'day';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(day.date === currentDay));
      const d = dayDate(day.date);
      b.innerHTML = `<small>${weekday.format(d).replace('.', '')}</small><strong>${dayMonth.format(d)}</strong><small>${day.slots.length} horários</small>`;
      b.addEventListener('click', () => { currentDay = day.date; chosen = ''; renderDays(); renderSlots(); updateConfirm(); });
      daysEl.append(b);
    }
    daysEl.hidden = days.length === 0;
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    const day = days.find((d) => d.date === currentDay);
    for (const iso of day?.slots ?? []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(iso === chosen));
      b.textContent = hourMin.format(new Date(iso));
      b.addEventListener('click', () => {
        chosen = iso;
        setError('form');
        renderSlots();
        updateConfirm();
        if (contact) contact.hidden = false;
        confirm.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
      });
      slotsEl.append(b);
    }
    slotsEl.hidden = !day;
  }

  function updateConfirm() {
    confirm.hidden = days.length === 0;
    confirm.disabled = !chosen || busy;
    if (busy) return;
    if (!chosen) { confirm.textContent = 'Escolha um horário'; return; }
    const d = new Date(chosen);
    confirm.textContent = `Confirmar ${longDay.format(d).replace('-feira', '')} às ${hourMin.format(d)}`;
  }

  async function load() {
    if (loaded) return;
    loaded = true;
    status.textContent = 'Carregando horários…';
    try {
      const response = await fetch('/api/slots', { headers: { accept: 'application/json' } });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error);
      days = body.days as Day[];
      if (!days.length) { status.textContent = 'Sem horários livres nos próximos dias. Use o link abaixo ou chame no WhatsApp.'; return; }
      currentDay = currentDay && days.some((d) => d.date === currentDay) ? currentDay : days[0].date;
      status.textContent = '';
      renderDays();
      renderSlots();
      updateConfirm();
    } catch {
      loaded = false;
      status.textContent = 'Não conseguimos carregar a agenda. Use o link abaixo para marcar.';
    }
  }

  function contactData(): BookingPrefill | null {
    const fromForm = prefill();
    if (fromForm) return fromForm;
    if (!needContact) return null;
    const get = (n: string) => (root.querySelector<HTMLInputElement>(`[name="${n}"]`)?.value ?? '').trim();
    const data = { nome: get('nome'), whatsapp: get('whatsapp'), email: get('email') };
    let ok = true;
    if (data.nome.length < 2) { setError('nome', 'Informe seu nome.'); ok = false; } else setError('nome');
    if (!normalizePhoneBR(data.whatsapp)) { setError('whatsapp', 'Informe um WhatsApp com DDD.'); ok = false; } else setError('whatsapp');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) { setError('email', 'Informe um e-mail válido.'); ok = false; } else setError('email');
    return ok ? data : null;
  }

  confirm.addEventListener('click', async () => {
    if (!chosen || busy) return;
    const data = contactData();
    if (!data) return;
    busy = true;
    confirm.disabled = true;
    confirm.textContent = 'Marcando…';
    setError('form');
    try {
      const response = await fetch('/api/book', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ start: chosen, ...data }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.ok) {
        if (body.errors) Object.entries(body.errors as Record<string, string>).forEach(([k, m]) => setError(k, m));
        if (body.taken) { loaded = false; chosen = ''; await load(); }
        throw new Error(body.error || 'Confira os campos destacados.');
      }
      window.location.href = thanksUrl(data.nome, body.start ?? chosen);
    } catch (error) {
      setError('form', (error as Error).message || 'Não conseguimos marcar agora. Tente de novo.');
      busy = false;
      updateConfirm();
    }
  });

  return { load };
}
