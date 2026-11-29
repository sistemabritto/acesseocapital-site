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
type Period = { id: string; label: string; from: number; to: number };

// Manhã, tarde e noite: a lista do dia cabe na tela do celular.
const PERIODS: Period[] = [
  { id: 'manha', label: 'Manhã', from: 0, to: 12 },
  { id: 'tarde', label: 'Tarde', from: 12, to: 18 },
  { id: 'noite', label: 'Noite', from: 18, to: 24 },
];
const hourIn = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' });
const periodOf = (iso: string) => {
  const h = Number(hourIn.format(new Date(iso)));
  return PERIODS.find((p) => h >= p.from && h < p.to)!.id;
};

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
  const periodsEl = root.querySelector<HTMLElement>('[data-periods]')!;
  let currentPeriod = '';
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
      b.innerHTML = `<small class="wd">${weekday.format(d).replace('.', '')}</small><strong>${dayMonth.format(d)}</strong><small>${day.slots.length} horários</small>`;
      b.addEventListener('click', () => { currentDay = day.date; chosen = ''; currentPeriod = ''; renderDays(); renderSlots(); updateConfirm(); });
      daysEl.append(b);
    }
    daysEl.hidden = days.length === 0;
  }

  function renderPeriods(day: Day | undefined) {
    periodsEl.innerHTML = '';
    const counts = Object.fromEntries(PERIODS.map((p) => [p.id, (day?.slots ?? []).filter((s) => periodOf(s) === p.id).length]));
    if (!currentPeriod || !counts[currentPeriod]) currentPeriod = PERIODS.find((p) => counts[p.id] > 0)?.id ?? 'manha';
    for (const p of PERIODS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'period';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(p.id === currentPeriod));
      b.disabled = counts[p.id] === 0;
      b.innerHTML = `${p.label}<small>${counts[p.id]} livres</small>`;
      b.addEventListener('click', () => { currentPeriod = p.id; renderSlots(); });
      periodsEl.append(b);
    }
    periodsEl.hidden = !day;
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    const day = days.find((d) => d.date === currentDay);
    renderPeriods(day);
    for (const iso of (day?.slots ?? []).filter((s) => periodOf(s) === currentPeriod)) {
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
