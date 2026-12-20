import { inventory, timeline, changedKeys } from './inventory.js?v=15';
import { icon } from './diagram.js?v=14';
import { examplesFor, buildExample } from './examples.js?v=15';

const today = inventory('now');
const $ = selector => document.querySelector(selector);
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);

// Coordinates describe the icon centres as percentages of the illustration.
// On phones the two server branches sit above Atlas and the people below.
const overview = {
  atlas: [50, 42, 50, 43],
  one: [28, 20, 30, 11], oslo: [8, 26, 11, 30],
  two: [28, 68, 70, 11], bergen: [8, 62, 89, 30],
  platform: [72, 20, 13, 60], owner: [92, 26, 31, 81],
  agreement: [72, 68, 87, 60], contact: [92, 62, 69, 81]
};
const history = {
  atlas: [49, 45], release: [48, 9], platform: [81, 18],
  oslo: [9, 31], one: [25, 16], two: [25, 75], bergen: [9, 60],
  agreement: [70, 72], vendor: [91, 53]
};

function object({ key, name, kind }, x, y, label = kind) {
  return '<div class="object" data-key="' + key + '" data-kind="' + kind + '" style="left:' + x + '%;top:' + y + '%">' +
    '<span class="orb">' + (key === 'atlas' ? '' : icon(kind)) + '</span>' +
    '<div class="name">' + name + '<small>' + label + '</small></div></div>';
}

function plot(chart, layout, records, portrait = false) {
  const keys = Object.keys(layout).filter(key => records[key]);
  const position = key => layout[key].slice(portrait ? 2 : 0);
  const edges = [];
  const objects = keys.map((key, i) => {
    const [x, y] = position(key);
    for (const { key: other } of records[key].links) {
      if (keys.indexOf(other) <= i) continue;
      const [u, v] = position(other);
      // Enter the upper servers from the side on phones to clear their labels.
      const [cx, cy] = portrait && key === 'atlas' && v < y
        ? [x, v + 2]
        : [(x + u) / 2, (y + v) / 2 + (key === 'atlas' && y < v ? 6.5 : -6.5)];
      const d = `M${x * 10} ${y * 10} Q${cx * 10} ${cy * 10} ${u * 10} ${v * 10}`;
      edges.push('<g data-link="' + key + ' ' + other + '" style="--i:' + edges.length + '">' +
        '<path d="' + d + '"/><path class="spark" pathLength="1" d="' + d + '"/></g>');
    }
    return object(records[key], x, y);
  });
  chart.querySelector('.objects').innerHTML = objects.join('');
  chart.querySelector('.connections').innerHTML = edges.join('');
}

const questions = {
  sites: {
    keys: ['atlas', 'one', 'oslo', 'two', 'bergen'],
    answer: 'Atlas runs on web-01 in Oslo and web-02 in Bergen.'
  },
  team: {
    keys: ['atlas', 'platform', 'owner'],
    answer: 'The Platform team owns Atlas. Ada Vik leads the team.'
  },
  support: {
    keys: ['atlas', 'agreement', 'contact'],
    answer: 'Contact Mia Lund at Fjord IT for support under contract C-204.'
  }
};
const map = $('#atlas-map');
const buttons = document.querySelectorAll('[data-question]');
let pinned, preview;
function highlight() {
  const active = preview || pinned;
  const question = questions[active];
  map.dataset.focus = active || '';
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.question === pinned));
    button.classList.toggle('active', button.dataset.question === active);
  }
  for (const node of map.querySelectorAll('[data-key]')) {
    node.classList.toggle('lit', Boolean(question?.keys.includes(node.dataset.key)));
  }
  for (const edge of map.querySelectorAll('[data-link]')) {
    edge.classList.toggle('lit', edge.dataset.link.split(' ').every(key => question?.keys.includes(key)));
  }
  $('#answer').textContent = question?.answer || '';
}
for (const button of buttons) {
  const key = button.dataset.question;
  button.onpointerenter = event => {
    if (event.pointerType === 'mouse') { preview = key; highlight(); }
  };
  button.onfocus = () => {
    if (button.matches(':focus-visible')) { preview = key; highlight(); }
  };
  button.onpointerleave = button.onblur = () => {
    if (preview === key) { preview = null; highlight(); }
  };
  button.onclick = () => {
    pinned = pinned === key ? null : key;
    preview = null;
    highlight();
    if (pinned) $('#answer').scrollIntoView({ block: 'nearest' });
  };
}
$('.questions').onkeydown = event => {
  if (event.key === 'Escape') { pinned = preview = null; highlight(); }
};
const mobile = matchMedia('(max-width: 680px)');
function drawOverview() {
  plot(map, overview, today, mobile.matches);
  highlight();
}
drawOverview();
mobile.addEventListener('change', drawOverview);
$('.questions').hidden = false;

// The contract and person supply template fields. Only the owning team
// receives a message. Keep the source colour on each substituted value.
const { origin, to, delivery, context } = buildExample(today, examplesFor(today, 'atlas')[0]);
const [contract, manager] = Array.from(context, key => today[key]);
function relation(from, target, style) {
  const link = from.links.find(link => link.key === target.key);
  return '<span class="verb ' + style + '">' + link.verb + '</span>';
}
$('#event-map .objects').innerHTML =
  relation(today[origin], contract, 'coverage') +
  relation(contract, manager, 'management') +
  object(today[origin], 10, 60, 'Tier change') +
  object(contract, 34, 14, 'Support hours') +
  object(manager, 66, 14, 'Email address') +
  object(today[to], 87, 60, 'Recipient');
$('#recipient').textContent = delivery.address;
$('#message').replaceChildren(...delivery.content.map(({ key, value }) => {
  if (!key) return value;
  const field = document.createElement('span');
  field.dataset.kind = today[key].kind;
  field.textContent = value;
  return field;
}));
const example = $('.example');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      example.classList.add('delivering');
      observer.disconnect();
    }
  }, { threshold: .55 });
  example.classList.add('waiting');
  observer.observe(example);
}

const captions = [
  'Core IT owns Atlas. It runs on a single server in Oslo.',
  'Version 3.9 is deployed. The Oslo server now has eight cores.',
  'Platform takes over Atlas from Core IT with the release of version 4.0.',
  'Fjord IT replaces Nord IT as the support vendor under contract C-204.',
  'Atlas expands to Bergen with a second server, web-02.',
  'Version 4.1 is deployed and Atlas moves to the Business tier.',
  'Atlas 4.2 runs in Oslo and Bergen. Platform owns it and Fjord IT provides support.'
];
const slider = $('.timeline input');
const chart = $('#history-map');
slider.max = timeline.length - 1;
slider.value = slider.max;
slider.style.setProperty('--intervals', slider.max);
let previous;
function review() {
  const step = slider.valueAsNumber;
  const records = inventory(step);
  const label = timeline[step];
  slider.setAttribute('aria-valuetext', label);
  slider.style.setProperty('--progress', (100 * step / slider.max) + '%');
  $('.timeline strong').textContent = step && step < slider.max ? label : '';
  $('#change').textContent = captions[step];
  chart.setAttribute('aria-label', label + '. ' + Object.keys(history).filter(k => records[k])
    .map(k => records[k].kind + ' ' + records[k].name).join(', '));
  plot(chart, history, records);
  if (previous) {
    for (const key of changedKeys(previous, records)) {
      chart.querySelector('[data-key="' + key + '"]')?.classList.add('changed');
    }
  }
  previous = records;
}
slider.oninput = review;
review();
$('.timeline').hidden = false;
