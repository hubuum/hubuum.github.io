import './inventory.js';
import { explore, guide, printer } from './guide.js';
import { dates, dispatchesAt, dispatchParams } from './observatory.js';
import { defaultMessage, examplesFor, exampleEvent, pathsFrom, simulate, variables } from './events.js';

const $ = selector => document.querySelector(selector);
const print = printer();
const search = $('#search');
const nodes = new Map();
const events = [...document.querySelectorAll('.events button')];
let view, examples, choice = 0;

// Two sites on the left, the equipment they host, its agreements, then the people on the right.
const points = {
  north: [12, 12], field: [12, 37], engineering: [12, 63], south: [12, 88],
  antenna: [37, 24], antenna12: [37, 76], insurance: [63, 16], contract: [63, 84],
  olav: [88, 16], procurement: [77, 50], ingrid: [88, 84],
};
const icons = {
  Equipment: 'M3 5a11 11 0 0 0 16 16L3 5ZM11 13l7-7m-4 1 4-1-1 4M8 18l-2 4h9l-2-3',
  Contract: 'M5 2h10l4 4v16H5ZM14 2v5h5M8 11h8m-8 4h6m-6 4 3-2 2 1 3-2',
  Person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0',
  Group: 'M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6 21a6 6 0 0 1 12 0M5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19q0-4 4-5m16 5q0-4-4-5',
  Site: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
};

function drawMap() {
  const { records, id, open } = view;
  const selected = records[id];
  const lines = [];
  for (const [key, [x, y]] of Object.entries(points)) {
    const record = records[key];
    if (!nodes.has(key)) {
      const node = document.createElement('button');
      node.type = 'button';
      node.style.left = x + '%';
      node.style.top = y + '%';
      node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[record.kind] + '"/></svg>';
      const label = document.createElement('span');
      label.textContent = record.name;
      node.append(label);
      node.setAttribute('aria-label', record.name + ' · ' + record.kind);
      node.onclick = () => { search.value = ''; open(key); };
      nodes.set(key, node);
      $('#nodes').append(node);
    }
    const node = nodes.get(key);
    node.setAttribute('aria-pressed', String(id === key));
    node.classList.toggle('adjacent', selected.links.includes(key));
    for (const other of record.links) {
      if (other < key) continue;
      const [a, b] = points[other];
      const direct = id === key || id === other;
      const via = selected.query?.ids.some(target =>
        (target === key && selected.links.includes(other)) || (target === other && selected.links.includes(key)));
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      // Route the two historical links around Procurement and Engineering.
      const bend = key === 'contract' && other === 'olav' ? 'Q 101 54' :
        key === 'antenna' && other === 'south' ? 'Q 29 71' : 'L';
      line.setAttribute('d', `M ${x} ${y} ${bend} ${a} ${b}`);
      if (direct || via) line.setAttribute('class', direct ? 'direct' : 'via');
      lines.push(line);
    }
  }
  $('.wires').replaceChildren(...lines);
  const all = Object.values(records);
  $('#counts').textContent = all.length + ' objects · ' + new Set(all.map(r => r.kind)).size +
    ' classes · ' + new Set(all.map(r => r.fields.Source)).size + ' sources';
  filterMap();
}

function filterMap() {
  const term = search.value.trim().toLowerCase();
  const matches = [];
  for (const [key, node] of nodes) {
    const r = view.records[key];
    const match = [r.name, r.kind, ...Object.entries(r.fields).flat(), ...Object.values(r.data)]
      .some(value => value.toLowerCase().includes(term));
    node.classList.toggle('dim', !match);
    node.disabled = !match;
    if (match) matches.push(key);
  }
  $('#matches').textContent = !term ? '' : matches.length === 1 ? '1 match' : matches.length + ' matches';
  return matches;
}

search.addEventListener('input', filterMap);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    const first = filterMap()[0];
    if (first) {
      nodes.get(first).click();
      nodes.get(first).focus();
    }
  }
});

function options(menu, pairs, selected = menu.value) {
  menu.replaceChildren(...pairs.map(([value, label]) => new Option(label, value)));
  if (pairs.some(([key]) => key === selected)) menu.value = selected;
}

function selectExample(index, animate = false) {
  choice = index;
  const { records, id } = view;
  const example = examples[choice];
  events.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(choice === i));
    button.querySelector('b').textContent = examples[i].title;
    button.title = records[examples[i].to].name + ' ' + examples[i].reason;
  });
  $('#action').value = 'updated';
  $('#value').value = example.change;
  $('#change span').textContent = 'New ' + Object.keys(records[id].data)[0];
  $('#recipient').value = example.to;
  $('#filter').value = 'any';
  $('#response').value = 'ok';
  $('#destination').value = 'Slack';
  setMessage();
  render(animate);
}

function setMessage() {
  const action = $('#action').value;
  const record = view.records[view.id];
  $('#change').hidden = action === 'created';
  $('#message').value = defaultMessage(record, action);
  $('#next-step').value = action === 'created' ? 'Verify the new record for {{ source.name }}.' : examples[choice].step;
  const event = exampleEvent(record, action, examples[choice].change);
  options($('#field'), Object.keys(variables(event)).map(key => [key, key]));
}

