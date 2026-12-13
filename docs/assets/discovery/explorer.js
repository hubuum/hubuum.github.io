import { inventory, counts, trailAt, pathsFrom, fields, recipients } from './inventory.js?v=3';
import { icon, drawDiagram } from './diagram.js?v=7';
import { examplesFor, buildExample } from './examples.js?v=7';
import { createPlayer } from './player.js?v=7';
import { compileExport, suggestedStep, exampleEvent, defaultMessage, variables, renderMessage, delivery } from './events.js?v=3';

const $ = selector => document.querySelector(selector);
const ui = $('#explore');
const draw = drawDiagram($('.chart'));
const player = createPlayer(ui);
const record = $('#record');
const preset = $('#preset');
const all = () => Object.values(records);
const fieldName = key => key.replaceAll('_', ' ');
const selected = () => trail.at(-1);
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const year = () => period === 'now' ? 'Today' : 'Last year';
const jump = el => el.scrollIntoView({ block: 'start' });
const btn = (key, text) => '<button data-open="' + key + '">' + text + '</button>';
const options = rows => rows.map(([key, text]) => '<option value="' + key + '">' + text + '</option>').join('');
const isLab = () => ui.dataset.view === 'event';
let period = 'now', records = inventory(period), trail = [], guided = '', lastTrail = [];
let paths, context, origin, eventState;
let choices = [];
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);

function presets(choice) {
  choices = ['atlas', 'agreement', records.two ? 'two' : 'one'].map(key => examplesFor(records[key])[0]);
  if (choice && !choices.some(c => c.origin === choice.origin && c.index === choice.index)) choices.push(choice);
  preset.innerHTML = options(choices.map((c, i) => [i, records[c.origin].name + ' · ' + c.label]));
  if (choice) preset.selectedIndex = choices.findIndex(c => c.origin === choice.origin && c.index === choice.index);
}

function updateInventory() {
  const prior = choices[preset.selectedIndex];
  const source = prior && (records[prior.origin] || records.one);
  presets(source && examplesFor(source)[prior.index]);
  const tally = counts(records);
  $('#totals').textContent = tally.objects + ' objects · ' + tally.links + ' links · ' + tally.sources + ' sources';
  const sources = new Map();
  for (const record of all()) {
    if (!sources.has(record.source)) sources.set(record.source, []);
    sources.get(record.source).push(record);
  }
  $('#systems').innerHTML = [...sources].map(([source, members]) =>
    '<article><h3>' + source + '</h3>' + members.map(r => btn(r.key, icon(r.kind) + r.name + '<small>' + r.kind + '</small>')).join('') + '</article>').join('');
  $('#origin').innerHTML = options(all().map(r => [r.key, r.name + ' · ' + r.kind]));
}

function setView(view) {
  player.stop();
  if (record.open && view !== 'record') record.close();
  ui.dataset.view = view;
  $('#questions').hidden = view === 'event' || view === 'playing';
  $('.map-caption').hidden = view === 'playing';
  $('#examples').hidden = view === 'event';
  $('#browse').hidden = view === 'event';
  $('#totals').hidden = view !== 'overview';
  for (const id of ['#lab', '#legend', '#close-event', '#result', '#brief-editor', '#sim-heading']) $(id).hidden = view !== 'event';
}

function recordPanel() {
  const key = selected();
  const r = records[key];
  const info = key === 'contact' ? 'The vendor’s contact for renewal questions.' :
    key === 'platform' ? 'This group owns Atlas. Its team lead is ' + records.owner.name + '.' :
    key === 'atlas' ? (records.two ? 'Atlas runs in both Oslo and Bergen.' : 'Atlas ran in Oslo. Bergen had no server yet.') : '';
  $('#back').hidden = trail.length < 2;
  $('#object-body').innerHTML = '<h2 id="object-title" tabindex="-1">' + icon(r.kind) + r.name +
    '<span class="kicker">' + r.kind + '</span></h2>' +
    (info ? '<p class="small">' + info + '</p>' : '') +
    '<dl><div><dt>Source</dt><dd>' + r.source + '</dd></div>' +
    Object.entries(r.data).map(([field,value]) => '<div><dt>' + fieldName(field) + '</dt><dd>' + value + '</dd></div>').join('') +
    '</dl><h3>Play an event</h3><div class="object-events">' +
    examplesFor(r).map(({label,index}) => '<button class="outline" data-example="' + index + '">' +
      icon('play') + label + '</button>').join('') +
    '</div><h3>Direct links <span>· ' + r.links.length + '</span></h3><div class="related">' +
    (r.links.map(({key,verb}) => btn(key, '<span>' + verb + '</span><b>' + records[key].name + ' ↗</b>')).join('') ||
    '<p>No server in Bergen last year. Select Today to see the new link.</p>') + '</div>' +
    '<button class="plain" data-simulate>Build a custom event ↗</button>';
  const node = $('.node[data-key="' + key + '"]');
  const switchingDate = record.querySelector('.period:focus-within');
  record.classList.toggle('on-left', node.offsetLeft > $('.chart').clientWidth * .5);
  if (!record.open) {
    node.focus({preventScroll:true});
    record.showModal();
  }
  record.scrollTop = 0;
  if (!switchingDate) $('#object-title').focus({preventScroll:true});
}
record.oncancel = e => { e.preventDefault(); reset(); };
record.onclick = e => {
  if (e.target !== record) return;
  const box = record.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) reset();
};

