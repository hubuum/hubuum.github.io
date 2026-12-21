// A local preview of a small, explicit subset of Hubuum's MiniJinja context.
// Templates are never executed. Only allowlisted data paths can be inserted.
export function exampleEvent(record, action, value) {
  const field = Object.keys(record.data)[0];
  const before = { id: record.id, name: record.name, data: record.data };
  const after = { ...before, data: { ...record.data } };
  if (action === 'updated') {
    const next = value.trim();
    if (!next) throw new Error('Enter a new value.');
    after.data[field] = next;
    if (after.data[field] === before.data[field]) throw new Error('Choose a value different from the current one.');
  }
  return {
    entity_type: 'object', action, entity_id: record.id, entity_name: record.name,
    summary: "Object '" + record.name + "' " + action,
    before: action === 'created' ? null : before, after
  };
}

export function defaultMessage(record, action) {
  const field = Object.keys(record.data)[0];
  const token = side => '{{ ' + side + '.data.' + field + ' }}';
  const label = field.replaceAll('_', ' ');
  return '{{ test_marker }}{{ entity_name }} was {{ action }}.\n' + label[0].toUpperCase() + label.slice(1) + ': ' +
    (action === 'updated' ? token('before') + ' → ' : '') + token('after');
}

export function variables(event) {
  const { entity_name, entity_type, entity_id, action, summary } = event;
  const entries = { test_marker: '[TEST] ', entity_name, action, summary, entity_id, entity_type };
  for (const side of ['before', 'after']) {
    if (!event[side]) continue;
    for (const [key, value] of Object.entries(event[side].data)) entries[side + '.data.' + key] = value;
  }
  return entries;
}

export function renderMessage(text, event, destination) {
  const values = variables(event);
  const expressions = [];
  const message = text.split(/({{[^{}]*}})/g).map(part => {
    if (!part) return '';
    if (part.startsWith('{{') && part.endsWith('}}')) {
      const field = part.slice(2, -2).trim();
      if (!Object.hasOwn(values, field)) throw new Error('Unknown field. Insert one of the example fields below.');
      expressions.push(field);
      return String(values[field]);
    }
    if (/[{}]/.test(part)) throw new Error('Use double braces around each field, for example {{ summary }}.');
    expressions.push(JSON.stringify(part));
    return part;
  }).join('');
  if (!message.trim()) throw new Error('Enter some text or insert an event field.');
  if (destination === 'Discord' && message.length > 1900) throw new Error('Shorten the Discord message to 1,900 characters.');
  const key = destination === 'Discord' ? 'content' : 'text';
  const extra = destination === 'Discord' ? { allowed_mentions: { parse: [] } } : {};
  const payload = { object_id: event.entity_id, [key]: message, ...extra };
  const body = '{"object_id": {{ entity_id | tojson }}, "' + key + '": {{ (' + expressions.join(' ~ ') + ') | tojson }}' +
    (destination === 'Discord' ? ', "allowed_mentions": {"parse": []}' : '') + '}';
  return { payload, body };
}

export function delivery(event, filter, response) {
  if (filter !== 'any' && event.action !== filter) return [];
  return response === 'retry' ? [503, 200] : [200];
}

export function pathsFrom(records, origin) {
  const paths = new Map([[origin, [origin]]]);
  for (const [key, path] of paths) {
    for (const linked of records[key].links) {
      if (!paths.has(linked)) paths.set(linked, [...path, linked]);
    }
  }
  return paths;
}

