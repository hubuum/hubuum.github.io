import { fields } from './inventory.js?v=15';
import { exampleEvent, renderMessage, compileExport } from './events.js?v=3';

// Each line pairs a related object with its part of the final message.
const lines = {
  service: ['atlas', 'Review the impact on {{ atlas.name }} in {{ atlas.data.environment }}.'],
  capacity: ['atlas', 'Update the capacity plan for {{ atlas.name }} ({{ atlas.data.environment }}).'],
  vendor: ['vendor', 'Please confirm the new term for {{ vendor.data.category }} with {{ vendor.name }}.'],
  renew: ['atlas', 'Plan an earlier renewal for {{ atlas.name }} ({{ atlas.data.environment }}).'],
  resize: ['agreement', 'Confirm that {{ agreement.name }} still covers this configuration ({{ agreement.data.coverage }}).'],
  archive: ['atlas', 'Update the deployment history for {{ atlas.name }} in {{ atlas.data.environment }}.'],
  rollback: ['atlas', 'Check which version of {{ atlas.name }} is running in {{ atlas.data.environment }}.'],
  channel: ['agreement', 'Use the new channel for updates on {{ agreement.name }} ({{ agreement.data.coverage }}).'],
  releases: ['release', 'Redirect notices for releases such as {{ release.name }} ({{ release.data.stage }}) to the new channel.'],
  approver: ['platform', 'Confirm the new renewal approver in {{ platform.data.channel }}.'],
  team: ['platform', 'Post an update in {{ platform.data.channel }}.'],
  one: ['one', 'Update the site for {{ one.name }} ({{ one.data.cores }} cores).'],
  two: ['two', 'Update the site for {{ two.name }} ({{ two.data.cores }} cores).'],
  renewal: ['agreement', 'Update the renewal details for {{ agreement.name }} ({{ agreement.data.coverage }}).'],
  deployment: ['release', 'Check the release notes for {{ release.name }} ({{ release.data.stage }}).']
};

