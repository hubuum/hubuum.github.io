// A fictional collection. Groups and contacts here are inventory objects, not access grants.
export const timeline = [
  'Last year', '10 months ago', '8 months ago', '6 months ago',
  '4 months ago', '2 months ago', 'Today'
];

export function inventory(period) {
  const step = period === 'past' ? 0 : period === 'now' ? timeline.length - 1 : period;
  const upgraded = step >= 1;
  const newTeam = step >= 2;
  const newContract = step >= 3;
  const secondSite = step >= 4;
  const business = step >= 5;
  const release = ['v3.8', 'v3.9', 'v4.0', 'v4.0', 'v4.0', 'v4.1', 'v4.2'][step];
  const records = {};
  function add(key, id, name, kind, source, fields, change) {
    const data = Object.fromEntries(fields);
    records[key] = { key, id, name, kind, source, data, change, links: [] };
  }
  add('atlas', 1, 'Atlas', 'Service', 'Hubuum',
    [['tier', business ? 'Business' : 'Standard'], ['environment', 'Production']], 'Critical');
  add('platform', 2, newTeam ? 'Platform' : 'Core IT', 'Group', 'Team directory',
    [['channel', newTeam ? '#platform' : '#core-it'], ['coverage', 'Weekdays']], '#engineering');
  add('liv', 3, 'Liv Berg', 'Person', 'Team directory',
    [['role', newTeam ? 'Contract manager' : 'Buyer'], ['email', 'liv@example.org']], 'Procurement lead');
  add('owner', 4, newTeam ? 'Ada Vik' : 'Ivo Sol', 'Person', 'Team directory',
    [['role', 'Team lead'], ['email', newTeam ? 'ada@example.org' : 'ivo@example.org']], 'Head of engineering');
  add('agreement', newContract ? 204 : 171, newContract ? 'C-204' : 'C-171', 'Contract', 'Procurement',
    [['term', newContract ? '12 months' : '6 months'], ['coverage', newContract ? '24 hours' : 'Business hours']], '24 months');
  add('vendor', newContract ? 6 : 16, newContract ? 'Fjord IT' : 'Nord IT', 'Vendor', 'Procurement',
    [['category', 'Software support'], ['region', 'Norway']], 'Managed services');
  add('contact', newContract ? 7 : 17, newContract ? 'Mia Lund' : 'Jon Dahl', 'Contact', 'Vendor directory',
    [['email', newContract ? 'mia@fjord.example' : 'jon@nord.example'], ['role', 'Account manager']],
    newContract ? 'renewals@fjord.example' : 'renewals@nord.example');
  add('one', 8, 'web-01', 'Server', 'Server inventory',
    [['cores', upgraded ? 8 : 4], ['memory_gib', upgraded ? 32 : 16]], 16);
  if (secondSite) add('two', 9, 'web-02', 'Server', 'Server inventory',
    [['cores', 4], ['memory_gib', 16]], 8);
  add('oslo', 10, 'Oslo', 'Location', 'Facilities',
    [['site_code', 'OSL'], ['country', 'Norway']], 'OSL-01');
  add('bergen', 11, 'Bergen', 'Location', 'Facilities',
    [['site_code', 'BGO'], ['country', 'Norway']], 'BGO-01');
  add('release', [18, 19, 20, 20, 20, 21, 12][step], release, 'Deployment', 'Release pipeline',
    [['stage', 'Production'], ['strategy', newTeam ? 'Rolling' : 'Blue-green']], 'Archived');

  function connect(a, forward, b, reverse) {
    records[a].links.push({ key: b, verb: forward });
    records[b].links.push({ key: a, verb: reverse });
  }
  connect('atlas', 'runs on', 'one', 'hosts');
  connect('atlas', 'covered by', 'agreement', 'covers');
  connect('atlas', 'owned by', 'platform', 'owns');
  if (secondSite) connect('atlas', 'runs on', 'two', 'hosts');
  connect('atlas', 'deployed as', 'release', 'deploys');
  connect('agreement', 'managed by', 'liv', 'manages');
  connect('agreement', 'signed with', 'vendor', 'signed');
  connect('agreement', 'contact', 'contact', 'handles');
  connect('contact', 'works at', 'vendor', 'employs');
  connect('platform', 'led by', 'owner', 'leads');
  connect('platform', 'liaison', 'liv', 'liaison for');
  connect('release', 'released by', 'owner', 'released');
  connect('one', 'located in', 'oslo', 'home to');
  if (secondSite) {
    connect('two', 'located in', 'bergen', 'home to');
  }
  return records;
}

// Both maps briefly highlight the records affected by a change of date.
export function changedKeys(before, after) {
  return Object.keys(after).filter(key => {
    const old = before[key];
    const next = after[key];
    return !old || old.name !== next.name || JSON.stringify(old.data) !== JSON.stringify(next.data) ||
      JSON.stringify(old.links) !== JSON.stringify(next.links);
  });
}

// Reuse the same real edges for the visible trails and the simulated related-object export.
export function pathsFrom(records, start) {
  const paths = new Map([[start, [start]]]);
  for (const [id, path] of paths) {
    for (const { key } of records[id].links) {
      if (!paths.has(key)) paths.set(key, [...path, key]);
    }
  }
  return paths;
}

export function trailAt(records, trail) {
  // The timeline follows equivalent roles (e.g. the contract that covered Atlas).
  // A server that didn't exist can't be in the historical trail.
  if (!trail.length) return [];
  const selected = trail.at(-1);
  if (!records[selected]) return ['atlas'];
  let index = trail.length - 1;
  while (index > 0 && records[trail[index]].links.some(link => link.key === trail[index - 1])) index--;
  return trail.slice(index);
}

export function counts(records) {
  const all = Object.values(records);
  return {
    objects: all.length,
    classes: new Set(all.map(record => record.kind)).size,
    sources: new Set(all.map(record => record.source)).size,
    links: all.reduce((sum, record) => sum + record.links.length, 0) / 2
  };
}

// One illustrative attachment per object, in display order.
export const recipients = ['platform','liv','owner','contact'];
export const fields = {
  agreement: 'coverage', contact: 'email', liv: 'email', platform: 'channel',
  atlas: 'environment', vendor: 'category', release: 'stage', owner: 'email',
  one: 'cores', two: 'cores', oslo: 'site_code', bergen: 'site_code'
};
