// The radio groups are the source of truth for the inventory and its history.
const records = [...document.querySelectorAll('input[name="record"]')];
const kinds = [...document.querySelectorAll('input[name="kind"]')];
const objectView = document.querySelector('input[name="view"][value="objects"]');
const lastMember = new Map();
const files = [...document.querySelectorAll('input[name="model"]')];
const origins = [...document.querySelectorAll('input[name="origin"]')];
const lastFile = new Map();
const periods = [...document.querySelectorAll('input[name="period"]')];
const questions = [...document.querySelectorAll('.questions details')];
const pins = [...document.querySelectorAll('[data-pin]')];
const edges = [...document.querySelectorAll('[data-edge]')];
const list = new Intl.ListFormat('en-GB');

function showSelection(group) {
  const selected = document.querySelector(`input[name="${group}"]:checked`).value;
  for (const element of document.querySelectorAll(`[data-${group}]`)) {
    // SVG links and HTML controls use the same visibility rule.
    element.toggleAttribute('hidden', element.dataset[group] !== selected);
  }
  return selected;
}

function highlightLinks(key, question) {
  const neighbours = [];
  const past = document.querySelector('input[name="period"]:checked').value === 'past';
  const route = ((past && question?.dataset.pastRoute) || question?.dataset.route || '').split(' ');
  for (const edge of edges) {
    const [a, b] = edge.dataset.edge.split(' ');
    const visible = !edge.hasAttribute('hidden');
    const direct = visible && (a === key || b === key);
    if (direct) neighbours.push(a === key ? b : a);
    edge.classList.toggle('direct', direct);
    edge.classList.toggle('indirect', visible && !direct && route.includes(a) && route.includes(b));
  }
  for (const pin of pins) {
    const id = pin.dataset.pin;
    pin.setAttribute('aria-pressed', String(id === key));
    pin.classList.toggle('lit', neighbours.includes(id) || route.includes(id));
  }

  // Read the label for the active period, including past contract and vendor names.
  const name = id => pins.find(pin => pin.dataset.pin === id).querySelector('.pin-name').innerText;
  const links = list.format(neighbours.map(name).sort());
  document.querySelector('#connections figcaption').textContent = links
    ? `${name(key)} ${past ? 'linked' : 'links'} directly to ${links}.`
    : `${name(key)} had no linked records last year.`;
}

// Both representations come from the same JSON example.
for (const paper of document.querySelectorAll('[data-model]')) {
  const data = JSON.parse(paper.querySelector('code').textContent);
  const fields = paper.querySelector('dl');
  for (const [key, value] of Object.entries(data)) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    const labels = { cpu_cores: 'CPU cores', memory_gib: 'Memory (GiB)' };
    term.textContent = labels[key] || key[0].toUpperCase() + key.slice(1).replaceAll('_', ' ');
    detail.textContent = Array.isArray(value) ? value.join(' · ') : value;
    const row = document.createElement('div');
    row.append(term, detail);
    fields.append(row);
  }
}

function openFile(key) {
  const file = files.find(input => input.value === key);
  const system = file.dataset.system;
  file.checked = true;
  lastFile.set(system, file);
  origins.find(input => input.value === system).checked = true;
  showSelection('origin');
  showSelection('model');
  for (const path of document.querySelectorAll('[data-feed]')) {
    path.classList.toggle('active', path.dataset.feed === system);
  }
}

function selectRecord(key) {
  const record = records.find(input => input.value === key);
  const kind = record.dataset.classKey;
  record.checked = true;
  lastMember.set(kind, record);
  kinds.find(input => input.value === kind).checked = true;
  showSelection('kind');
  showSelection('record');
  openFile(key);
  const question = questions.find(item => item.dataset.focus.split(' ').includes(key));
  for (const item of questions) item.open = item === question;
  highlightLinks(key, question);
}

function selectClass(kind) {
  // Returning to Server should keep web-02 if the visitor chose it earlier.
  const previous = lastMember.get(kind);
  const member = previous && !previous.disabled
    ? previous
    : records.find(input => input.dataset.classKey === kind && !input.disabled);
  selectRecord(member.value);
}

function refreshInventory(period = periods.find(input => input.checked).value) {
  for (const input of periods) input.checked = input.value === period;
  showSelection('period');
  // A selected server may not exist in the other snapshot.
  for (const input of document.querySelectorAll('label[data-period] input')) {
    input.disabled = input.closest('label').hidden;
  }
  const selected = records.find(input => input.checked);
  if (selected.disabled && !objectView.checked) selectClass(selected.dataset.classKey);
  else selectRecord(selected.disabled ? 'service' : selected.value);
}

for (const input of document.querySelectorAll('input[name="view"]')) {
  input.addEventListener('change', () => showSelection('view'));
}
for (const input of kinds) {
  input.addEventListener('change', () => selectClass(input.value));
}
for (const button of document.querySelectorAll('[data-member]')) {
  button.addEventListener('click', () => {
    selectRecord(button.dataset.member);
    objectView.checked = true;
    showSelection('view');
    records.find(input => input.checked).focus();
  });
}
for (const input of records) {
  input.addEventListener('change', () => selectRecord(input.value));
}
for (const input of periods) {
  input.addEventListener('change', () => refreshInventory(input.value));
}
for (const input of origins) {
  input.addEventListener('change', () => {
    const previous = lastFile.get(input.value);
    const file = previous && !previous.disabled
      ? previous
      : files.find(item => item.dataset.system === input.value && !item.disabled);
    selectRecord(file.value);
  });
}
for (const input of files) {
  input.addEventListener('change', () => selectRecord(input.value));
}
for (const input of document.querySelectorAll('input[name="format"]')) {
  input.addEventListener('change', () => showSelection('format'));
}
for (const link of document.querySelectorAll('[data-related]')) {
  link.addEventListener('click', () => {
    selectRecord(link.dataset.related);
    files.find(input => input.checked).focus({ preventScroll: true });
  });
}
for (const pin of pins) {
  pin.disabled = false;
  pin.addEventListener('click', () => selectRecord(pin.dataset.pin));
}
for (const question of questions) {
  question.addEventListener('toggle', () => {
    const selected = records.find(input => input.checked).value;
    if (question.open) {
      // Opening a question from a secondary record must preserve that record.
      const keys = question.dataset.focus.split(' ');
      if (!keys.includes(selected)) selectRecord(keys[0]);
      else highlightLinks(selected, question);
    } else if (!questions.some(item => item.open)) {
      highlightLinks(selected);
    }
  });
}

function initialise() {
  showSelection('view');
  showSelection('format');
  refreshInventory();
  document.documentElement.classList.add('interactive');
}
initialise();
window.addEventListener('pageshow', initialise);
