import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExample, examplesFor } from '../docs/assets/discovery/examples.js';
import { inventory, timeline, changedKeys, counts, pathsFrom, trailAt, fields, recipients } from '../docs/assets/discovery/inventory.js';
import { exampleEvent, delivery, renderMessage, defaultMessage, suggestedStep, compileExport } from '../docs/assets/discovery/events.js';

test('each stop changes the visible inventory and keeps the original endpoints', () => {
  const snapshots = timeline.map((_, i) => inventory(i));
  assert.deepEqual(snapshots[0], inventory('past'));
  assert.deepEqual(snapshots.at(-1), inventory('now'));
  const visible = snapshots.map(records => Object.values(records).map(r => r.name).join(','));
  assert.equal(new Set(visible).size, timeline.length);
  for (const [period, records] of snapshots.entries()) {
    const { delivery } = buildExample(records, examplesFor(records, 'atlas')[0]);
    assert.equal(delivery.address, period < 2 ? '#core-it' : '#platform');
    assert.ok(delivery.text.includes(period < 3 ? 'C-171' : 'C-204'));
    assert.equal(pathsFrom(records, 'bergen').has('atlas'), period >= 4);
    assert.equal(records.atlas.data.tier, period < 5 ? 'Standard' : 'Business');
  }
});

test('history highlights changed fields and links in either direction', () => {
  assert.deepEqual(changedKeys(inventory(0), inventory(0)), []);
  assert.deepEqual(changedKeys(inventory(0), inventory(1)).sort(), ['one', 'release']);
  assert.deepEqual(changedKeys(inventory(3), inventory(4)).sort(), ['atlas', 'bergen', 'two']);
  assert.deepEqual(changedKeys(inventory(4), inventory(3)).sort(), ['atlas', 'bergen']);
});

test('every snapshot has reciprocal links and usable field definitions', () => {
  for (const period of timeline.keys()) {
    const records = inventory(period);
    const expected = period >= 4 ? [12, 14] : [11, 12];
    const {objects, links, classes, sources} = counts(records);
    assert.deepEqual([objects, links, classes, sources], [...expected, 9, 7]);
    assert.equal(new Set(Object.values(records).map(r => r.id)).size, objects);
    for (const r of Object.values(records)) {
      assert.ok(Object.hasOwn(r.data, fields[r.key]));
      for (const link of r.links) {
        assert.ok(link.verb);
        assert.equal(records[link.key].links.filter(l => l.key === r.key).length, 1);
      }
    }
  }
});

test('Bergen remains visible without web-02 and the path to the vendor follows the period', () => {
  const past = inventory('past');
  const now = inventory('now');
  assert.deepEqual(pathsFrom(now, 'bergen').get('contact'), ['bergen','two','atlas','agreement','contact']);
  assert.equal(pathsFrom(past, 'bergen').size, 1);
  assert.deepEqual(trailAt(past, []), []);
  assert.deepEqual(trailAt(past, ['bergen', 'two']), ['atlas']);
  assert.deepEqual(trailAt(past, ['bergen','two','atlas','agreement']), ['atlas', 'agreement']);
  assert.deepEqual(trailAt(past, ['atlas','two','bergen']), ['bergen']);
  for (const [records, number, name] of [[past, 'C-171', 'Jon Dahl'], [now, 'C-204', 'Mia Lund']]) {
    const path = pathsFrom(records, 'atlas').get('contact');
    assert.deepEqual(path.map(k => records[k].name), ['Atlas', number, name]);
  }
});

test('all object and action examples preview without mutating their snapshots', () => {
  for (const period of timeline.keys()) {
    const records = inventory(period);
    const saved = structuredClone(records);
    for (const r of Object.values(records)) {
      const paths = pathsFrom(records, r.key);
      const to = recipients.find(k => k !== r.key && paths.has(k));
      const context = new Set([...paths.keys()].filter(k => k !== r.key && k !== to));
      for (const action of ['created','updated']) {
        const event = exampleEvent(r, action, String(r.change));
        const message = defaultMessage(r, action);
        const webhook = renderMessage(message, event, 'Slack');
        assert.equal(webhook.payload.object_id, r.id);
        assert.ok(webhook.payload.text.startsWith('[TEST] ' + r.name + ' ' + action));
        assert.equal(webhook.payload.text.includes(' → '), action === 'updated');
        const exported = compileExport(suggestedStep(r.key, action, context), records, r.key, event, context, to, fields);
        for (const part of exported.parts) assert.notEqual(part.value, undefined);
        assert.equal(exported.template.includes('source.reachable.'), Boolean(to));
        assert.ok(!webhook.body.includes('reachable'));
      }
    }
    assert.deepEqual(records, saved);
  }
});

test('the webhook has bounded inputs, and only the related export resolves contact fields', () => {
  const records = inventory('now');
  const event = exampleEvent(records.atlas, 'updated', 'A "quoted" tier');
  const {payload,body} = renderMessage('{{ after.data.tier }}', event, 'Discord');
  assert.equal(payload.content, 'A "quoted" tier');
  assert.deepEqual(payload.allowed_mentions.parse, []);
  assert.match(body, /tojson/);
  assert.throws(() => renderMessage('{{ contact.data.email }}',event,'Slack'));
  assert.throws(() => renderMessage('{{ constructor }}',event,'Slack'));
  assert.throws(() => exampleEvent(records.one,'updated','zero'));
  assert.throws(() => exampleEvent(records.atlas,'updated','Business'));
  const step = 'Contact {{ contact.name }} at {{ contact.data.email }}.';
  assert.throws(() => compileExport(step, records, 'atlas', event, new Set(), 'platform', fields));
  const exported = compileExport(step, records, 'atlas', event, new Set(['contact']), 'platform', fields);
  assert.equal(exported.parts.map(p => p.value).join(''), 'Contact Mia Lund at mia@fjord.example.');
  assert.match(exported.template, /source\.reachable\.contacts/);
});

