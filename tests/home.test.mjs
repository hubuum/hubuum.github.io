import assert from 'node:assert/strict';
import test from 'node:test';
import { maintenance, supportCheck } from '../docs/assets/field-guide/atlas.js';
import { dates, dispatchesAt, dispatchParams, guideAt, inventory } from '../docs/assets/field-guide/observatory.js';
import { examplesFor } from '../docs/assets/field-guide/events.js';

test('every printed event and simulator destination follow the selected snapshot', () => {
  for (const [period] of dates.entries()) {
    const { records } = guideAt(period);
    for (const id of ['antenna', 'antenna12']) {
      const { [id]: asset, contract } = inventory(period);
      const events = dispatchesAt(period, id);
      const [repair, renewal, inspection] = events;
      assert.equal(repair.to, asset.team.channel);
      assert.ok(repair.message.includes(contract.manager.email));
      assert.equal(renewal.to, contract.manager.channel);
      assert.ok(renewal.message.includes(contract.manager.name));
      assert.equal(inspection.to, asset.team.channel);
      assert.ok(inspection.message.includes(asset.site.name));
      for (const [index, event] of events.entries()) {
        assert.ok(event.message.includes(asset.name));
        const params = dispatchParams(period, id, index);
        assert.equal(params.get('period'), String(period));
        const origin = params.get('object');
        assert.equal(origin, index === 1 ? 'contract' : id);
        const example = examplesFor(records, origin)[Number(params.get('example'))];
        assert.equal(example.change, ['Repair requested', 'Renewed', 'Inspection scheduled'][index]);
        assert.equal(records[example.to].data.channel, event.to);
      }
    }
  }
});

test('Atlas shows the hosts, services and owners for each maintenance site', () => {
  const oslo = maintenance('Oslo', false);
  assert.equal(oslo.teams, 2);
  assert.deepEqual(oslo.paths.map(p => [p.name, p.service, p.owner]), [
    ['web-01', 'Atlas', 'Platform'], ['worker-01', 'Beacon', 'Operations'],
  ]);
  const bergen = maintenance('Bergen', false);
  assert.equal(bergen.teams, 1);
  assert.deepEqual(bergen.paths.map(p => [p.name, p.service, p.owner]), [['web-02', 'Atlas', 'Platform']]);
});

test('the production filter and maintenance site are reflected in the displayed query', () => {
  for (const site of ['Oslo', 'Bergen']) {
    for (const production of [false, true]) {
      const { paths, query } = maintenance(site, production);
      assert.match(query, /classes\/by-name\/Service\/objects/);
      assert.ok(query.includes('related.site.class.name=Location'));
      assert.ok(query.includes('related.site.object.name=' + site));
      assert.ok(query.includes('related.site.depth__lte=2'));
      assert.equal(query.includes('json_data__equals=environment=production'), production);
      if (production) assert.deepEqual(paths.map(p => p.service), ['Atlas']);
    }
  }
});

test('requiring support hours flags Beacon until the simulated fix, without changing Atlas data', () => {
  const original = supportCheck(false);
  assert.deepEqual(original, { hours: undefined, total: 2, missing: ['Beacon'] });
  assert.deepEqual(supportCheck(true), { hours: 'Weekdays, 9–5', total: 2, missing: [] });
  assert.deepEqual(supportCheck(false), original);
  assert.equal(maintenance('Oslo', false).paths.find(p => p.service === 'Beacon').support, undefined);
});