function showTrail(path) {
  $('#trail').innerHTML = path.map((key,i) => {
    const verb = i && records[path[i - 1]].links.find(link => link.key === key)?.verb;
    return (verb ? '<span>' + verb + ' →</span>' : '') + '<b>' + records[key].name + '</b>';
  }).join('');
}

function explore() {
  const key = selected();
  setView(key ? 'record' : 'overview');
  if (!key) {
    $('#trail').innerHTML = icon('links') + '<span>Select an object to see its data, follow links or play an event.</span>';
    draw(records, [], {}, null, () => '');
    return;
  }
  showTrail(trail);
  const branches = records[key].links.map(link => [key, link.key]);
  draw(records, guided ? [trail] : [trail, ...branches], { [key]: 'focus' }, key, () => '');
  recordPanel();
}

function openRecord(key, direct = false) {
  if (!records[key]) return;
  if (isLab()) {
    if (key !== origin) startLab(key);
    return;
  }
  guided = '';
  if (direct || !selected()) trail = [key];
  else if (trail.includes(key)) trail = trail.slice(0, trail.indexOf(key) + 1);
  else if (records[selected()].links.some(link => link.key === key)) trail.push(key);
  else trail = [key];
  explore();
  if (direct) jump(ui);
}

function examplePath(kind) {
  guided = kind;
  if (kind === 'contact') trail = ['atlas','agreement','contact'];
  if (kind === 'team') trail = ['one','atlas','platform'];
  if (kind === 'sites') trail = records.two ? ['bergen','two','atlas','one','oslo'] : ['atlas','one','oslo'];
  explore();
}
function notice(text) {
  $('#notice').hidden = !text;
  $('#notice').textContent = text;
}
function reset() {
  trail = [];
  guided = '';
  notice('');
  explore();
}

function search() {
  const needle = $('#search').value.toLowerCase().trim();
  const groups = new Map();
  for (const r of all()) {
    if (![r.name, r.kind, r.source, ...Object.keys(r.data), ...Object.values(r.data)].join(' ').toLowerCase().includes(needle)) continue;
    if (!groups.has(r.kind)) groups.set(r.kind, []);
    groups.get(r.kind).push(r);
  }
  $('#matches').innerHTML = [...groups].map(([kind, list]) => '<div><h3>' + icon(kind) + kind + ' · ' + list.length +
    '</h3>' + list.map(r => btn(r.key, r.name + '<small>' + r.source + ' ↗</small>')).join('') + '</div>').join('') ||
    '<p>No matching objects ' + (period === 'past' ? 'last year.' : 'today.') + '</p>';
}
$('#browse').onclick = () => {
  if (player.current) player.pause();
  $('#search').value = '';
  search();
  $('#catalog').showModal();
};
$('#catalog .plain').onclick = () => $('#catalog').close();
$('#search').oninput = search;
$('#back').onclick = () => {
  guided = '';
  trail.pop();
  explore();
};
document.addEventListener('click', e => {
  const el = e.target.closest('button, a');
  if (!el) return;
  notice('');
  const d = el.dataset;
  if ('overview' in d) {
    reset();
    if (el.tagName === 'BUTTON' && !el.closest('#record')) jump(ui);
  }
  if ('example' in d) play(examplesFor(records[selected()])[Number(d.example)]);
  if ('simulate' in d) {
    if (isLab()) jump(ui);
    else startLab(selected() || 'atlas');
  }
  if (d.key) openRecord(d.key);
  if (d.open) {
    const direct = Boolean(el.closest('#systems, #matches'));
    if ($('#catalog').open) $('#catalog').close();
    if (direct && isLab()) reset();
    openRecord(d.open, direct);
  }
  if (d.route) {
    examplePath(d.route);
    jump(ui);
  }
});

