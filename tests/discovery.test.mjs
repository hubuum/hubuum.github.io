import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExample, examplesFor } from '../docs/assets/discovery/examples.js';
import { inventory, counts, pathsFrom, trailAt, fields, recipients } from '../docs/assets/discovery/inventory.js';
import { exampleEvent, delivery, renderMessage, defaultMessage, suggestedStep, compileExport } from '../docs/assets/discovery/events.js';

test('both snapshots have reciprocal links and usable field definitions', () => {
  for (const period of ['past', 'now']) {
    const records = inventory(period);
    const expected = period === 'now' ? [12, 14] : [11, 12];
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

test('all 46 object and action examples preview without mutating their snapshots', () => {
  for (const period of ['past','now']) {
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

test('every object offers two distinct, playable examples using only its own snapshot', () => {
  for (const period of ['now','past']) {
    const records = inventory(period);
    const original = structuredClone(records);
    for (const record of Object.values(records)) {
      const choices = examplesFor(record);
      assert.equal(choices.length, 2);
      assert.notEqual(choices[0].change, choices[1].change);
      for (const choice of choices) {
        const { stops, to, message, instruction, context, change } = buildExample(records, choice);
        const [start] = stops;
        assert.equal(start.key, record.key);
        assert.ok(start.text.includes(record.name) && start.text.includes(change));
        assert.ok(start.text.includes(String(record.data[start.field])));
        if (!record.links.length) {
          assert.equal(record.key, 'bergen');
          assert.equal(stops.length, 1);
          assert.equal(to, null);
          continue;
        }
        assert.ok(recipients.includes(to));
        assert.equal(stops.at(-1).key, to);
        assert.ok(stops.length >= 3);
        for (let i = 1; i < stops.length; i++) {
          const {key,field,value,text} = stops[i];
          const prior = records[stops[i-1].key];
          assert.ok(prior.links.some(link => link.key === key), prior.name + ' → ' + key);
          assert.equal(value, records[key].data[field]);
          if (key !== to) assert.ok(text.includes(value));
        }
        const event = exampleEvent(record, 'updated', change);
        assert.equal(renderMessage(message, event, 'Slack').payload.text, start.text);
        const output = compileExport(instruction, records, record.key, event, context, to, fields);
        assert.equal(output.parts.map(p => p.value).join(''), stops.slice(1, -1).map(s => s.text).join(' '));
      }
    }
    assert.deepEqual(records, original);
  }
});

test('one Atlas event picks up different coverage and addresses across years', () => {
  for (const [date, contract, coverage, channel] of [
    ['now', 'C-204', '24 hours', '#platform'],
    ['past', 'C-171', 'Business hours', '#core-it']
  ]) {
    const records = inventory(date);
    const { stops } = buildExample(records, examplesFor(records.atlas)[0]);
    assert.deepEqual(stops.map(s => s.key), ['atlas', 'agreement', 'liv', 'platform']);
    assert.ok(stops[1].text.includes(contract));
    assert.equal(stops[1].value, coverage);
    assert.equal(stops[2].value, records.liv.data.email);
    assert.equal(stops[3].value, channel);
  }
});
