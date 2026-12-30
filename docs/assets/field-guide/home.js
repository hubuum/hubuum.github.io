import { guideAt } from './observatory.js';

const { records } = guideAt();
const choices = document.querySelector('#model fieldset');
const link = document.querySelector('.connection a');

function showContract() {
  const id = choices.querySelector(':checked').value;
  const { name, data, fields } = records[id];
  document.querySelector('#coverage').textContent = data.coverage;
  document.querySelector('#contract').textContent = name;
  document.querySelector('#manager').textContent = fields['Managed by'];
  document.querySelector('#object-name').textContent = encodeURIComponent(name);
  document.querySelector('#contract-data').textContent = JSON.stringify(data, null, 2);
  link.search = new URLSearchParams({ object: id });
}

choices.addEventListener('change', showContract);
window.addEventListener('pageshow', () => requestAnimationFrame(showContract));
showContract();
choices.hidden = false;

// Keep old bookmarks to the interactive exercises useful.
if (['#automation', '#atlas', '#schema'].includes(location.hash)) {
  location.replace(document.querySelector('.open-demo').href + location.hash);
}
