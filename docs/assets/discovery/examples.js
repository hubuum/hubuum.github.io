import { fields } from './inventory.js?v=3';
import { exampleEvent, renderMessage, compileExport } from './events.js?v=3';

// A line in the receiving integration's template is revealed at each stop.
// Each path follows direct links in the selected snapshot, in reading order.
const lines = {
  cover: ['agreement', 'Check the support window on {{ agreement.name }} ({{ agreement.data.coverage }}).'],
  manager: ['liv', 'Confirm the new tier with {{ liv.name }} at {{ liv.data.email }}.'],
  service: ['atlas', 'Review the impact on {{ atlas.name }} in {{ atlas.data.environment }}.'],
  capacity: ['atlas', 'Update the capacity plan for {{ atlas.name }} ({{ atlas.data.environment }}).'],
  vendor: ['vendor', 'Please confirm the new {{ vendor.data.category }} term with {{ vendor.name }}.'],
  team: ['platform', 'Post an update in {{ platform.data.channel }}.'],
  server: ['one', 'Update the site for {{ one.name }} ({{ one.data.cores }} cores).'],
  second: ['two', 'Update the site for {{ two.name }} ({{ two.data.cores }} cores).'],
  renewal: ['agreement', 'Update the renewal details for {{ agreement.name }} ({{ agreement.data.coverage }}).'],
  deployment: ['release', 'Check the release notes for {{ release.name }} ({{ release.data.stage }}).']
};

// The same templates are used for the animation and the optional editor.
const scenarios = {
  atlas: [
    ['Raise service tier', 'platform', ['cover', 'manager']],
    ['Lower service tier', 'owner', ['team'], 'Basic']
  ],
  agreement: [
    ['Extend contract', 'contact', ['vendor']],
    ['Shorten contract', 'platform', ['service'], '3 months']
  ],
  Server: [
    ['Add CPU cores', 'owner', ['capacity', 'team']],
    ['Reduce CPU cores', 'liv', ['service', 'cover'], 2]
  ],
  Location: [
    ['Rename site code', 'platform', ['server', 'service']],
    ['Assign backup code', 'owner', ['server', 'service', 'team'], data => data.site_code + '-DR']
  ],
  release: [
    ['Archive release', 'platform', ['service']],
    ['Roll back release', 'owner', ['service', 'team'], 'Rolled back']
  ],
  vendor: [
    ['Expand support', 'liv', ['renewal']],
    ['Limit support', 'contact', ['cover'], 'Advisory only']
  ],
  contact: [
    ['Use renewals inbox', 'liv', ['renewal']],
    ['Use support inbox', 'platform', ['cover', 'service'], data => data.email.replace(/^[^@]+/, 'support')]
  ],
  platform: [
    ['Move team channel', 'owner', ['service', 'deployment']],
    ['Open project channel', 'liv', ['service', 'cover'], '#atlas']
  ],
  owner: [
    ['Promote team lead', 'liv', ['team']],
    ['Assign release lead', 'platform', ['deployment', 'service'], 'Release lead']
  ],
  liv: [
    ['Promote to lead', 'contact', ['renewal']],
    ['Assign vendor liaison', 'platform', ['cover', 'service'], 'Vendor liaison']
  ]
};

export function examplesFor(record) {
  const choices = scenarios[record.key] || scenarios[record.kind];
  return choices.map(([label, recipient, route, value = record.change], index) => {
    const change = typeof value === 'function' ? value(record.data) : String(value);
    const to = record.links.length ? recipient : null;
    const steps = to ? route.map(id => lines[id === 'server' && record.key === 'bergen' ? 'second' : id]) : [];
    return { label, index, origin: record.key, change, steps, to };
  });
}

export function buildExample(records, choice) {
  const { origin, change, steps, to } = choice;
  const record = records[origin];
  const event = exampleEvent(record, 'updated', change);
  const field = Object.keys(record.data)[0];
  const before = '{{ before.data.' + field + ' }}';
  const after = '{{ after.data.' + field + ' }}';
  const messages = {
    tier: '{{ entity_name }} moved from the ' + before + ' tier to ' + after + '.',
    term: 'The term for {{ entity_name }} changed from ' + before + ' to ' + after + '.',
    cores: '{{ entity_name }} went from ' + before + ' to ' + after + ' CPU cores.'
  };
  const message = messages[field] || '{{ entity_name }} · ' + field.replaceAll('_', ' ') + ' changed from ' + before + ' to ' + after + '.';
  const context = new Set(steps.map(([key]) => key));
  const stops = [{
    key: origin, field, value: field === 'email' ? change : record.data[field] + ' → ' + change,
    text: renderMessage(message, event, 'Slack').payload.text
  }];
  for (const [key, sentence] of steps) {
    const { parts } = compileExport(sentence, records, origin, event, context, to, fields);
    stops.push({ key, field: fields[key], value: records[key].data[fields[key]], text: parts.map(p => p.value).join('') });
  }
  if (to) stops.push({ key: to, field: fields[to], value: records[to].data[fields[to]] });
  return { ...choice, stops, message, instruction: steps.map(([, sentence]) => sentence).join(' '), context };
}
