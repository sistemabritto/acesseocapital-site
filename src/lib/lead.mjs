// Regras do formulário /simule, compartilhadas pela página e pela função /api/lead.
// Os valores das opções são os mesmos do formulário "simule" no CRM da Jéssica.

export const OPTIONS = {
  objetivo: ['Imóvel para morar', 'Imóvel para investir', 'Veículo', 'Outro'],
  valor_credito: ['Até 200 mil', '200 a 500 mil', '500 mil a 1 milhão', 'Acima de 1 milhão'],
  lance: ['Sim, recurso próprio', 'Sim, FGTS, se permitido', 'Não', 'Quero entender'],
  prazo: ['Até 6 meses', '6 a 12 meses', 'Mais de 1 ano'],
  assina_30_11: ['Sim', 'Talvez', 'Não'],
};

export const PARCELA_MIN = 100;
export const PARCELA_MAX = 1_000_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "R$ 2.500,50" -> 2500.5; aceita só dígitos, ponto e vírgula. */
export function parseReais(raw) {
  const text = String(raw ?? '').replace(/[R$\s]/g, '');
  if (!/^[\d.,]+$/.test(text)) return NaN;
  const lastComma = text.lastIndexOf(',');
  const normalized = lastComma >= 0
    ? text.slice(0, lastComma).replace(/[.,]/g, '') + '.' + text.slice(lastComma + 1)
    : text.replace(/\./g, '');
  return Number(normalized);
}

/** Celular/fixo brasileiro -> "+55DDDNUMERO" ou null. */
export function normalizePhoneBR(raw) {
  let digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length !== 10 && digits.length !== 11) return null;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return null;
  if (digits.length === 11 && digits[2] !== '9') return null;
  return `+55${digits}`;
}

const clean = (value, max = 200) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

/**
 * Valida e normaliza as respostas.
 * @returns {{ ok: true, data: Record<string,string> } | { ok: false, errors: Record<string,string> }}
 */
export function validateLead(input) {
  const errors = {};
  const data = {};

  for (const [key, list] of Object.entries(OPTIONS)) {
    const value = clean(input?.[key]);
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

  const whatsapp = normalizePhoneBR(input?.whatsapp);
  if (!whatsapp) errors.whatsapp = 'Informe um WhatsApp com DDD.';
  else data.whatsapp = whatsapp;

  const email = clean(input?.email, 160).toLowerCase();
  if (!EMAIL_RE.test(email)) errors.email = 'Informe um e-mail válido.';
  else data.email = email;

  data.origem = clean(input?.origem, 300);

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}

/** Texto curto com as respostas, para a nota do agendamento no Cal.com. */
export function summary(data) {
  const reais = Number(data.parcela).toLocaleString('pt-BR');
  return [
    `Objetivo: ${data.objetivo}`,
    `Crédito: ${data.valor_credito}`,
    `Parcela que cabe: R$ ${reais}`,
    `Lance: ${data.lance}`,
    `Quando usar: ${data.prazo}`,
    `Assina até 30/11 19h: ${data.assina_30_11}`,
  ].join('\n');
}
