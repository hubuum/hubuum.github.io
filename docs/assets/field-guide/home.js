import { choices, explore, guide, printer } from './guide.js';
import { dates, dispatchesAt, dispatchParams } from './observatory.js';
import { maintenance, supportCheck } from './atlas.js';

const $ = selector => document.querySelector(selector);

function observatory() {
  guide();
  const print = printer();
  const today = dates.length - 1;
  const reverse = $('.reverse');
  const dateButtons = document.querySelectorAll('.dates button');
  let view, equipment = 'antenna', eventIndex = 0;

  function dispatch(animate) {
    const { period, records } = view;
    $('#dispatch-asset').textContent = records[equipment].name;
    $('#dispatch-date').textContent = dates[period];
    $('#dispatch-title').textContent = ['Same repair.', 'Contract renewed.', 'Inspection due.'][eventIndex];
    $('#dispatch-context').textContent = [
      equipment === 'antenna'
        ? 'Six months ago, Engineering maintained Antenna 07. Today it’s Field Ops. Compare the dispatches to see who approves the work.'
        : 'Engineering has looked after Antenna 12 all year. Compare the dispatches to see whose approval the team needs.',
      'Procurement files the renewal with the contract manager. Compare the dates to see who handles the paperwork.',
      'The maintenance team needs access to the site. Compare the dates to see where to send the inspector and who can help.',
    ][eventIndex];
    $('.simulate-link').search = dispatchParams(period, equipment, eventIndex);
    dateButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === period)));
    print(dispatchesAt(period, equipment)[eventIndex], eventIndex, animate);
  }

  explore(next => {
    const previous = view;
    const lastEquipment = equipment;
    view = next;
    if (next.records[next.id].kind === 'Equipment') equipment = next.id;
    if (previous?.period !== view.period || lastEquipment !== equipment) dispatch(Boolean(previous));

    const ingrid = view.id === 'ingrid';
    reverse.querySelector('span').textContent = ingrid ? 'Back to Antenna 07' : 'Which antennas does Ingrid cover?';
    $('.relationship').textContent = !ingrid
      ? 'Start with a person and follow their contracts back to the equipment. You can query the same links in either direction.'
      : view.records.ingrid.query.ids.length
        ? 'One link between Ingrid and Northstar Care covers both antennas. When the manager changes, update the contract once.'
        : 'Ingrid managed no contracts at this point. Move the date to today to see the antennas she covers through Northstar Care.';
  });
  reverse.hidden = false;
  reverse.onclick = () => {
    view.open(view.id === 'ingrid' ? 'antenna' : 'ingrid');
    $('.sentence').scrollIntoView({ block: 'nearest' });
  };
  $('.continue').onclick = () => {
    equipment = 'antenna';
    view.open('ingrid', today);
    selectEvent(0);
  };
  choices('.dates', index => view.open(view.id, index));
  const selectEvent = choices('.events', index => {
    eventIndex = index;
    dispatch(true);
  });
  afterRestore(() => {
    const period = $('#when').valueAsNumber;
    if (period !== view.period) view.open(view.id, period);
  });
}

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

observatory();
atlas();
schema();
examples();
