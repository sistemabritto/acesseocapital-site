// Agenda do Cal.com embutida (evento "Simulação de crédito (15 min)" da Jéssica).
// Usado no /simule (com os dados do formulário) e no /agendar (link do WhatsApp).
// Ao marcar, leva para /obrigado: o redirecionamento do próprio Cal.com é recurso pago.

export const CAL_LINK = 'jessica-souza-pqfrny/simulacao';
export const CAL_PAGE_URL = `https://cal.com/${CAL_LINK}`;

const THEME = {
  'cal-brand': '#E3B25C', 'cal-brand-emphasis': '#ECC278', 'cal-brand-text': '#0A1730',
  'cal-bg': '#0A1F42', 'cal-bg-emphasis': '#0F2A55', 'cal-bg-subtle': '#0F2A55', 'cal-bg-muted': '#0A1F42',
  'cal-border': '#5B7DB3', 'cal-border-subtle': '#22406F',
  'cal-text': '#F4EEE2', 'cal-text-emphasis': '#F4EEE2', 'cal-text-subtle': '#B9C3D6', 'cal-text-muted': '#B9C3D6',
};

export interface Prefill {
  name?: string;
  email?: string;
  attendeePhoneNumber?: string;
  notes?: string;
}

/** Monta a URL do /obrigado com o primeiro nome e o horário (se o Cal.com informar). */
export function thanksUrl(name: string | undefined, detail: any): string {
  const params = new URLSearchParams();
  const first = (name ?? detail?.data?.booking?.attendees?.[0]?.name ?? '').trim().split(/\s+/)[0];
  if (first) params.set('nome', first.slice(0, 40));
  const start = detail?.data?.booking?.startTime ?? detail?.data?.date;
  if (start && !Number.isNaN(Date.parse(start))) params.set('quando', new Date(start).toISOString());
  const qs = params.toString();
  return `/obrigado${qs ? `?${qs}` : ''}`;
}

export function openCalendar(selector: string, statusEl: HTMLElement | null, prefill: Prefill = {}): void {
  const w = window as any;
  const fail = (text: string) => { if (statusEl) statusEl.textContent = text; };
  try {
    // Loader oficial do embed do Cal.com.
    (function (C: any, A: string, L: string) {
      const p = (a: any, ar: any) => a.q.push(ar);
      const d = C.document;
      C.Cal = C.Cal || function () {
        const cal = C.Cal; const ar = arguments;
        if (!cal.loaded) {
          cal.ns = {}; cal.q = cal.q || [];
          const script = d.head.appendChild(d.createElement('script'));
          script.src = A;
          script.onerror = () => fail('A agenda não carregou aqui. Use o link abaixo para marcar.');
          cal.loaded = true;
        }
        if (ar[0] === L) {
          const api: any = function () { p(api, arguments); };
          const namespace = ar[1]; api.q = api.q || [];
          if (typeof namespace === 'string') { cal.ns[namespace] = cal.ns[namespace] || api; p(cal.ns[namespace], ar); p(cal, ['initNamespace', namespace]); }
          else p(cal, ar);
          return;
        }
        p(cal, ar);
      };
    })(window, 'https://app.cal.com/embed/embed.js', 'init');

    if (!w.Cal.ns?.simulacao) {
      w.Cal('init', 'simulacao', { origin: 'https://app.cal.com' });
      w.Cal.ns.simulacao('ui', { theme: 'dark', cssVarsPerTheme: { dark: THEME }, hideEventTypeDetails: false, layout: 'month_view' });
      w.Cal.ns.simulacao('on', {
        action: 'bookingSuccessful',
        callback: (event: CustomEvent) => { window.location.href = thanksUrl(prefill.name, event.detail); },
      });
    }
    w.Cal.ns.simulacao('inline', { elementOrSelector: selector, calLink: CAL_LINK, config: { layout: 'month_view', ...prefill } });
    window.setTimeout(() => {
      if (!document.querySelector(`${selector} iframe`)) fail('A agenda está demorando. Use o link abaixo para marcar.');
    }, 12_000);
  } catch {
    fail('A agenda não carregou aqui. Use o link abaixo para marcar.');
  }
}