const years = document.querySelectorAll('.period input');
for (const radio of years) {
  radio.onchange = () => {
    const prior = records;
    period = radio.value;
    for (const other of years) other.checked = other.value === period;
    records = inventory(period);
    const playing = player.current;
    const last = isLab() ? origin : playing?.origin || selected();
    const removed = last === 'two' && !records.two;
    updateInventory();
    if (playing && removed) {
      reset();
      notice('web-02 did not exist last year. Play the same change on web-01 or switch back to Today.');
      return;
    }
    if (playing) {
      play(examplesFor(records[last])[playing.index]);
      return;
    }
    if (isLab()) {
      lastTrail = trailAt(records, lastTrail);
      const replay = $('#result').classList.contains('ran');
      const keep = !removed && paths.size > 1 && pathsFrom(records, origin).size > 1;
      const customValue = $('#value').value !== String(prior[origin].change);
      startLab(removed ? 'atlas' : origin, { scroll: false, keep, replay, customValue });
    } else if (guided) examplePath(guided);
    else {
      if (trail.length) trail = trailAt(records, trail);
      explore();
    }
    if (record.open) {
      if (removed) $('#object-body .small').textContent = 'web-02 did not exist last year. Atlas ran on web-01 in Oslo.';
      return;
    }
    const replaced = last && records[last] && prior[last].name !== records[last].name;
    notice(removed ? 'web-02 did not exist last year. Showing Atlas instead. Bergen is still in the inventory.' :
      replaced ? 'Showing the corresponding ' + records[last].kind.toLowerCase() + ' for this period, ' + records[last].name + '.' :
      period === 'past' ? 'Last year, Atlas ran in Oslo alone. Nord IT covered it under C-171.' : '');
  };
}

function play(choice) {
  const example = buildExample(records, choice);
  notice('');
  trail = [];
  guided = '';
  setView('playing');
  presets(choice);
  draw(records, [example.stops.map(stop => stop.key)], {}, null, () => '');
  player.start(example);
  if (!document.activeElement.closest('.toolbar')) $('#try').focus({ preventScroll: true });
  const {top, bottom} = ui.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) jump(ui);
}
$('#try').onclick = () => player.toggle(() => play(choices[preset.selectedIndex]));
preset.onchange = () => {
  if (player.current) play(choices[preset.selectedIndex]);
};
$('#example').onclick = () => play(examplesFor(records.atlas)[0]);
$('#customize').onclick = () => {
  const example = player.current;
  $('#action').value = 'updated';
  $('#filter').value = 'any';
  $('#destination').value = 'Slack';
  $('#response').value = 'ok';
  startLab(example.origin);
  $('#recipient').value = example.to || '';
  $('#value').value = example.change;
  $('#message').value = example.message;
  $('#next-step').value = example.instruction;
  customStep = true;
  context = example.context;
  refresh();
};

// Event stage. The webhook is rendered before an example receiving integration
// requests a separate related-object export. No transport or API client is used.
const firstField = () => Object.keys(records[origin].data)[0];
const primaryValue = () => records[origin].data[firstField()];
const address = key => records[key].data[fields[key]];
const tags = Object.keys(fields);

let customStep = false;
function setupTemplate() {
  const action = $('#action').value;
  $('#change').hidden = action === 'created';
  $('#message').value = defaultMessage(records[origin], action);
  const event = exampleEvent(records[origin], action, String(records[origin].change));
  $('#field').innerHTML = options(Object.keys(variables(event)).map(name => [name, name]));
  $('#field').value = 'summary';
}

