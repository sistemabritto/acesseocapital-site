// Quem vai junto na conversa (opcional), informado no agendamento.
const EMAIL_RE = /^(?!\.)(?!.*\.\.)[a-z0-9!#$%&'*+/=?^_`{|}~.-]*[a-z0-9!#$%&'*+/=?^_`{|}~-]@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
const clean = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/**
 * Valida a pessoa convidada. Nome e e-mail são opcionais: só marcar já avisa a Jéssica.
 * @param {unknown} raw
 * @param {string} [mainEmail] e-mail de quem está marcando
 * @returns {{ guest: { nome: string, email: string } | null, errors: Record<string, string> }}
 */
export function parseGuest(raw, mainEmail = '') {
  if (!raw || typeof raw !== 'object') return { guest: null, errors: {} };
  const nome = clean(raw.nome, 120);
  const email = (typeof raw.email === 'string' ? raw.email : '').trim().toLowerCase();
  if (email && (email.length > 160 || !EMAIL_RE.test(email))) {
    return { guest: null, errors: { convidadoEmail: 'Confira o e-mail ou deixe em branco.' } };
  }
  if (email && email === mainEmail.trim().toLowerCase()) {
    return { guest: null, errors: { convidadoEmail: 'Use um e-mail diferente do seu ou deixe em branco.' } };
  }
  return { guest: { nome, email }, errors: {} };
}

/**
 * Linha que a Jéssica lê na reserva. O convidado não entra na lista de convidados do Cal.com:
 * assim ele não recebe as notas da reserva (que têm o resumo financeiro de quem marcou) e o
 * formulário não serve para mandar e-mail a estranhos. A Jéssica envia o link do Meet a ele.
 */
export function guestNote(guest) {
  if (!guest) return '';
  const quem = guest.nome || 'mais uma pessoa';
  const linha = guest.nome ? `Vai participar também: ${guest.nome}.` : 'Vai levar mais uma pessoa para a conversa.';
  return guest.email ? `${linha} Mandar só o link do Meet para ${quem} (${guest.email}), sem adicionar ao evento: a descrição tem o resumo financeiro.` : linha;
}
