// Regras do formulário /simule, compartilhadas pela página e pela função /api/lead.
// Os valores das opções são os mesmos do formulário "simule" no CRM da Jéssica.

export const OPTIONS = {
  objetivo: ['Imóvel para morar', 'Imóvel para investir', 'Veículo', 'Outro'],
  valor_credito: ['Até 200 mil', '200 a 500 mil', '500 mil a 1 milhão', 'Acima de 1 milhão'],
  lance: ['Sim, recurso próprio', 'Sim, FGTS, se permitido', 'Não', 'Quero entender'],
  prazo: ['Até 6 meses', '6 a 12 meses', 'Mais de 1 ano'],
  assina_30_11: ['Sim', 'Talvez', 'Não'],
};

// Fim da condição da campanha Black Porto (pergunta assina_30_11).
export const CAMPAIGN_DEADLINE = Date.parse('2026-11-30T19:00:00-03:00');
export const CAMPAIGN_CLOSED_VALUE = 'Campanha encerrada';
export const campaignOpen = (now = Date.now()) => now < CAMPAIGN_DEADLINE;

// DDDs em uso no Brasil (Anatel).
const DDDS = new Set([11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99]);

export const PARCELA_MIN = 100;
export const PARCELA_MAX = 1_000_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Valor em reais no formato brasileiro: "2500", "2.500", "R$ 2.500,50".
 * Recusa formatos ambíguos ("2,500.00", "2.50.0"). Centavos são descartados.
 */
export function parseReais(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return NaN;
  const text = String(raw).replace(/R\$/g, '').replace(/\s/g, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(text)) return NaN;
  return Number(text.split(',')[0].replace(/\./g, ''));
}

/** Celular/fixo brasileiro -> "+55DDDNUMERO" ou null. */
export function normalizePhoneBR(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length !== 10 && digits.length !== 11) return null;
  if (!DDDS.has(Number(digits.slice(0, 2)))) return null;
  if (digits.length === 11 && digits[2] !== '9') return null;
  return `+55${digits}`;
}

const str = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');
const clean = (value, max = 200) => str(value).trim().replace(/\s+/g, ' ').slice(0, max);

/**
 * Valida e normaliza as respostas.
 * @returns {{ ok: true, data: Record<string,string> } | { ok: false, errors: Record<string,string> }}
 */
export function validateLead(input, now = Date.now()) {
  const errors = {};
  const data = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};

  for (const [key, list] of Object.entries(OPTIONS)) {
    if (key === 'assina_30_11' && !campaignOpen(now)) {
      data[key] = CAMPAIGN_CLOSED_VALUE;
      continue;
    }
    const value = clean(input[key]);
    if (!list.includes(value)) errors[key] = 'Escolha uma das opções.';
    else data[key] = value;
  }

  const parcela = parseReais(input?.parcela);
  if (!Number.isFinite(parcela) || parcela < PARCELA_MIN || parcela > PARCELA_MAX) {
    errors.parcela = `Informe um valor em reais a partir de R$ ${PARCELA_MIN}.`;
  } else {
    data.parcela = String(Math.round(parcela));
  }

  const nome = clean(input?.nome, 120);
  if (nome.length < 2 || !/\p{L}/u.test(nome)) errors.nome = 'Informe seu nome.';
  else data.nome = nome;

  const whatsapp = normalizePhoneBR(str(input?.whatsapp));
  if (!whatsapp) errors.whatsapp = 'Informe um WhatsApp com DDD.';
  else data.whatsapp = whatsapp;

  const email = str(input?.email).trim().toLowerCase();
  if (email.length > 160 || !EMAIL_RE.test(email)) errors.email = 'Informe um e-mail válido.';
  else data.email = email;

  data.origem = clean(input?.origem, 300);

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}

/** Texto curto com as respostas, para a nota do agendamento no Cal.com. */
export function summary(data) {
  const reais = Number(data.parcela).toLocaleString('pt-BR');
  const lines = [
    `Objetivo: ${data.objetivo}`,
    `Crédito: ${data.valor_credito}`,
    `Parcela que cabe: R$ ${reais}`,
    `Lance: ${data.lance}`,
    `Quando usar: ${data.prazo}`,
  ];
  if (data.assina_30_11 !== CAMPAIGN_CLOSED_VALUE) lines.push(`Assina até 30/11 19h: ${data.assina_30_11}`);
  return lines.join('\n');
}
