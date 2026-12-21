import assert from 'node:assert/strict';
import test from 'node:test';
import { dates, dispatches, guideAt, inventory, repairDispatch } from '../docs/assets/field-guide/observatory.js';

const snapshots = dates.map((_, period) => guideAt(period));
const links = record => record.sentence.filter(part => typeof part !== 'string').map(part => part.id);

test('each linked object is reachable and keeps its identity through history', () => {
  const reached = new Set(['antenna']);
  for (const id of reached) {
    for (const { records } of snapshots) {
      const record = records[id];
      assert.equal(record.name, snapshots[0].records[id].name);
      assert.equal(record.kind, snapshots[0].records[id].kind);
      assert.ok(links(record).length >= 2);
      for (const target of links(record)) {
        assert.ok(Object.hasOwn(records, target), target);
        reached.add(target);
      }
    }
  }
  assert.deepEqual(reached, new Set(Object.keys(guideAt().records)));
});

test('class shortcuts and related names match the selected date and record fields', () => {
  for (const [period, { records, shortcuts }] of snapshots.entries()) {
    const { antenna, contract } = inventory(period);
    assert.deepEqual(shortcuts.map(id => records[id].kind), ['Equipment', 'Contract', 'Person', 'Group', 'Site']);
    assert.deepEqual(links(records.antenna), [antenna.team.id, antenna.site.id, 'contract', 'insurance']);
    assert.equal(records.antenna.fields.Site, antenna.site.name);
    assert.equal(records.antenna.fields['Maintained by'], antenna.team.name);
    assert.deepEqual(links(records.contract), [shortcuts[2], 'antenna', 'antenna12']);
    assert.equal(records.contract.fields['Managed by'], records[shortcuts[2]].name);
    assert.equal(records[shortcuts[2]].name, contract.manager.name);
  }
});

test('the antenna moves before its team and contract manager change', () => {
  const [then, middle, today] = snapshots.map(view => view.records);
  assert.equal(then.antenna.fields.Site, 'South Ridge');
  assert.equal(middle.antenna.fields.Site, 'North Ridge');
  assert.equal(middle.antenna.fields['Maintained by'], 'Engineering');
  assert.equal(today.antenna.fields['Maintained by'], 'Field Ops');
  assert.equal(then.north.fields['Antenna 07'], then.south.name);
  assert.equal(middle.north.fields['Antenna 07'], 'On site');
  assert.equal(middle.contract.fields['Managed by'], middle.olav.name);
  assert.equal(today.contract.fields['Managed by'], today.ingrid.name);
  assert.equal(today.ingrid.fields.Manages, today.contract.name);
});

test('queries cross the contracts in either direction and return distinct objects', () => {
  const [then, middle, today] = snapshots.map(view => view.records);
  assert.deepEqual(today.antenna.query.ids, ['ingrid', 'olav']);
  assert.deepEqual(today.antenna12.query.ids, ['ingrid']);
  assert.deepEqual(today.ingrid.query.ids, ['antenna', 'antenna12']);
  assert.deepEqual(today.olav.query.ids, ['antenna']);
  for (const records of [then, middle]) {
    assert.deepEqual(records.antenna.query.ids, ['olav']);
    assert.deepEqual(records.olav.query.ids, ['antenna', 'antenna12']);
    assert.deepEqual(records.ingrid.query.ids, []);
  }
  for (const { records } of snapshots) {
    for (const [id, record] of Object.entries(records)) {
      for (const other of record.query?.ids ?? []) {
        assert.ok(records[other].query.ids.includes(id));
        assert.ok(links(record).some(key => records[key].kind === 'Contract' && links(records[key]).includes(other)));
      }
    }
  }
});

test('the repair dispatch follows the contract to its manager and addresses the maintenance team', () => {
  const { antenna, contract, manager } = inventory();
  const current = repairDispatch(antenna);
  assert.deepEqual(current, dispatches[0]);
  assert.deepEqual(repairDispatch({ ...antenna, contracts: [...antenna.contracts].reverse() }), current);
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
  assert.equal(dispatches[2].to, inventory().antenna.team.channel);
  for (const { to, sources, message } of dispatches) {
    assert.match(to, /^#[a-z-]+$/);
    assert.equal(Object.keys(sources).length, 3);
    for (const value of Object.values(sources)) assert.ok(message.includes(value));
  }
});