test('an unmatched subscription stops before delivery and retries use the same event', () => {
  const event = exampleEvent(inventory('now').agreement, 'updated', '36 months');
  assert.deepEqual(delivery(event,'created','retry'), []);
  assert.deepEqual(delivery(event,'updated','ok'), [200]);
  assert.deepEqual(delivery(event,'any','retry'), [503,200]);
});

test('each connected object offers two playable examples using only its own snapshot', () => {
  for (const period of timeline.keys()) {
    const records = inventory(period);
    const original = structuredClone(records);
    for (const record of Object.values(records)) {
      const choices = examplesFor(records, record.key);
      assert.equal(choices.length, 2);
      assert.notEqual(choices[0].change, choices[1].change);
      for (const choice of choices) {
        assert.ok(choice.label && choice.reason);
        assert.doesNotMatch(choice.label + choice.reason, /undefined|null/);
        const { route, to, message, instruction, context, change, delivery } = buildExample(records, choice);
        assert.equal(route[0], record.key);
        const event = exampleEvent(record, 'updated', change);
        const trigger = renderMessage(message, event, 'Slack').payload.text;
        if (!['Person', 'Contact'].includes(record.kind)) {
          assert.match(choice.label, /\b(is|are)\b/);
          assert.match(trigger, /\bwas\b/);
        }
        assert.ok(trigger.includes(record.name) && trigger.includes(change));
        assert.ok(trigger.includes(String(Object.values(record.data)[0])));
        if (!record.links.length) {
          assert.equal(record.key, 'bergen');
          assert.deepEqual(route, ['bergen']);
          assert.equal(to, null);
          assert.equal(delivery, null);
          assert.equal(choice.recipient, '');
          assert.match(choice.reason, /no linked server/i);
          continue;
        }
        assert.ok(recipients.includes(to));
        assert.equal(choice.recipient, records[to].name);
        assert.equal(delivery.address, records[to].data[fields[to]]);
        assert.equal(route.at(-1), to);
        assert.ok(route.length >= 3);
        for (let i = 1; i < route.length; i++) {
          const key = route[i];
          const prior = records[route[i-1]];
          assert.ok(prior.links.some(link => link.key === key), prior.name + ' → ' + key);
          if (key !== to) assert.ok(delivery.text.includes(records[key].data[fields[key]]));
        }
        const output = compileExport(instruction, records, record.key, event, context, to, fields);
        assert.equal(delivery.text, trigger + ' ' + output.parts.map(p => p.value).join(''));
      }
    }
    assert.deepEqual(records, original);
  }
});

test('the Atlas template draws from the contract and manager and addresses only the owner group', () => {
  const records = inventory('now');
  const { delivery, to } = buildExample(records, examplesFor(records, 'atlas')[0]);
  const inputs = delivery.content.filter(part => part.key).map(({key, value}) => [key, value]);
  assert.deepEqual(inputs, [
    ['agreement', 'C-204'], ['agreement', '24 hours'],
    ['liv', 'Liv Berg'], ['liv', 'liv@example.org']
  ]);
  assert.equal(to, 'platform');
  assert.equal(delivery.address, '#platform');
  assert.equal(delivery.content.map(part => part.value).join(''), delivery.text);
});

test('the Atlas upgrade follows the manager on the linked contract, not the team liaison', () => {
  const records = inventory('now');
  const { atlas, agreement, liv, owner } = records;
  assert.equal(atlas.links.some(link => link.key === liv.key), false);
  assert.ok(atlas.links.some(link => link.key === agreement.key && link.verb === 'covered by'));
  agreement.links.find(link => link.verb === 'managed by').key = owner.key;
  liv.links = liv.links.filter(link => link.key !== agreement.key);
  owner.links.push({ key: agreement.key, verb: 'manages' });

  const { delivery, to, reason } = buildExample(records, examplesFor(records, 'atlas')[0]);
  assert.ok(reason.includes(owner.name));
  assert.ok(delivery.text.includes(owner.data.email));
  assert.ok(!delivery.text.includes(liv.data.email));
  assert.equal(to, 'platform');
});

test('one Atlas event picks up different coverage and addresses across years', () => {
  for (const [date, contract, coverage, channel] of [
    ['now', 'C-204', '24 hours', '#platform'],
    ['past', 'C-171', 'Business hours', '#core-it']
  ]) {
    const records = inventory(date);
    const { route, delivery } = buildExample(records, examplesFor(records, 'atlas')[0]);
    assert.deepEqual(route, ['atlas', 'agreement', 'liv', 'platform']);
    assert.ok(delivery.text.includes(contract));
    assert.ok(delivery.text.includes(coverage));
    assert.ok(delivery.text.includes(records.liv.data.email));
    assert.equal(delivery.address, channel);
  }
});

test('event explanations follow the recipient and their role across snapshots', () => {
  for (const [period, name, company, code, group, lead] of [
    ['now', 'Mia Lund', 'Fjord IT', 'C-204', 'Platform', 'Ada Vik'],
    ['past', 'Jon Dahl', 'Nord IT', 'C-171', 'Core IT', 'Ivo Sol']
  ]) {
    const records = inventory(period);
    const [extension] = examplesFor(records, 'agreement');
    assert.equal(extension.recipient, name);
    assert.ok(extension.reason.includes(company) && extension.reason.includes(code));
    const [increase, decrease] = examplesFor(records, 'atlas');
    assert.equal(increase.recipient, group);
    assert.match(increase.reason, /owns Atlas/);
    assert.equal(decrease.recipient, lead);
    assert.ok(decrease.reason.includes(group));
  }
});
