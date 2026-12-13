import { icon } from './diagram.js?v=7';

// Travel along the same SVG curves that connect the buttons. The viewBox is
// 1000 by 1000 even when the chart is tall, so both axes map to percentages.
function leg(chart, from, to) {
  const edge = [from, to].sort().join('-');
  const path = chart.querySelector('[data-edge="' + edge + '"] .route');
  path.setAttribute('pathLength', '1');
  return { path, length: path.getTotalLength(), reverse: from > to };
}

export function createPlayer(root) {
  const find = selector => root.querySelector(selector);
  const chart = find('.chart');
  const marker = find('#traveller');
  const pickup = find('#pickup');
  const toggle = find('#try');
  const draft = find('#draft');
  const address = find('#address');
  const message = find('#assembled');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hold = 1500, travel = 1280;
  let example, legs, index, frame, last, elapsed, running;
  const finished = () => index === example.stops.length - 1;

  function controls() {
    const [symbol, label] = !example ? ['play', 'Play event'] : finished() ? ['replay', 'Replay'] :
      running ? ['pause', 'Pause'] : ['play', 'Resume'];
    toggle.innerHTML = icon(symbol) + label;
    find('#finish').hidden = !example || finished();
    find('#customize').hidden = !example || !finished();
  }

  function trace() {
    legs = example.stops.slice(1).map(({key}, i) => leg(chart, example.stops[i].key, key));
    paint();
  }
  function paint() {
    const t = Math.max(0, (elapsed - hold) / travel);
    for (const [i, {path, reverse}] of legs.entries()) {
      path.style.strokeDashoffset = (reverse ? -1 : 1) * (i < index ? 0 : i === index ? 1 - t : 1);
    }
    if (marker.hidden || finished()) return;
    const {path, length, reverse} = legs[index];
    const point = path.getPointAtLength(length * (reverse ? 1 - t : t));
    marker.style.left = point.x / 10 + '%';
    marker.style.top = point.y / 10 + '%';
  }

  // Leave the centre of the portrait chart clear for the planet and its label.
  function positionPickup() {
    if (pickup.hidden) return;
    const node = find('.reading');
    const x = node.offsetLeft;
    const y = node.offsetTop;
    const half = (pickup.offsetWidth + 12) / 2;
    const row = y / chart.clientHeight;
    const above = chart.clientWidth < 640 ? (row > .2 && row < .45) || row > .75 : row > .45;
    const gap = chart.clientHeight < 480 ? 4 : 8;
    pickup.style.left = Math.max(half, Math.min(x, chart.clientWidth - half)) + 'px';
    pickup.style.top = (above ? y - node.offsetHeight / 2 - pickup.offsetHeight - gap : y + node.offsetHeight / 2 + gap) + 'px';
  }
  new ResizeObserver(positionPickup).observe(chart);

  function arrive() {
    const stop = example.stops[index];
    const node = find('[data-key="' + stop.key + '"]');
    find('.reading')?.classList.remove('reading');
    node.classList.add('visited', 'reading');
    marker.hidden = true;
    pickup.hidden = false;
    pickup.textContent = (finished() && example.to ? 'To' : stop.field.replaceAll('_', ' ')) + ' · ' + stop.value;
    positionPickup();
    if (stop.text) {
      const line = document.createElement('span');
      line.textContent = stop.text + ' ';
      message.append(line);
    }
    if (finished()) {
      running = false;
      address.textContent = example.to ? 'To ' + stop.value : 'No linked recipient';
      if (!example.to) message.append('Bergen had no linked server last year. Switch to Today to follow the new connection.');
    } else {
      address.textContent = 'Collecting data · ' + (index + 1) + ' / ' + example.stops.length;
    }
    paint();
    controls();
  }
  function tick(time) {
    elapsed += last ? Math.min(100, time - last) : 0;
    last = time;
    if (elapsed >= hold + travel) {
      elapsed = 0;
      index++;
      arrive();
    } else if (elapsed >= hold) {
      marker.hidden = false;
      pickup.hidden = true;
      paint();
    }
    if (running) frame = requestAnimationFrame(tick);
  }
  function pause() {
    cancelAnimationFrame(frame);
    running = false;
    controls();
  }
  function finish() {
    pause();
    while (!finished()) {
      index++;
      arrive();
    }
  }
  function start(data) {
    example = data;
    index = elapsed = last = 0;
    draft.hidden = false;
    message.replaceChildren();
    running = true;
    trace();
    arrive();
    if (reduced.matches) finish();
    if (running) frame = requestAnimationFrame(tick);
  }
  function stop() {
    if (!example) return;
    cancelAnimationFrame(frame);
    example = null;
    running = false;
    draft.hidden = marker.hidden = pickup.hidden = true;
    controls();
  }
  chart.addEventListener('connected', () => { if (example) trace(); });
  find('#finish').onclick = () => { finish(); toggle.focus({ preventScroll: true }); };
  reduced.addEventListener('change', () => { if (example && reduced.matches) finish(); });
  return {
    start, stop, pause, get current() { return example; },
    toggle(play) {
      if (!example || finished()) play();
      else if (running) pause();
      else {
        running = true;
        last = 0;
        controls();
        frame = requestAnimationFrame(tick);
      }
    }
  };
}