function startLab(key, { scroll = true, keep = false, replay = false, customValue = false } = {}) {
  if (!isLab()) lastTrail = trail.slice();
  setView('event');
  origin = key;
  $('#origin').value = origin;
  paths = pathsFrom(records, origin);
  $('#stamp').textContent = year();
  $('#change span').textContent = 'New ' + fieldName(firstField()) + ' · currently ' + primaryValue();
  if (!keep || !customValue) $('#value').value = records[key].change;
  const available = recipients.filter(k => paths.has(k) && k !== origin);
  const target = $('#recipient').value;
  $('#recipient').innerHTML = available.length ? options(available.map(k => [k, records[k].name + ' · ' + records[k].kind])) :
    '<option value="">No linked recipient</option>';
  if (available.includes(target)) $('#recipient').value = target;
  if (keep) {
    context = new Set([...context].filter(k => paths.has(k)));
  } else {
    customStep = false;
    context = new Set(tags.filter(k => k !== key && k !== $('#recipient').value && paths.has(k)).slice(0,3));
    setupTemplate();
  }
  refresh(replay);
  if (scroll) jump(ui);
}
$('#close-event').onclick = () => {
  trail = lastTrail;
  explore();
  jump(ui);
};
$('#origin').onchange = e => startLab(e.target.value, { scroll: false });
$('#action').onchange = () => { setupTemplate(); refresh(); };
$('#restore').onclick = () => { setupTemplate(); refresh(); };
$('#recipient').onchange = () => { context.delete($('#recipient').value); refresh(); };
function insertField(editor, field) {
  editor.setRangeText('{{ ' + field.value + ' }}', editor.selectionStart, editor.selectionEnd, 'end');
  editor.focus();
  refresh();
}
$('#insert').onclick = () => insertField($('#message'), $('#field'));
$('#insert-related').onclick = () => {
  customStep = true;
  insertField($('#next-step'), $('#related-field'));
};
$('#next-step').oninput = () => { customStep = true; refresh(); };
$('#reset-step').onclick = () => { customStep = false; refresh(); };
$('#edit').onclick = () => jump(ui);
for (const id of ['value','message','destination','response','filter']) {
  $('#' + id).addEventListener('input', () => refresh());
}

function refresh(run = false) {
  $('#result').classList.remove('ran');
  const to = $('#recipient').value;
  const colors = { [origin]: 'focus' };
  const marked = { [origin]: 'Event' };
  const routes = [[origin]];
  if (to) {
    routes.push(paths.get(to));
    colors[to] = 'recipient';
    marked[to] = 'To';
  }
  for (const key of context) {
    routes.push(paths.get(key));
    colors[key] = 'extra';
    marked[key] = String(routes.length - 2);
  }
  draw(records, routes, colors, origin, key => marked[key]);
  $('#trail').innerHTML = '<b data-tone="focus">● Event</b><b data-tone="extra">● Related fields</b><b data-tone="recipient">● Recipient</b>';
  const candidates = tags.filter(key => key !== origin && key !== to && paths.has(key));
  const legend = $('#legend');
  const focused = legend.contains(document.activeElement) && document.activeElement.value;
  legend.innerHTML = '<div class="label-line"><h3>Attach related data</h3><span class="small">Select fields for the integration</span></div><div class="choices">' +
    (candidates.map(key => '<label><input type="checkbox" value="' + key + '" ' + (context.has(key) ? 'checked' : '') + '>' +
      records[key].name + ' · ' + fieldName(fields[key]) + '</label>').join('') || 'This object has no links in this snapshot.') + '</div>';
  if (focused) legend.querySelector('input[value="' + focused + '"]')?.focus({preventScroll:true});
  if (!customStep) $('#next-step').value = suggestedStep(origin, $('#action').value, context);
  try {
    const event = exampleEvent(records[origin], $('#action').value, $('#value').value);
    const transport = renderMessage($('#message').value, event, $('#destination').value);
    const args = [records, origin, event, context, to, fields];
    const tokens = compileExport('', ...args).tokens;
    const menu = $('#related-field');
    const previous = menu.value;
    menu.innerHTML = options(tokens.map(t => [t,t]));
    if (tokens.includes(previous)) menu.value = previous;
    const exported = compileExport($('#next-step').value, ...args);
    eventState = {event, transport, exported, attempts: delivery(event, $('#filter').value, $('#response').value)};
    $('#error').hidden = true;
    $('#run').disabled = false;
  } catch (error) {
    eventState = null;
    $('#error').textContent = error.message;
    $('#error').hidden = false;
    $('#run').disabled = true;
  }
  renderPreview(run);
  if (run && eventState) $('#result').classList.add('ran');
}
$('#legend').onchange = e => {
  if (e.target.checked) context.add(e.target.value);
  else context.delete(e.target.value);
  refresh();
};
$('#run').onclick = () => {
  refresh(true);
  jump($('#result'));
};

