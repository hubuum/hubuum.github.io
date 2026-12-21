import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { dates, guideAt } from '../docs/assets/field-guide/observatory.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const article = read('../docs/observatory.md');
const { records } = guideAt();

test('documentation links, class table and JSON examples match the interactive demo', () => {
  const linked = new Set();
  for (const [, name, key, period] of article.matchAll(/\[([^\]]+)\]\(demo\.md\?object=(\w+)&period=(\d+)(?:#automation)?\)/g)) {
    assert.ok(dates[period], period);
    assert.ok(records[key], key);
    if (name === records[key].name) linked.add(key);
  }
  assert.deepEqual(linked, new Set(Object.keys(records)));
  for (const [key, { kind, name, fields }] of Object.entries(records)) {
    const row = article.split('\n').find(line => line.startsWith('| ' + kind + ' |'));
    assert.ok(row.includes('[' + name + '](demo.md?object=' + key + '&period=' + (dates.length - 1) + ')'));
    assert.ok(row.endsWith('| ' + fields.Source + ' | ' + fields.Validation + ' |'));
  }
  const examples = Array.from(article.matchAll(/```json\n([\s\S]*?)\n```/g), match => JSON.parse(match[1]));
  assert.deepEqual(examples, [records.contract.data, records.ingrid.data]);
});

test('the downloadable dry run includes each object and each undirected link exactly once', () => {
  const data = read('../docs/assets/field-guide/observatory.import.json');
  const generator = fileURLToPath(new URL('../scripts/observatory-import.mjs', import.meta.url));
  assert.equal(data, execFileSync(process.execPath, [generator], { encoding: 'utf8' }));
  const { graph, dry_run, mode } = JSON.parse(data);
  assert.equal(dry_run, true);
  assert.equal(mode.collision_policy, 'abort');
  assert.equal(graph.objects.length, Object.keys(records).length);
  assert.equal(graph.classes.length, new Set(Object.values(records).map(r => r.kind)).size);
  const edges = new Set();
  for (const [id, { name, kind, fields, data, links }] of Object.entries(records)) {
    const item = graph.objects.find(o => o.ref === 'object:' + id);
    const type = graph.classes.find(c => c.ref === item.class_ref);
    assert.equal(item.name, name);
    assert.deepEqual(item.data, data);
    assert.equal(type.name, kind);
    assert.equal(type.validate_schema, fields.Validation === 'JSON Schema');
    if (type.validate_schema) {
      for (const key of type.json_schema.required) assert.equal(typeof data[key], type.json_schema.properties[key].type);
    }
    for (const other of links) edges.add(['object:' + id, 'object:' + other].sort().join('/'));
  }
  const classes = new Map(graph.objects.map(o => [o.ref, o.class_ref]));
  for (const { from_object_ref: from, to_object_ref: to } of graph.object_relations) {
    assert.ok(edges.delete([from, to].sort().join('/')), from + ' / ' + to);
    assert.ok(graph.class_relations.some(r => r.from_class_ref === classes.get(from) && r.to_class_ref === classes.get(to)));
  }
  assert.equal(edges.size, 0);
});
