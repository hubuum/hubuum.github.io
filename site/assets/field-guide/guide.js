import { dates, guideAt, inventory } from './observatory.js';

const menu = document.querySelector('.menu');
document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
});
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

export function choices(selector, select) {
  const group = document.querySelector(selector);
  const buttons = [...group.querySelectorAll('button')];
  function choose(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    select(index, buttons[index]);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => choose(i)));
  group.hidden = false;
  return choose;
}

export function guide() {
  const { contract, manager } = inventory();
  const copy = document.querySelector('.story-copy');
  const next = document.querySelector('.next');
  const more = document.querySelector('.continue');
  const images = document.querySelectorAll('.art img');
  const plates = [
    [copy.querySelector('.label').textContent, 'Who keeps this', 'dish online?',
      copy.querySelector('.intro').textContent, next.querySelector('span').textContent],
    [`Procurement / ${contract.number}`, 'Covered by', `${contract.name}.`,
      `Fjord Mutual insures Antenna 07. Northstar Care covers repairs under contract ${contract.number}. Who can approve a technician’s visit?`, 'Find the manager'],
    [`${manager.source} / ${manager.group}`, 'Talk to', `${manager.name}.`,
      'Ingrid can approve the repair. Her staff record links to the contract, so you can find every antenna she covers.'],
  ];
  let current = 0;
  const choose = choices('.route', index => {
    if (index === current) return;
    current = index;
    const [label, title, emphasis, text, action] = plates[index];
    copy.querySelector('.label').textContent = label;
    copy.querySelector('h1 span').textContent = title;
    copy.querySelector('em').textContent = emphasis;
    copy.querySelector('.intro').textContent = text;
    if (action) next.querySelector('span').textContent = action;
    const transferFocus = !action && next.matches(':focus-visible');
    next.hidden = !action;
    more.hidden = Boolean(action);
    if (transferFocus) more.focus({ preventScroll: true });
    images.forEach((image, i) => image.setAttribute('aria-hidden', String(i !== index)));
  });
  next.hidden = false;
  next.addEventListener('click', () => choose(current + 1));
}

function rows(list, values) {
  list.replaceChildren(...Object.entries(values).map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.append(value);
    row.append(term, detail);
    return row;
  }));
}

export function explore(onSelection) {
  const line = document.querySelector('.sentence');
  const reset = document.querySelector('.reset');
  const files = document.querySelector('.files');
  const when = document.querySelector('#when');
  const demoLink = document.querySelector('.open-demo');
  const interactive = document.body.classList.contains('demo');
  const params = new URLSearchParams(location.search);
  let selected = 'antenna';
  const snapshots = dates.map((_, period) => guideAt(period));
  if (interactive) {
    const key = params.get('object');
    const period = params.get('period');
    if (key && Object.hasOwn(snapshots[0].records, key)) selected = key;
    if (period && dates.some((_, index) => String(index) === period)) when.value = period;
  }
  const tabs = snapshots[0].shortcuts.map((key, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = snapshots[0].records[key].kind;
    tab.addEventListener('click', () => {
      const view = snapshots[when.valueAsNumber];
      if (view.records[selected].kind !== tab.textContent) render(view.shortcuts[index]);
    });
    files.append(tab);
    return tab;
  });

  function open(key, period = when.valueAsNumber) {
    when.value = period;
    render(key);
  }

  function render(id, keyboard = false) {
    selected = id;
    const period = when.valueAsNumber;
    const { records } = snapshots[period];
    const { name, kind, fields, sentence, query } = records[id];

    const subject = document.createElement('em');
    subject.textContent = name;
    function recordLink(target) {
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = records[target].name;
      link.addEventListener('click', event => render(target, event.detail === 0));
      return link;
    }
    const parts = sentence.map(part => typeof part === 'string' ? part : recordLink(part.id));
    if (!interactive && id === 'ingrid' && query.ids.length) {
      parts.push('. Her contract covers ');
      query.ids.forEach((key, i) => {
        if (i) parts.push(' and ');
        parts.push(recordLink(key));
      });
    }
    line.replaceChildren(subject, ...parts, '.');
    if (keyboard) line.querySelector('button').focus({ preventScroll: true });
    reset.disabled = id === 'antenna' && period === dates.length - 1;
    tabs.forEach(tab => tab.setAttribute('aria-pressed', String(kind === tab.textContent)));
    document.querySelector('#class-name').textContent = kind;
    document.querySelector('.record h3').textContent = name;
    const details = { ...fields };
    if (query) {
      const result = document.createDocumentFragment();
      query.ids.forEach((target, index) => {
        if (index) result.append(', ');
        result.append(recordLink(target));
      });
      details[query.label] = query.ids.length ? result : 'None';
    }
    if (interactive) {
      for (const [key, value] of Object.entries(records[id].data)) {
        const label = key[0].toUpperCase() + key.slice(1);
        if (value !== name && !(label in details)) details[label] = value;
      }
    }
    rows(document.querySelector('.record dl'), details);
    when.setAttribute('aria-valuetext', dates[period]);
    document.querySelector('.timeline output').textContent = dates[period];
    if (demoLink) demoLink.search = new URLSearchParams({ object: id, period });
    onSelection({ id, period, records, open });
  }
  function showToday(id, keyboard) {
    when.value = when.max;
    render(id, keyboard);
  }
  when.addEventListener('input', () => render(selected));
  reset.addEventListener('click', event => showToday('antenna', event.detail === 0));

  render(selected);
  files.hidden = false;
  reset.hidden = false;
  document.querySelector('.hint').hidden = false;
  document.querySelector('.timeline').hidden = false;
}

export function printer() {
  const ticket = document.querySelector('.dispatch');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let printing;
  return ({ title, to, message, sources }, index, animate = true) => {
    ticket.querySelector('.serial').textContent = '№ ' + String(index + 1).padStart(3, '0');
    ticket.querySelector('.recipient').textContent = to ? 'To ' + to : 'No delivery';
    ticket.querySelector('h3').textContent = title;
    ticket.querySelector('.message').textContent = message;
    rows(ticket.querySelector('dl'), sources);
    const count = Object.keys(sources).length;
    ticket.querySelector('.stub span').textContent = count + (count === 1 ? ' source' : ' sources') +
      (to ? ' · 1 message' : ' · 0 messages');
    printing?.cancel();
    if (animate && !reduced.matches) {
      printing = ticket.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }],
        { duration: 560, easing: 'cubic-bezier(.23,.45,.36,1)' });
    }
  };
}