function renderPreview(run) {
  const receipt = $('#receipt');
  const steps = $('#steps');
  const code = $('#code');
  const to = $('#recipient').value;
  $('#raw').hidden = !eventState;
  if (!eventState) {
    $('#output-year').textContent = 'Check your template';
    steps.innerHTML = code.innerHTML = '';
    receipt.textContent = $('#error').textContent;
    return;
  }
  const {event, transport, exported, attempts} = eventState;
  const matched = attempts.length > 0;
  const status = !run ? 'Preview' : matched ? 'Simulated' : 'Skipped';
  const message = transport.payload.text ?? transport.payload.content;
  const team = to ? records[to].name + ' · ' + address(to) : 'No reachable person or group';
  $('#output-year').textContent = status + ' · ' + event.entity_name + ' · ' + year();
  const sequence = [
    ['Event', 'object.' + event.action],
    ['Subscription', matched ? 'Matched' : 'No match'],
    ['Webhook', !matched ? 'Skipped' : !run ? 'JSON POST' : attempts.length === 2 ? '503 → retry → 200 OK' : '200 OK'],
    ['Integration', !matched ? 'Skipped' : !to ? 'No recipient' : $('#destination').value + ' · ' + records[to].name]
  ];
  steps.innerHTML = sequence.map(([name,value],i) => '<li style="--i:' + i + '"><small>0' + (i+1) + ' / ' + name +
    '</small><b>' + value + '</b></li>').join('');
  const route = key => paths.get(key).map(id => records[id].name).join(' → ');
  const info = records[origin];
  const extra = Object.keys(event.after.data)[1];
  const related = [...context, ...(to ? [to] : [])];
  const instruction = exported.parts.map(({key, value}) => key ?
    '<strong data-ref="' + key + '">' + esc(value) + '</strong>' : esc(value)).join('');
  const line = (key, field, value, number) => '<div class="attachment" data-ref="' + key +
    '"><b data-tone="' + (key === origin ? 'focus' : 'extra') + '">' + number + '</b><div><strong>' +
    records[key].name + ' · ' + fieldName(field) + '</strong><span>' + records[key].source +
    '</span></div><strong>' + esc(value) + '</strong></div>';
  const attachments = line(origin, extra, event.after.data[extra], '●') +
    [...context].map((key,i) => line(key, fields[key], address(key), i+1)).join('');
  const output = '<div class="brief"><p class="kicker">' + status + ' / ' + $('#destination').value +
    '</p><h3 data-tone="recipient" data-ref="' + to + '">' + team + '</h3><p data-ref="' + origin +
    '" class="outgoing">' + esc(message) + '</p>' +
    (instruction ? '<p class="instruction">' + instruction + '</p>' : '') + attachments + '</div>';
  const reason = !matched ? 'The subscription excludes this action. Choose a matching action under Subscription & delivery.' :
    'The webhook has no linked recipient. Try another object or switch to Today to find a route from Bergen.';
  const source = (key, badge, tone) =>
    '<button class="branch" data-trace="' + key + '" data-tone="' + tone + '" aria-pressed="false">' +
    '<b>' + badge + '</b><span><strong>' + records[key].name + '</strong><small>' +
    (key === origin ? info.source + ' · ' + event.action : route(key)) + '</small></span></button>';
  const pathsUsed = source(origin, 'Event', 'focus') + (matched && to ?
    [...context].map((key,i) => source(key, i+1, 'extra')).join('') + source(to,'To','recipient') : '');
  const links = '<div class="provenance"><p class="kicker">Follow the data</p><h3>' +
    (matched && to ? 'What built this message?' : 'Where the flow stopped') +
    '</h3><div class="flow">' + pathsUsed + '</div><p class="small">' +
    (matched && to ? 'Select any input to see its contribution. The webhook carries the change. A receiving integration requests the export, adds context and addresses the draft.' :
      'This simulation stops before building a message. No related data is attached.') + '</p></div>';
  receipt.innerHTML = links + (matched && to ? output : '<div class="brief"><h3>No message</h3><p>' + reason + '</p></div>');
  const depth = Math.max(1, ...related.map(k => paths.get(k).length - 1));
  const show = (title,value) => '<section><h3>' + title + '</h3><pre><code>' +
    esc(typeof value === 'string' ? value : JSON.stringify(value, null, 2)) + '</code></pre></section>';
  code.innerHTML = show('Event fields used by the preview',event) +
    show('Hubuum webhook · body_template',transport.body) +
    show('Webhook payload preview',transport.payload) +
    show('Integration request · related_objects export', {object_id:info.id,relation_context:{depth}}) +
    show('Export template · example class aliases',exported.template) +
    '<p>These snippets illustrate two separate templates. The webhook destination is fixed. The receiving integration chooses a recipient using the exported data. The demo supports the listed message fields only.</p>';
}

$('#receipt').onclick = e => {
  const button = e.target.closest('[data-trace]');
  if (!button) return;
  const key = button.getAttribute('aria-pressed') === 'true' ? null : button.dataset.trace;
  for (const item of document.querySelectorAll('[data-trace]')) {
    item.setAttribute('aria-pressed', String(item.dataset.trace === key));
  }
  for (const item of document.querySelectorAll('[data-ref]')) {
    item.classList.toggle('traced', item.dataset.ref === key);
  }
};
updateInventory();
explore();
ui.hidden = false;
