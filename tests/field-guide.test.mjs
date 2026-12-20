import assert from 'node:assert/strict';
import test from 'node:test';
import { cardAt, dates, dispatches, inventory, repairDispatch, subjects } from '../docs/assets/field-guide/observatory.js';

test('both links in every sentence lead to reachable records', () => {
  const reached = new Set(['antenna']);
  for (const id of reached) {
    const [name, first, a, second, b] = subjects[id];
    assert.ok(name && first && second);
    assert.equal(new Set([id, a, b]).size, 3);
    for (const target of [a, b]) {
      assert.ok(Object.hasOwn(subjects, target), target);
      reached.add(target);
    }
  }
  assert.deepEqual(reached, new Set(Object.keys(subjects)));
  assert.equal(subjects.antenna[2], 'contract');
  assert.equal(subjects.contract[4], 'manager');
});

test('history keeps each object and changes its fields or relationships at every stop', () => {
  for (const index of [0, 1, 2]) {
    const cards = dates.map((_, period) => cardAt(index, period));
    for (const [period, card] of cards.entries()) {
      assert.equal(card.name, cards[0].name);
      assert.equal(card.kind, cards[0].kind);
      if (period > 0) assert.notDeepEqual(card.fields, cards[period - 1].fields);
    }
  }
  assert.equal(cardAt(1, 0).fields['Managed by'], 'Olav Strand');
  assert.equal(cardAt(1, 2).fields['Managed by'], cardAt(2, 2).name);
  assert.equal(cardAt(2, 2).fields.Manages, cardAt(1, 2).name);
});

test('the repair dispatch follows the contract to its manager and addresses the maintenance team', () => {
  const { antenna, contract, manager } = inventory();
  const current = repairDispatch(antenna);
  assert.deepEqual(current, dispatches[0]);
  assert.equal(current.to, antenna.team.channel);
  for (const field of [antenna.name, contract.number, manager.name, manager.email]) {
    assert.ok(current.message.includes(field));
  }
  const previous = repairDispatch(inventory(0).antenna);
  assert.equal(previous.to, '#engineering');
  assert.match(previous.message, /Olav Strand at olav@example.org/);
  assert.match(previous.message, /workshop repair/);
  assert.ok(!previous.message.includes(manager.name));
});

test('each example prints one targeted message with three identifiable sources', () => {
  assert.equal(dispatches.length, 3);
  assert.equal(new Set(dispatches.map(d => d.to)).size, 3);
  for (const { to, sources, message } of dispatches) {
    assert.match(to, /^#[a-z-]+$/);
    assert.equal(Object.keys(sources).length, 3);
    for (const value of Object.values(sources)) assert.ok(message.includes(value));
  }
});
