// Two hand-placed layouts keep connections legible without a graph dependency.
// Coordinates are percentages. The order also defines the keyboard reading order.
const points = {
  atlas: [46, 49, 50, 34], one: [25, 25, 16, 32], oslo: [8, 21, 16, 10],
  two: [25, 76, 16, 55], bergen: [8, 80, 16, 83],
  release: [40, 14, 50, 10], owner: [57, 14, 84, 10],
  platform: [75, 16, 84, 32], liv: [92, 31, 84, 55],
  agreement: [72, 53, 50, 59], contact: [56, 84, 50, 86], vendor: [88, 83, 84, 86]
};
const symbols = {
  mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  play: '<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  pause: '<path d="M6 4h3v16H6zM15 4h3v16h-3z" fill="currentColor"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
  hook: '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><circle cx="12" cy="6" r="3.5"/><path d="m6 17 5-8m1-3 5 8m1 3H9"/>',
  links: '<path d="m10 13 4-4m-5 1-4 4a4 4 0 1 0 5 6l4-4m0-2 5-5a4 4 0 1 0-6-5l-4 4"/>',
  Person: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21a8 8 0 0 1 16 0M8 15l4 4 4-4"/>',
  Group: '<circle cx="12" cy="8" r="3.3"/><path d="M6 20a6 6 0 0 1 12 0M5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19q0-4 4-5m16 5q0-4-4-5"/>',
  Service: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5m-9 5L3 7m9 5v10M7.5 4.5l9 5"/>',
  Server: '<rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><path d="M6 7h.2M6 17h.2M11 7h6m-6 10h6"/>',
  Deployment: '<path d="m3 12 9 5 9-5M3 17l9 5 9-5M3 7l9-5 9 5-9 5Z"/>',
  Location: '<path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  Vendor: '<path d="M2 21h20M5 21V4l10-2v19m0-12 5 1v11M8 8h.3m3.5 0h.3M8 12h.3m3.5 0h.3M8 16h.3m3.5 0h.3"/>',
  Contact: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M14 10h5m-5 4h4M5 16a3.2 3.2 0 0 1 6.4 0"/><circle cx="8" cy="10" r="2"/>',
  Contract: '<path d="M5 2h10l4 4v16H5Zm9 0v5h5M8 10h8m-8 3h5m-5 5 2-2 2 2 4-2"/>'
};
export function icon(name) {
  return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + symbols[name] + '</svg>';
}

export function drawDiagram(chart) {
  const canvas = chart.querySelector('.wires');
  const nodes = chart.querySelector('#nodes');
  let edges = [];
  let portrait;
  function connect() {
    const vertical = chart.clientWidth < 640;
    const theme = document.documentElement.dataset.theme;
    const offset = vertical ? 2 : 0;
    canvas.setAttribute('viewBox', '0 0 1000 1000');
    canvas.innerHTML = edges.map(({ a, b, tone, active }) => {
      const [x, y] = points[a].slice(offset).map(n => 10 * n);
      const [u, v] = points[b].slice(offset).map(n => 10 * n);
      const bow = theme === 'switchboard' ? 85 : theme === 'notes' ? 0 : 32;
      const d = 'M' + x + ' ' + y + ' Q' + ((x + u) / 2) + ' ' + ((y + v) / 2 + bow) + ' ' + u + ' ' + v;
      return '<g class="' + active + '" data-edge="' + a + '-' + b + '" data-tone="' + tone + '"><path class="bed" d="' + d +
        '"/><path class="route" d="' + d + '"/><path class="pulse" d="' + d + '"/></g>';
    }).join('');
    portrait = vertical;
    chart.dispatchEvent(new Event('connected'));
  }
  new ResizeObserver(() => {
    if (portrait !== (chart.clientWidth < 640)) connect();
  }).observe(chart);
  new MutationObserver(connect).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  return (records, highlight, colors, selected, describe) => {
    const visible = Object.keys(points).filter(key => records[key]);
    const lit = new Set(highlight.flat());
    const pair = (a,b) => highlight.some(path => path.some((key,i) =>
      (key === a && path[i+1] === b) || (key === b && path[i+1] === a)));
    const mode = (on) => !highlight.length ? '' : on ? 'lit' : 'dim';
    edges = [];
    const parts = [];
    for (const key of visible) {
      const record = records[key];
      for (const link of record.links) {
        if (key < link.key) edges.push({ a: key, b: link.key, tone: colors[key] || colors[link.key] || record.kind,
          active: mode(pair(key, link.key)) });
      }
      const [x,y,mx,my] = points[key];
      const tone = colors[key] || record.kind;
      const info = describe(key);
      parts.push('<button class="node ' + mode(lit.has(key)) + '" style="--x:' + x + '%;--y:' + y +
        '%;--mx:' + mx + '%;--my:' + my + '%" data-key="' + key + '" data-tone="' + tone +
        '" aria-pressed="' + (selected === key) + '"><span class="orb">' + icon(record.kind) +
        '</span><span class="identity"><b>' + record.name + '</b><small>' + record.kind +
        '</small></span>' + (info ? '<span class="mark">' + info + '</span>' : '') + '</button>');
    }
    const focus = nodes.contains(document.activeElement) && document.activeElement.dataset.key;
    nodes.innerHTML = parts.join('');
    if (focus) nodes.querySelector('[data-key="' + focus + '"]')?.focus({preventScroll:true});
    connect();
  };
}
