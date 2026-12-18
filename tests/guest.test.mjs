import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestNote, parseGuest } from '../src/lib/guest.mjs';

test('sem convidado, nada muda', () => {
  for (const raw of [undefined, null, false, '', 'x']) assert.deepEqual(parseGuest(raw), { guest: null, errors: {} });
  assert.equal(guestNote(null), '');
});

test('só marcar já avisa, sem exigir dados', () => {
  const { guest, errors } = parseGuest({ nome: ' ', email: '' }, 'ana@exemplo.com');
  assert.deepEqual(errors, {});
  assert.equal(guestNote(guest), 'Vai levar mais uma pessoa para a conversa.');
});

test('normaliza nome e e-mail', () => {
  const { guest } = parseGuest({ nome: ' João\n  da Silva ', email: ' Joao@Exemplo.com ' }, 'ana@exemplo.com');
  assert.deepEqual(guest, { nome: 'João da Silva', email: 'joao@exemplo.com' });
  assert.equal(guestNote(guest), 'Vai participar também: João da Silva. Mandar só o link do Meet para João da Silva (joao@exemplo.com), sem adicionar ao evento: a descrição tem o resumo financeiro.');
  assert.equal(guestNote({ nome: 'João', email: '' }), 'Vai participar também: João.');
  assert.equal(guestNote({ nome: '', email: 'j@exemplo.com' }), 'Vai levar mais uma pessoa para a conversa. Mandar só o link do Meet para mais uma pessoa (j@exemplo.com), sem adicionar ao evento: a descrição tem o resumo financeiro.');
});

test('recusa e-mail inválido, lista de e-mails e o próprio e-mail', () => {
  for (const email of ['joao', 'a@b', 'a@b.com,c@d.com', 'joao@.exemplo.com', 'a:b@exemplo.com', 'joao@exemplo..com', 'joao.@exemplo.com', '.joao@exemplo.com', 'joao@-a.com', 'x'.repeat(160) + '@a.com', 'ANA@exemplo.com ']) {
    const { guest, errors } = parseGuest({ email }, 'ana@exemplo.com');
    assert.equal(guest, null, email);
    assert.ok(errors.convidadoEmail, email);
  }
});

test('aceita e-mails comuns', () => {
  for (const email of ['joao.silva+casa@sub.exemplo.com.br', 'j_s-1@exemplo.com']) assert.equal(parseGuest({ email }).guest?.email, email);
});

test('tipos inesperados não quebram', () => {
  assert.deepEqual(parseGuest({ nome: 5, email: {} }).guest, { nome: '', email: '' });
});
