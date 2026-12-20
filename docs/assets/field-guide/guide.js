import { cardAt, dates, dispatches, inventory, subjects } from './observatory.js';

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

function choices(selector, select) {
  const group = document.querySelector(selector);
  const buttons = [...group.querySelectorAll('button')];
  function choose(index) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    select(index);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => choose(i)));
  group.hidden = false;
  return choose;
}

function guide() {
  const { antenna, contract, manager } = inventory();
  const copy = document.querySelector('.story-copy');
  const next = document.querySelector('.next');
  const more = document.querySelector('.continue');
  const images = document.querySelectorAll('.art img');
  const plates = [
    [copy.querySelector('.label').textContent, 'Who keeps this', 'dish online?',
      copy.querySelector('.intro').textContent, 'Find its contract'],
    [`Procurement / ${contract.number}`, 'Covered by', `${contract.name}.`,
      `Contract ${contract.number} covers on-site repairs. Northstar needs the contract manager’s approval to send a technician.`, 'Find the manager'],
    [`${manager.source} / ${manager.group}`, 'Talk to', `${manager.name}.`,
      `Ingrid can approve the repair. Email ${manager.email} and mention ${antenna.name} and contract ${contract.number}.`],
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

function explore() {
  const line = document.querySelector('.sentence');
  const reset = document.querySelector('.reset');
  const needle = document.querySelector('.compass svg');
  function follow(id, keyboard = false) {
    const [name, first, a, second, b, end = ''] = subjects[id];
    function link(key) {
      const button = document.createElement('button');
      button.textContent = subjects[key][0];
      button.addEventListener('click', event => follow(key, event.detail === 0));
      return button;
    }
    const subject = document.createElement('em');
    subject.textContent = name;
    line.replaceChildren(subject, first, link(a), second, link(b), end + '.');
    if (keyboard) line.querySelector('button').focus({ preventScroll: true });
    reset.disabled = id === 'antenna';
    needle.style.transform = `rotate(${32 + Object.keys(subjects).indexOf(id) * 60}deg)`;
  }
  follow('antenna');
  document.querySelector('.continue').addEventListener('click', () => follow('manager'));
  reset.addEventListener('click', event => follow('antenna', event.detail === 0));
  document.querySelector('.sentence-tools').hidden = false;
}

function rows(list, values) {
  list.replaceChildren(...Object.entries(values).map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
}

function historyCard() {
  let record = 0;
  const when = document.querySelector('#when');
  function render() {
    const period = when.valueAsNumber;
    const { name, kind, fields } = cardAt(record, period);
    document.querySelector('#class-name').textContent = kind;
    document.querySelector('.record h3').textContent = name;
    rows(document.querySelector('.record dl'), fields);
    when.setAttribute('aria-valuetext', dates[period]);
    document.querySelector('.timeline output').textContent = dates[period];
  }
  choices('.files', index => {
    record = index;
    render();
  });
  when.addEventListener('input', render);
  document.querySelector('.timeline').hidden = false;
  render();
}

function automation() {
  const ticket = document.querySelector('.dispatch');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let printing;
  function print(index, animate = true) {
    const { title, to, message, sources } = dispatches[index];
    ticket.querySelector('.serial').textContent = `№ 00${index + 1}`;
    ticket.querySelector('.recipient').textContent = 'To ' + to;
    ticket.querySelector('h3').textContent = title;
    ticket.querySelector('.message').textContent = message;
    rows(ticket.querySelector('dl'), sources);
    printing?.cancel();
    if (animate && !reduced.matches) {
      printing = ticket.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }],
        { duration: 560, easing: 'cubic-bezier(.23,.45,.36,1)' });
    }
  }
  choices('.events', print);
  print(0, false);
}

guide();
explore();
historyCard();
automation();