function render(animate = false) {
  const { records, id } = view;
  const settings = {
    action: $('#action').value, value: $('#value').value, message: $('#message').value,
    destination: $('#destination').value, filter: $('#filter').value, response: $('#response').value,
    step: $('#next-step').value, to: $('#recipient').value,
  };
  const example = examples[choice];
  $('#reason').textContent = settings.to === example.to && settings.action === 'updated' && settings.value === example.change
    ? records[settings.to].name + ' ' + example.reason
    : 'Your integration addresses this example to ' + records[settings.to].name + '.';
  let result;
  try {
    result = simulate(records, id, settings);
    $('#error').hidden = true;
    $('#run').disabled = false;
    $('.printer').hidden = false;
  } catch (error) {
    $('#error').textContent = error.message;
    $('#error').hidden = false;
    $('#run').disabled = true;
    $('.printer').hidden = true;
    $('#delivery').textContent = '';
    return;
  }
  const { event, attempts, fields, inputs, transport, ticket } = result;
  options($('#related-field'), [...fields].map(([name, { key }]) => [name,
    records[key].name + ' · ' + name.split('.').at(-1)]));
  print(ticket, choice, animate);
  const matched = attempts.length > 0;
  const outcome = matched ? attempts.join(' → retry → ') + ' OK · ' + settings.destination : 'No match';
  $('#delivery').textContent = (animate ? 'Simulated' : 'Preview') + ' · ' + dates[view.period] + ' · ' + outcome;
  const path = keys => keys.map(key => records[key].name).join(' → ');
  $('.payload pre').textContent = JSON.stringify({
    event, subscription: settings.filter, attempts,
    webhook: matched ? transport : null,
    integration: matched ? {
      destination: settings.destination, recipient: ticket.to,
      route: path(result.route), template: settings.step,
      inputs: inputs.map(([field, input]) => ({ field, value: input.value, path: path(input.path) })),
    } : null,
  }, null, 2);
}

function showDispatches({ records, id, period }) {
  const panel = $('#dispatches');
  panel.hidden = records[id].kind !== 'Equipment';
  if (panel.hidden) return;

  const rows = dispatchesAt(period, id).map(({ title, to, message }, index) => {
    const row = document.createElement('p');
    const link = document.createElement('a');
    const params = dispatchParams(period, id, index);
    link.href = '?' + params + '#automation';
    link.textContent = title + ' → ' + to;
    // A fragment-only navigation keeps any changes made since the page loaded.
    if (link.search === location.search) {
      link.onclick = event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        view.open(params.get('object'), period);
        selectExample(Number(params.get('example') ?? 0));
      };
    }
    row.append(link, ' ', message);
    return row;
  });
  panel.querySelector('div').replaceChildren(...rows);
}

function update(next) {
  const changedObject = !view || view.id !== next.id;
  if (changedObject) search.value = '';
  view = next;
  const { records, id, period } = view;
  drawMap();
  showDispatches(view);
  const names = Object.keys(records).map(key => [key, records[key].name]);
  options($('#origin'), names, id);
  options($('#period'), dates.map((date, i) => [String(i), date]), String(period));
  const paths = pathsFrom(records, id);
  options($('#recipient'), names.filter(([key]) => paths.has(key) &&
    (records[key].kind === 'Group' || (records[key].kind === 'Person' && key !== id))));
  const previous = examples?.[choice];
  examples = examplesFor(records, id);
  if (changedObject) return selectExample(0);

  // Refresh the date-dependent defaults without discarding edits to the draft.
  const nextExample = examples[choice];
  if ($('#recipient').value === previous.to) $('#recipient').value = nextExample.to;
  if ($('#next-step').value === previous.step) $('#next-step').value = nextExample.step;
  events.forEach((button, i) => button.title = records[examples[i].to].name + ' ' + examples[i].reason);
  render();
}

events.forEach((button, index) => button.onclick = () => selectExample(index, true));
$('#restore').onclick = () => selectExample(choice);
$('#origin').onchange = event => view.open(event.target.value);
$('#period').onchange = event => view.open(view.id, Number(event.target.value));
$('#action').onchange = () => { setMessage(); render(); };
for (const key of ['value', 'message', 'recipient', 'destination', 'filter', 'response', 'next-step']) {
  $('#' + key).oninput = () => render();
}
for (const [button, editor, field] of [['insert','message','field'], ['insert-related','next-step','related-field']]) {
  $('#' + button).onclick = () => {
    const text = $('#' + editor);
    text.setRangeText('{{ ' + $('#' + field).value + ' }}', text.selectionStart, text.selectionEnd, 'end');
    text.focus();
    render();
  };
}
$('#run').onclick = () => {
  render(true);
  if (matchMedia('(max-width: 760px)').matches) $('.printer').scrollIntoView({ block: 'nearest' });
};

explore(update);
guide((id, period) => view.open(id, period));
if (new URLSearchParams(location.search).get('example') === '1') selectExample(1);
for (const key of ['#inventory-map', '#simulation', '.simulate']) $(key).hidden = false;
