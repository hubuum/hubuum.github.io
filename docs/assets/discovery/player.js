import { icon } from './diagram.js?v=14';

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
  const transport = find('#play-controls');
  const toggle = find('#pause');
  const skip = find('#finish');
  const edit = find('#customize');
  const draft = find('#draft');
  const address = find('#address');
  const message = find('#assembled');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hold = 230, travel = 1050;
  let example, legs, index, frame, last, elapsed, running;
  const finished = () => index === example.route.length - 1;

  function controls() {
    const hadFocus = document.activeElement === skip || document.activeElement === toggle;
    transport.hidden = finished();
    toggle.innerHTML = running ? icon('pause') + 'Pause' : icon('play') + 'Resume';
    if (hadFocus && finished()) edit.focus({ preventScroll: true });
  }

  // Pin the notification tail to the recipient, keeping the card on the
  // chart even when the portrait layout moves the recipient to another row.
  function positionMessage() {
    if (draft.hidden) return;
    const node = find('.reading');
    const x = node.offsetLeft;
    const y = node.offsetTop;
    const gap = node.offsetHeight / 2 + 13;
    const above = y > chart.clientHeight / 2;
    const space = (above ? y : chart.clientHeight - y) - gap - 8;
    draft.style.setProperty('--space', space + 'px');
    const width = draft.offsetWidth;
    // Keep space beside the outer nodes by placing the tail at the
    // recipient's proportional position across the bubble.
    const available = chart.clientWidth - width;
    const left = Math.max(8, Math.min(available * x / chart.clientWidth, available - 8));
    draft.classList.toggle('above', above);
    draft.style.setProperty('--tail', x - left + 'px');
    draft.style.left = left + 'px';
    draft.style.top = (above ? y - gap - draft.offsetHeight : y + gap) + 'px';
  }
  const resize = new ResizeObserver(positionMessage);
  resize.observe(chart);
  resize.observe(draft);

  function trace() {
    legs = example.route.slice(1).map((key, i) => leg(chart, example.route[i], key));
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

  function arrive() {
    const key = example.route[index];
    find('.reading')?.classList.remove('reading');
    find('[data-key="' + key + '"]').classList.add('visited', 'reading');
    marker.hidden = true;
    if (finished()) {
      running = false;
      const { delivery, recipient } = example;
      draft.hidden = false;
      address.textContent = 'To ' + recipient + ' · ' + delivery.address;
      message.textContent = delivery.text;
      positionMessage();
    }
    paint();
    if (index === 0 || finished()) controls();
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
    cancelAnimationFrame(frame);
    while (!finished()) {
      index++;
      arrive();
    }
  }
  function start(data) {
    example = data;
    index = elapsed = last = 0;
    draft.hidden = true;
    address.textContent = message.textContent = '';
    running = true;
    trace();
    arrive();
    if (running && reduced.matches) finish();
    if (running) frame = requestAnimationFrame(tick);
  }
  function stop() {
    if (!example) return;
    cancelAnimationFrame(frame);
    example = null;
    running = false;
    transport.hidden = draft.hidden = marker.hidden = true;
  }
  chart.addEventListener('connected', () => { if (example) trace(); });
  skip.onclick = finish;
  toggle.onclick = () => {
    if (running) return pause();
    running = true;
    last = 0;
    controls();
    frame = requestAnimationFrame(tick);
  };
  reduced.addEventListener('change', () => { if (example && reduced.matches) finish(); });
  return { start, stop, pause, get current() { return example; } };
}
