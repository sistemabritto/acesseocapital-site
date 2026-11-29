import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhoneBR, parseReais, summary, validateLead } from '../src/lib/lead.mjs';

const valid = {
  objetivo: 'Veículo',
  valor_credito: '200 a 500 mil',
  parcela: '2.500',
  lance: 'Não',
  prazo: 'Até 6 meses',
  assina_30_11: 'Sim',
  nome: '  Maria   da Silva ',
  whatsapp: '(71) 99999-1234',
  email: 'Maria@Exemplo.com',
  origem: 'utm_source=instagram',
};

test('aceita respostas válidas e normaliza', () => {
  const r = validateLead(valid);
  assert.equal(r.ok, true);
  assert.equal(r.data.nome, 'Maria da Silva');
  assert.equal(r.data.whatsapp, '+5571999991234');
  assert.equal(r.data.email, 'maria@exemplo.com');
  assert.equal(r.data.parcela, '2500');
});

test('recusa opção fora da lista', () => {
  const r = validateLead({ ...valid, objetivo: 'Barco' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.objetivo);
});

test('parcela aceita formatos brasileiros e recusa texto', () => {
  assert.equal(parseReais('R$ 2.500,50'), 2500.5);
  assert.equal(parseReais('1500'), 1500);
  assert.ok(Number.isNaN(parseReais('dois mil')));
  assert.equal(validateLead({ ...valid, parcela: '50' }).ok, false);
});

test('WhatsApp brasileiro com DDD', () => {
  assert.equal(normalizePhoneBR('+55 71 99999-1234'), '+5571999991234');
  assert.equal(normalizePhoneBR('71 3333-4444'), '+557133334444');
  assert.equal(normalizePhoneBR('99999-1234'), null);
  assert.equal(normalizePhoneBR('71 89999-1234'), null);
});

test('resumo para a nota da agenda', () => {
  const r = validateLead(valid);
  assert.match(summary(r.data), /Parcela que cabe: R\$ 2\.500/);
});
