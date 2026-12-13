// Plays back answers that TEMPO computed earlier. Only static files are loaded.
const player = document.querySelector('.player');
const video = player.querySelector('video');
const layer = player.querySelector('.boxes');
const part = name => player.querySelector(name);
let boxes = [];

const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function jump(t) {
  video.currentTime = t;
  video.play().catch(() => {}); // the browser may wait for the visitor to press play
}

function timeButton(t, text) {
  const button = document.createElement('button');
  button.className = 'time';
  button.textContent = text;
  button.setAttribute('aria-label', `Play from ${text}`);
  button.onclick = () => jump(t);
  return button;
}

// Every time in an answer becomes a button that plays the video from there, except durations ("for 0:28").
function withTimes(element, text) {
  element.replaceChildren(...text.replace(/(for \d+:\d+)\.0/g, '$1').split(/(?<!for )\b(\d{1,2}:\d{2}(?:\.\d)?)/).map((piece, i) => {
    if (i % 2 === 0) return document.createTextNode(piece);
    const [minutes, seconds] = piece.split(':').map(Number);
    return timeButton(minutes * 60 + seconds, piece.replace('.0', ''));
  }));
}

function show(item, button) {
  for (const other of player.querySelectorAll('.questions button')) other.setAttribute('aria-pressed', other === button);
  part('.answer h2').textContent = item.q;
  withTimes(part('.said'), item.answer);
  part('.note').textContent = item.note;
  part('.note').hidden = !item.note;
  part('.answer details').hidden = !item.facts.length;
  part('.answer ol').replaceChildren(...item.facts.map(([t, text]) => {
    const line = document.createElement('li');
    const said = document.createElement('span');
    withTimes(said, text);
    line.append(timeButton(t, clock(t)), said);
    return line;
  }));
  part('.cost').textContent = item.seconds < 2
    ? 'Answered in about a second on an RTX 5060 Ti, after indexing.'
    : `Answered in ${item.seconds} seconds on an RTX 5060 Ti, after indexing.`;
  boxes = item.boxes.map(({ label, rows }) => {
    const mark = document.createElement('div');
    mark.dataset.label = label;
    mark.className = label === 'Bag' ? 'bag' : '';
    mark.hidden = true;
    return { mark, rows };
  });
  layer.replaceChildren(...boxes.map(b => b.mark));
}

// Positions are stored about once per second; in between, the box moves in a straight line.
function position(rows, t) {
  let low = 0, high = rows.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (rows[middle][0] <= t) low = middle; else high = middle - 1;
  }
  const a = rows[low], b = rows[low + 1];
  if (t < a[0]) return a[0] - t < 0.5 ? a : null;
  if (b && b[0] - a[0] <= 2.1) {
    const share = (t - a[0]) / (b[0] - a[0]);
    return a.map((value, i) => value + share * (b[i] - value));
  }
  return t - a[0] < 0.7 ? a : null;
}

function draw() {
  for (const { mark, rows } of boxes) {
    const at = rows.length ? position(rows, video.currentTime) : null;
    mark.hidden = !at || !video.currentTime;
    if (at) ['left', 'top', 'width', 'height'].forEach((side, i) => { mark.style[side] = at[i + 1] / 10 + '%'; });
  }
  requestAnimationFrame(draw);
}

try {
  const response = await fetch('/media/tempo-answers.json?v=2');
  if (!response.ok) throw new Error(response.status);
  const items = await response.json();
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.group)) {
      const group = document.createElement('section');
      const title = document.createElement('h3');
      title.textContent = item.group;
      group.append(title);
      groups.set(item.group, group);
    }
    const button = document.createElement('button');
    button.textContent = item.q;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => {
      show(item, button);
      jump(item.seek);
      // On a phone the questions are below the video.
      if (video.getBoundingClientRect().top < 0) player.scrollIntoView({ block: 'start' });
    };
    groups.get(item.group).append(button);
  }
  part('.questions').append(...groups.values());
  show(items[0], part('.questions button'));
  player.hidden = false;
  requestAnimationFrame(draw);
} catch {
  document.querySelector('.tempo-demo [role="alert"]').textContent = 'The demo could not be loaded. Please try again later.';
}
