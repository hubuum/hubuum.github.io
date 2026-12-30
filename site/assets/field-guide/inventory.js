import { choices } from './guide.js';
import { maintenance, supportCheck } from './atlas.js';

const $ = selector => document.querySelector(selector);

function atlas() {
  const filter = $('#production');
  const copy = $('.lookup .copy-code');
  copyCode(copy, () => $('#service-query'));
  let site;
  function render() {
    const { paths, teams, query } = maintenance(site, filter.checked);
    $('#teams').textContent = site + ' · ' + teams + (teams === 1 ? ' team' : ' teams');
    const body = $('.paths tbody');
    body.replaceChildren();
    for (const { name, service, environment, owner } of paths) {
      const row = body.insertRow();
      row.insertCell().textContent = name;
      const label = document.createElement('small');
      label.textContent = environment;
      row.insertCell().append(service, label);
      row.insertCell().textContent = owner;
    }
    $('#service-query').textContent = query;
    copy.textContent = 'Copy';
  }
  const chooseSite = choices('.sites', (_, button) => {
    site = button.textContent;
    render();
  });
  chooseSite(0);
  filter.onchange = render;
  $('.site-controls').hidden = false;
  afterRestore(render);
}

// Back navigation can restore native form values after pageshow without an input event.
function afterRestore(refresh) {
  window.addEventListener('pageshow', () => requestAnimationFrame(refresh));
}

function schema() {
  const button = $('.check-rule');
  let step = 0;
  function render() {
    const { missing, total, hours } = supportCheck(step === 2);
    const blocked = step > 0 && missing.length > 0;
    $('#beacon-hours').textContent = hours ?? 'Missing';
    $('.rule-sheet').classList.toggle('blocked', blocked);
    const [title, detail, action] = step === 0
      ? [`Profile · ${total - missing.length} of ${total} records has hours`,
        'Hubuum found support.hours on Atlas alone. It suggests keeping support optional.', 'Require hours and check']
      : blocked
        ? [`Change blocked · ${missing.length} of ${total} would fail`,
          `${missing.join(', ')} needs support hours. Fill in the missing hours and check the proposed rule again.`, 'Add weekday hours and recheck']
        : ['Both services pass',
          'All records meet the proposed rule. You can now activate it to check future writes.', 'Start over'];
    $('#finding-title').textContent = title;
    $('#finding-detail').textContent = detail;
    button.querySelector('span').textContent = action;
  }
  button.onclick = () => {
    step = (step + 1) % 3;
    render();
  };
  button.hidden = false;
  render();
}

function copyCode(copy, activeCode) {
  copy.hidden = !navigator.clipboard?.writeText;
  copy.onclick = async () => {
    const code = activeCode();
    const text = code.textContent;
    try {
      await navigator.clipboard.writeText(text);
      if (activeCode().textContent === text) copy.textContent = 'Copied';
    } catch {
      if (activeCode().textContent === text) {
        window.getSelection().selectAllChildren(code);
        copy.textContent = 'Copy selection';
      }
    }
  };
}

function examples() {
  const snippets = [...document.querySelectorAll('.snippet')];
  const copy = $('.console .copy-code');
  const chooseClient = choices('.clients', index => {
    snippets.forEach((snippet, i) => { snippet.hidden = i !== index; });
    copy.textContent = 'Copy';
  });
  chooseClient(0);
  copyCode(copy, () => $('.snippet:not([hidden]) code'));
}

atlas();
schema();
examples();
