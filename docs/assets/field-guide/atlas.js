// Fields and links used here from the v0.0.25 Atlas import. The examples run offline.
const services = {
  Atlas: { owner: 'Platform', environment: 'production', support: { hours: '24/7' } },
  Beacon: { owner: 'Operations', environment: 'staging' },
};
const hosts = [
  { name: 'web-01', site: 'Oslo', service: 'Atlas' },
  { name: 'web-02', site: 'Bergen', service: 'Atlas' },
  { name: 'worker-01', site: 'Oslo', service: 'Beacon' },
];

export function maintenance(site, productionOnly) {
  const paths = hosts.filter(host => host.site === site)
    .map(({ name, service }) => ({ name, service, ...services[service] }))
    .filter(path => !productionOnly || path.environment === 'production');
  const filters = [
    'related.site.class.name=Location',
    'related.site.object.name=' + site,
    'related.site.depth__lte=2',
  ];
  if (productionOnly) filters.push('json_data__equals=environment=production');
  return {
    paths,
    teams: new Set(paths.map(path => path.owner)).size,
    query: [
      'curl --fail --silent --show-error --get',
      '-H "Authorization: Bearer $HUBUUM_TOKEN"',
      ...filters.map(filter => `--data-urlencode "${filter}"`),
      '"$HUBUUM_URL/api/v1/classes/by-name/Service/objects"',
    ].join(' \\\n  '),
  };
}

// Simulate one proposed change: require a support object with string hours.
export function supportCheck(addHours) {
  const records = { ...services };
  if (addHours) records.Beacon = { ...records.Beacon, support: { hours: 'Weekdays, 9–5' } };
  const missing = Object.keys(records).filter(name => typeof records[name].support?.hours !== 'string');
  return { missing, hours: records.Beacon.support?.hours, total: Object.keys(records).length };
}
