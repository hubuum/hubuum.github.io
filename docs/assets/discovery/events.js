// A local preview of a small, explicit subset of Hubuum's MiniJinja context.
// Templates are never executed. Only allowlisted data paths can be inserted.
export function exampleEvent(record, action, value) {
  const field = Object.keys(record.data)[0];
  const before = { id: record.id, name: record.name, data: record.data };
  const after = { ...before, data: { ...record.data } };
  if (action === 'updated') {
    const numeric = typeof before.data[field] === 'number';
    const next = value.trim();
    if (!next || (numeric && (!Number.isSafeInteger(Number(next)) || Number(next) < 1))) {
      throw new Error(numeric ? 'Use a positive whole number for cores.' : 'Enter a new value.');
    }
    after.data[field] = numeric ? Number(next) : next;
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
  return '{{ test_marker }}{{ entity_name }} {{ action }}\n' + label + ': ' +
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

const aliases = {
  Person: 'persons', Contact: 'contacts', Service: 'services', Contract: 'contracts',
  Group: 'groups', Vendor: 'vendors', Server: 'servers', Deployment: 'deployments', Location: 'locations'
};

export function suggestedStep(origin, action, attached) {
  const review = {
    atlas: 'Confirm support coverage for {{ source.name }} at the {{ source.data.tier }} tier.',
    agreement: 'Check the renewal date for {{ source.name }} against the {{ source.data.term }} term.',
    one: 'Check the capacity plan for {{ source.name }} with {{ source.data.cores }} cores.',
    two: 'Check the capacity plan for {{ source.name }} with {{ source.data.cores }} cores.',
    release: 'Confirm the release notes for {{ source.name }} match the {{ source.data.stage }} stage.',
    platform: 'Update the team directory for {{ source.name }} with {{ source.data.channel }}.',
    contact: 'Verify the renewal address for {{ source.name }} at {{ source.data.email }}.',
    vendor: 'Check the agreement with {{ source.name }} for {{ source.data.category }}.',
    owner: 'Confirm the responsibilities of {{ source.name }} as {{ source.data.role }}.',
    liv: 'Confirm who can approve renewals with {{ source.name }}.',
    oslo: 'Check the server inventory for site {{ source.data.site_code }}.',
    bergen: 'Check the server inventory for site {{ source.data.site_code }}.'
  };
  const text = [action === 'created' ? 'Verify the new record for {{ source.name }}.' : review[origin]];
  if (attached.has('agreement')) text.push('Review {{ agreement.name }} ({{ agreement.data.coverage }}).');
  if (attached.has('contact')) text.push('Ask {{ contact.name }} at {{ contact.data.email }}.');
  return text.join(' ');
}

// The editor shows short names. Expand each lookup into a scoped MiniJinja loop
// over the corresponding related_objects class alias. Only sample fields are valid.
export function compileExport(text, records, origin, event, attached, to, fields) {
  const values = new Map();
  const token = (key, field) => {
    const record = records[key];
    const name = key === origin ? 'source' : key;
    const data = key === origin ? event.after : record;
    const variable = name + '.' + field;
    const value = field === 'name' ? data.name : data.data[field.slice(5)];
    const placeholder = '{{ ' + variable + ' }}';
    const template = key === origin ? placeholder :
      '{% for ' + name + ' in source.reachable.' + aliases[record.kind] + ' if ' + name + '.id == ' + record.id + ' %}' +
      placeholder + '{% endfor %}';
    values.set(variable, {key, value, template});
    return template;
  };
  function row(key, field) {
    return token(key, 'name') + ' · ' + field + ' · ' + token(key, 'data.' + field);
  }
  const lines = [row(origin, Object.keys(event.after.data)[1])];
  token(origin, 'data.' + Object.keys(event.after.data)[0]);
  for (const key of attached) lines.push(row(key, fields[key]));
  if (to) lines.push('To ' + row(to, fields[to]));
  const parts = text.split(/({{[^{}]*}})/g).filter(Boolean).map(part => {
    if (part.startsWith('{{') && part.endsWith('}}')) {
      const field = part.slice(2, -2).trim();
      if (!values.has(field)) throw new Error('Attach the field for ' + field + ' or reset the next step.');
      return values.get(field);
    }
    if (/[{}]/.test(part)) throw new Error('Use the example fields in double braces for the next step.');
    return {value:part, template:part};
  });
  const template = [parts.map(part => part.template).join(''), ...lines].join('\n');
  return {parts, template, tokens:[...values.keys()]};
}