// The explanation, route and address all refer to the same inventory snapshot.
export function examplesFor(records, key) {
  const record = records[key];
  const { platform, vendor, atlas } = records;
  const agreement = records[atlas.links.find(link => link.verb === 'covered by').key];
  const manager = records[agreement.links.find(link => link.verb === 'managed by').key];
  const support = {
    cover: [agreement.key, `The support window under {{ ${agreement.key}.name }} is {{ ${agreement.key}.data.coverage }}.`],
    manager: [manager.key, `Ask {{ ${manager.key}.name }} at {{ ${manager.key}.data.email }} to confirm the new tier is covered.`]
  };
  const server = record.links.find(link => records[link.key].kind === 'Server')?.key;

  function choice(label, to, via, reason, change = record.change) {
    if (!record.links.length) {
      to = null;
      via = [];
      reason = 'No one can be notified. Bergen has no linked server at this point.';
    }
    const inputs = via.map(id => support[id] || lines[id]);
    return {
      origin: key, label, change: String(change),
      route: to ? [key, ...inputs.map(([id]) => id), to] : [key],
      instruction: inputs.map(([, sentence]) => sentence).join(' '),
      to, recipient: to ? records[to].name : '', reason
    };
  }

  const scenarios = {
    atlas: () => [
      choice('Tier is raised to Critical', 'platform', ['cover', 'manager'],
        `owns ${atlas.name} and needs to confirm the new coverage with ${manager.name}.`),
      choice('Tier is lowered to Basic', 'owner', ['team'],
        `leads ${platform.name} and needs to tell the team about the reduced support level.`, 'Basic')
    ],
    agreement: () => [
      choice('Contract is extended to 24 months', 'contact', ['vendor'],
        `handles ${agreement.name} for ${vendor.name} and needs to confirm the new term.`),
      choice('Contract is shortened to 3 months', 'platform', ['renew'],
        `owns ${atlas.name} and needs to plan for an earlier renewal.`, '3 months')
    ],
    Server: () => [
      choice(`Server is upgraded to ${record.change} cores`, 'owner', ['capacity', 'team'],
        `leads ${platform.name} and needs to update the capacity plan for ${atlas.name}.`),
      choice('Server is scaled down to 2 cores', 'liv', ['service', 'resize'],
        `manages ${agreement.name} and needs to check whether the smaller server is covered.`, 2)
    ],
    Location: () => [
      choice(`Site code is changed to ${record.change}`, 'platform', [server, 'service'],
        `owns ${atlas.name} and needs the new code to locate ${records[server]?.name}.`),
      choice('A backup site code is assigned', 'owner', [server, 'service', 'team'],
        `leads ${platform.name} and needs to share the backup code for ${records[server]?.name}.`, record.data.site_code + '-DR')
    ],
    release: () => [
      choice('Release is archived', 'platform', ['archive'],
        `owns ${atlas.name} and needs to update its deployment records.`),
      choice('Release is rolled back', 'owner', ['rollback', 'team'],
        `released ${record.name} and needs to tell ${platform.name} which version is running.`, 'Rolled back')
    ],
    vendor: () => [
      choice('Support is expanded to managed services', 'liv', ['renewal'],
        `manages ${agreement.name} and needs to include the new services at renewal.`),
      choice('Support is limited to advice', 'contact', ['cover'],
        `is the contact at ${vendor.name} and needs to confirm what ${agreement.name} still covers.`, 'Advisory only')
    ],
    contact: () => [
      choice(`${record.name} switches to the renewals inbox`, 'liv', ['renewal'],
        `manages ${agreement.name} and needs the new address for renewal notices.`),
      choice(`${record.name} switches to the support inbox`, 'platform', ['cover', 'service'],
        `owns ${atlas.name} and needs the new address for support requests under ${agreement.name}.`,
        record.data.email.replace(/^[^@]+/, 'support'))
    ],
    platform: () => [
      choice('Team channel is moved to #engineering', 'owner', ['service', 'releases'],
        `leads ${platform.name} and needs to redirect release notices for ${atlas.name}.`),
      choice('Team updates are moved to #atlas', 'liv', ['service', 'channel'],
        `manages ${agreement.name} and needs to send contract updates to the new channel.`, '#atlas')
    ],
    owner: () => [
      choice('Team lead becomes head of engineering', 'liv', ['approver'],
        `is the liaison for ${platform.name} and needs to confirm who now approves renewals.`),
      choice('Team lead takes over releases', 'platform', ['deployment', 'service'],
        `owns ${atlas.name} and needs to know who coordinates releases.`, 'Release lead')
    ],
    liv: () => [
      choice(`${record.name} becomes procurement lead`, 'contact', ['renewal'],
        `handles ${agreement.name} for ${vendor.name} and needs to update the renewal contact.`),
      choice(`${record.name} becomes vendor liaison`, 'platform', ['cover', 'service'],
        `owns ${atlas.name} and needs to know who handles questions about ${agreement.name}.`, 'Vendor liaison')
    ]
  };
  return (scenarios[key] || scenarios[record.kind])().map((item, index) => ({ ...item, index }));
}

export function buildExample(records, choice) {
  const { origin, change, route, instruction, to, index } = choice;
  const record = records[origin];
  const event = exampleEvent(record, 'updated', change);
  const field = Object.keys(record.data)[0];
  const before = '{{ before.data.' + field + ' }}';
  const after = '{{ after.data.' + field + ' }}';
  const messages = {
    tier: '{{ entity_name }} was ' + (index === 0 ? 'upgraded' : 'downgraded') + ' from ' + before + ' to ' + after + '.',
    term: '{{ entity_name }} was ' + (index === 0 ? 'extended' : 'shortened') + ' from ' + before + ' to ' + after + '.',
    cores: '{{ entity_name }} was resized from ' + before + ' to ' + after + ' CPU cores.',
    site_code: 'The site code for {{ entity_name }} was changed from ' + before + ' to ' + after + '.',
    stage: '{{ entity_name }} was marked “' + after + '” in ' + before + '.',
    category: 'The service category for {{ entity_name }} was changed from ' + before + ' to ' + after + '.',
    channel: 'The channel for {{ entity_name }} was moved from ' + before + ' to ' + after + '.',
    email: '{{ entity_name }} switched from ' + before + ' to ' + after + '.',
    role: '{{ entity_name }} moved from ' + before + ' to ' + after + '.'
  };
  const message = messages[field];
  const context = new Set(route.slice(1, -1));
  const example = { ...choice, message, context };
  if (!to) return { ...example, delivery: null };
  const changeText = renderMessage(message, event, 'Slack').payload.text;
  const { parts } = compileExport(instruction, records, origin, event, context, to, fields);
  const content = [{ value: changeText + ' ' }, ...parts];
  const delivery = {
    address: records[to].data[fields[to]],
    content,
    text: content.map(part => part.value).join('')
  };
  return { ...example, delivery };
}