// Each example chooses a recipient and a next step using this date’s relationships.
export function examplesFor(records, key) {
  const record = records[key];
  const linked = kind => record.links.find(id => records[id].kind === kind);
  const example = (title, change, to, reason, step) => ({ title, change, to, reason, step });
  switch (record.kind) {
    case 'Equipment': {
      const manager = records.contract.links.find(id => records[id].kind === 'Person');
      const team = linked('Group');
      const site = linked('Site');
      return [
        example('A repair is requested', 'Repair requested', team, 'needs approval to arrange the repair.',
          'Ask {{ ' + manager + '.name }} at {{ ' + manager + '.data.email }} to approve repairs under {{ contract.data.number }} ({{ contract.data.coverage }}).'),
        example('An inspection is scheduled', 'Inspection scheduled', team, 'needs to arrange site access.',
          'Arrange access to {{ ' + site + '.name }} for the inspection of {{ source.name }}. Check the access status before travelling.'),
      ];
    }
    case 'Contract':
      return [
        example('A contract is renewed', 'Renewed', 'procurement', 'needs the signed copy for its records.',
          'File the signed copy of {{ source.data.number }} with {{ ' + linked('Person') + '.name }}. Confirm the coverage terms.'),
        example('Cover is under review', 'Under review', linked('Person'), 'manages this contract and needs to check coverage.',
          'Check {{ source.data.number }} for ' + record.links.filter(id => records[id].kind === 'Equipment')
            .map(id => '{{ ' + id + '.name }}').join(' and ') + ' before approving the change.'),
      ];
    case 'Person':
      return [
        example('A role is changed', 'Senior adviser', 'procurement', 'keeps the approval list up to date.',
          'Confirm the new responsibilities with {{ source.name }} at {{ source.data.email }}.'),
        example('Leave is scheduled', 'On leave', 'procurement', 'needs to find someone to cover pending requests.',
          'Assign a deputy for {{ source.name }} and update the rota in {{ procurement.data.channel }}.'),
      ];
    case 'Site':
      return [
        example('Site access is restricted', 'Restricted', linked('Group'), 'coordinates access for visitors.',
          'Check upcoming visits to {{ source.name }} and issue temporary passes where needed.'),
        example('A site closure is scheduled', 'Closure planned', linked('Group'), 'must reschedule visits.',
          'Move planned work at {{ source.name }} to a day when the site is open.'),
      ];
    case 'Group': {
      if (!pathsFrom(records, key).has('procurement')) {
        return [
          example('Weekend cover is added', 'Every day', key, 'needs to assign people to the new shifts.',
            'Update the weekend rota for {{ source.name }} at {{ ' + linked('Site') + '.name }}.'),
          example('Support hours are reduced', 'Mornings only', key, 'needs to update the site’s opening hours.',
            'Post the new hours for {{ ' + linked('Site') + '.name }} in {{ source.data.channel }}.'),
        ];
      }
      const to = key === 'procurement' ? records.contract.links.find(id => records[id].kind === 'Person') : 'procurement';
      return [
        example('Weekend cover is added', 'Every day', to, 'coordinates support hours with the team.',
          'Confirm the weekend rota with {{ source.name }} in {{ source.data.channel }}.'),
        example('Support hours are reduced', 'Mornings only', to, 'needs to confirm who handles afternoon requests.',
          'Arrange afternoon cover with {{ source.name }} in {{ source.data.channel }}.'),
      ];
    }
  }
}

// Only values reachable from the selected record are available to the integration.
// The webhook itself receives only the event fields, never the linked records.
export function relatedFields(records, origin, event) {
  const fields = new Map();
  for (const [key, path] of pathsFrom(records, origin)) {
    const record = key === origin ? event.after : records[key];
    const prefix = key === origin ? 'source' : key;
    fields.set(prefix + '.name', { key, path, value: record.name });
    for (const [field, value] of Object.entries(record.data)) {
      fields.set(prefix + '.data.' + field, { key, path, value });
    }
  }
  return fields;
}

export function simulate(records, origin, settings) {
  const { action, value, message, destination, filter, response, to, step } = settings;
  const event = exampleEvent(records[origin], action, value);
  const transport = renderMessage(message, event, destination);
  const attempts = delivery(event, filter, response);
  const fields = relatedFields(records, origin, event);
  if (!attempts.length) return { event, attempts, fields, transport, inputs: [], ticket: {
    title: 'Subscription skipped', message: 'The subscription excludes this action. Change the subscription or trigger to try again.',
    to: '', sources: {},
  } };
  const recipient = records[to];
  const address = recipient?.data.email || recipient?.data.channel;
  const route = fields.get((to === origin ? 'source' : to) + '.name')?.path;
  if (!address || !route || (to === origin && recipient.kind !== 'Group')) {
    throw new Error('Choose a related person or group.');
  }
  const inputs = new Map([['source.name', fields.get('source.name')]]);
  const instruction = step.split(/({{[^{}]*}})/g).map(part => {
    if (part.startsWith('{{') && part.endsWith('}}')) {
      const field = part.slice(2, -2).trim();
      if (!fields.has(field)) throw new Error('Insert a field from the selected inventory.');
      inputs.set(field, fields.get(field));
      return fields.get(field).value;
    }
    if (/[{}]/.test(part)) throw new Error('Use double braces around each record field.');
    return part;
  }).join('');
  const sources = {};
  for (const { key } of inputs.values()) {
    const record = records[key];
    const source = record.fields.Source;
    if (!sources[source]) sources[source] = new Set();
    sources[source].add(record.name);
  }
  const ticket = {
    title: event.entity_name, to: address,
    message: [transport.payload.text ?? transport.payload.content, instruction].filter(Boolean).join('\n'),
    sources: Object.fromEntries(Object.entries(sources).map(([source, names]) => [source, [...names].join(', ')])),
  };
  return { event, attempts, fields, transport, route, inputs: [...inputs], ticket };
}
