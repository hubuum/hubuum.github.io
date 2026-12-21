import assert from 'node:assert/strict';
import test from 'node:test';
import { dates, guideAt } from '../docs/assets/field-guide/observatory.js';
import { defaultMessage, examplesFor, pathsFrom, simulate } from '../docs/assets/field-guide/events.js';

const snapshots = dates.map((_, i) => guideAt(i).records);

function example(records, key, index = 0, action = 'updated') {
  const { change, step, to } = examplesFor(records, key)[index];
  return {
    action, to, value: change, message: defaultMessage(records[key], action),
    destination: 'Slack', response: 'ok', filter: 'any',
    step: action === 'created' ? 'Verify {{ source.name }}.' : step,
  };
}

test('all dates have the same eleven objects, five classes and four sources', () => {
  for (const records of snapshots) {
    const all = Object.values(records);
    assert.equal(all.length, 11);
    assert.equal(new Set(all.map(r => r.id)).size, all.length);
    assert.equal(new Set(all.map(r => r.kind)).size, 5);
    assert.equal(new Set(all.map(r => r.fields.Source)).size, 4);
    for (const [key, record] of Object.entries(records)) {
      assert.equal(snapshots[0][key].id, record.id);
      assert.equal(new Set(record.links).size, record.links.length);
      for (const target of record.links) assert.ok(records[target].links.includes(key));
      const paths = pathsFrom(records, key);
      const isolated = records === snapshots[0] && ['north', 'field'].includes(key);
      assert.equal(paths.size, records !== snapshots[0] ? 11 : isolated ? 2 : 9);
      for (const target of record.query?.ids ?? []) {
        const path = paths.get(target);
        assert.equal(path.length, 3);
        assert.equal(records[path[1]].kind, 'Contract');
      }
    }
  }
});

test('Field Ops can use its own channel before its site is linked to equipment', () => {
  const past = snapshots[0];
  const settings = example(past, 'field');
  const result = simulate(past, 'field', settings);
  assert.equal(result.ticket.to, '#field-ops');
  assert.deepEqual(result.route, ['field']);
  assert.throws(() => simulate(past, 'field', { ...settings, to: 'procurement' }));
  assert.throws(() => simulate(past, 'field', { ...settings, step: '{{ olav.name }}' }));
});

test('both examples for every object render without changing any historical data', () => {
  for (const records of snapshots) {
    const before = structuredClone(records);
    for (const [key, record] of Object.entries(records)) {
      const examples = examplesFor(records, key);
      assert.equal(examples.length, 2);
      assert.notEqual(examples[0].change, examples[1].change);
      for (const [i, choice] of examples.entries()) {
        assert.ok(choice.reason && choice.title);
        for (const action of ['updated', 'created']) {
          const settings = example(records, key, i, action);
          const { event, ticket, transport, attempts, inputs } = simulate(records, key, settings);
          assert.equal(event.entity_id, record.id);
          assert.equal(event.before === null, action === 'created');
          assert.equal(transport.payload.object_id, record.id);
          assert.ok(ticket.message.includes(record.name));
          if (action === 'updated') assert.ok(ticket.message.includes(choice.change));
          assert.doesNotMatch(ticket.message, /undefined|null|{{/);
          assert.match(ticket.to, /^#|@example\.org$/);
          assert.deepEqual(attempts, [200]);
          for (const [, input] of inputs) {
            assert.equal(input.path[0], key);
            assert.equal(input.path.at(-1), input.key);
          }
        }
      }
    }
    assert.deepEqual(records, before);
  }
});

test('the repair follows the repair agreement to its manager and uses the team on duty', () => {
  for (const [i, records] of snapshots.entries()) {
    const { ticket, inputs, transport } = simulate(records, 'antenna', example(records, 'antenna'));
    const contact = i === 2 ? 'ingrid' : 'olav';
    assert.equal(ticket.to, i === 2 ? '#field-ops' : '#engineering');
    assert.match(ticket.message, /NC-814/);
    assert.ok(ticket.message.includes(records[contact].data.email));
    assert.ok(ticket.message.includes(i === 0 ? 'Workshop repairs' : 'On-site repairs'));
    assert.deepEqual(new Map(inputs).get(contact + '.data.email').path, ['antenna', 'contract', contact]);
    assert.doesNotMatch(JSON.stringify(transport), /@example|NC-814/);
  }
});

test('insurance and repair coverage reach different people today', () => {
  const today = snapshots.at(-1);
  const address = key => simulate(today, key, example(today, key, 1)).ticket.to;
  assert.equal(address('contract'), 'ingrid@example.org');
  assert.equal(address('insurance'), 'olav@example.org');
});

test('subscription mismatch skips related data and delivery, retries retain one event', () => {
  const records = snapshots.at(-1);
  const settings = { ...example(records, 'antenna'), response: 'retry' };
  const skipped = simulate(records, 'antenna', { ...settings, filter: 'created' });
  assert.deepEqual(skipped.attempts, []);
  assert.deepEqual(skipped.inputs, []);
  assert.equal(skipped.ticket.to, '');
  const retried = simulate(records, 'antenna', settings);
  assert.deepEqual(retried.attempts, [503, 200]);
  assert.deepEqual(retried.event, skipped.event);
});

test('only the integration can use related fields and both editors reject unknown expressions', () => {
  const records = snapshots.at(-1);
  const settings = example(records, 'antenna');
  const run = changes => simulate(records, 'antenna', { ...settings, ...changes });
  assert.throws(() => run({ message: '{{ olav.data.email }}' }));
  assert.throws(() => run({ message: '{{ constructor }}' }));
  assert.throws(() => run({ step: '{{ unknown.name }}' }));
  assert.throws(() => run({ step: 'broken {{' }));
  assert.throws(() => run({ value: 'In service' }));
  assert.throws(() => run({ value: ' ' }));
  assert.throws(() => run({ to: 'antenna12' }));
  assert.throws(() => run({ message: 'a'.repeat(1901), destination: 'Discord' }));
  const result = run({ step: '{{ olav.data.email }}', message: '{{ after.data.status }}', value: 'A "test"', destination: 'Discord' });
  assert.equal(result.transport.payload.content, 'A "test"');
  assert.deepEqual(result.transport.payload.allowed_mentions.parse, []);
  assert.ok(result.ticket.message.includes('olav@example.org'));
});
