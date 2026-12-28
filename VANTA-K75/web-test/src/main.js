// Test bench: the film of the VANTA K75 HE as live 3D, moved by scrolling.
import { LinearSRGBColorSpace, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import data from './scene.json';
import { Product, aim } from './product.js';
import { bell, ramp } from './timeline.js';
import { runBench } from './bench.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// -- stage -------------------------------------------------------------------------------------
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = LinearSRGBColorSpace;                     // the shader writes finished colours
renderer.setClearColor(0x000000);
const scene = new Scene();
const camera = new PerspectiveCamera();
const product = new Product(data);
let ratio = Math.min(2, Math.max(1.5, devicePixelRatio));               // smooth edges on coarse screens too; lowered if the device is too slow
let dirty = true;

function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  dirty = true;
}

function draw(t) {
  const aspect = innerWidth / innerHeight;
  const portrait = aspect < 1.2;
  const cam = product.set(t);
  // The film is composed for 16:9. The page only adjusts distance and height to the window:
  // on narrow screens closer and higher up, and always clear of the text below.
  let lift = 0;
  if (!comparing()) {
    const cut = bell(t, 8, 9.6, 14.7, 16.2);
    const open = bell(t, 16.8, 18.6, 24.4, 26);
    if (portrait) {
      cam[6] = 0;
      cam[5] *= 0.86 - 0.32 * cut - 0.14 * open;
      lift = 0.16 + 0.14 * cut;
    } else lift = 0.17 * bell(t, 26.2, 27.4, 33, 35) + 0.06 * ramp(1.78 - aspect, 0, 0.5);
  }
  aim(camera, data, cam, innerWidth / innerHeight);
  camera.projectionMatrix.elements[9] = -lift;
  renderer.render(scene, camera);
}

// -- time: a short opening by itself, then the scroll position -----------------------------------
const sections = [...document.querySelectorAll('main section')].map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const copies = [...document.querySelectorAll('.copy')].map((el) => ({ el, show: el.dataset.show.split(' ').map(Number), shade: +(el.dataset.shade ?? 0) }));
const OPENING = 6.75;
let t = 0;
let opening = true;

function wanted() {
  const y = scrollY;
  const max = document.documentElement.scrollHeight - innerHeight;
  for (const s of sections) {
    const a = s.el.offsetTop;
    const b = Math.min(a + s.el.offsetHeight, max);
    if (y <= b || s === sections.at(-1)) return s.from + (s.to - s.from) * clamp((y - a) / Math.max(1, b - a), 0, 1);
  }
  return OPENING;
}

function goTo(i) {
  const s = sections[i];
  scrollTo({ top: i === 0 ? 0 : s.el.offsetTop + innerHeight * 0.02, behavior: calm.matches ? 'auto' : 'smooth' });
}

// -- progress bars, texts ------------------------------------------------------------------------
const bars = data.scenes.map((s, i) => {
  const b = document.createElement('button');
  b.setAttribute('aria-label', `Scene ${i + 1}, ${s.title}`);
  b.append(document.createElement('i'));
  b.onclick = () => goTo(i);
  $('.bars').append(b);
  return b;
});

function page() {
  const starts = [...data.scenes.map((s) => s.start), data.end];
  bars.forEach((b, i) => {
    const f = clamp((t - starts[i]) / (starts[i + 1] - starts[i]), 0, 1);
    b.firstChild.style.setProperty('--fill', f.toFixed(3));
    b.toggleAttribute('aria-current', f > 0 && f < 1);
  });
  const narrow = innerWidth / innerHeight < 1.2;
  let shade = 0;
  for (const { el, show: [a, b], shade: k } of copies) {
    const o = clamp((t - a) / 0.45, 0, 1) * clamp((b - t) / 0.45, 0, 1);
    el.style.opacity = o;
    el.style.visibility = o > 0.02 ? 'visible' : 'hidden';
    shade = Math.max(shade, o * (narrow ? Math.max(k, 0.8) : k));
  }
  $('#shade').style.opacity = comparing() ? 0 : shade;
  document.querySelectorAll('[data-way]').forEach((b) => {
    const now = product.paint ? product.paint.to : Math.round(product.time.share(1) + 2 * product.time.share(2));
    b.setAttribute('aria-pressed', String(+b.dataset.way === now));
  });
}

// -- comparison with the Blender render ------------------------------------------------------------
const wipe = $('#wipe');
const picture = $('#render');
const comparing = () => !wipe.hidden;
let shownFrame = -1;
$('#compare').onclick = (e) => {
  wipe.hidden = !wipe.hidden;
  e.currentTarget.setAttribute('aria-pressed', String(comparing()));
  shownFrame = -1;
  dirty = true;
};
$('#split').oninput = (e) => wipe.style.setProperty('--split', e.target.value + '%');
wipe.style.setProperty('--split', '50%');

function compare() {
  // Blender rendered three pictures per second; the live picture is drawn for the same moment
  const f = clamp(Math.round((t * data.fps) / 8) * 8, 0, data.end * data.fps);
  if (f !== shownFrame) {
    shownFrame = f;
    picture.src = `./film/${String(f).padStart(4, '0')}.webp`;
  }
  return f / data.fps;
}

// -- the visitor's own keyboard ---------------------------------------------------------------------
const CODES = {
  Escape: 'Esc', Backquote: 'Grave', Minus: 'Minus', Equal: 'Equal', Backspace: 'Backspace', Home: 'Home', Tab: 'Tab', BracketLeft: 'LBracket', BracketRight: 'RBracket',
  Backslash: 'Backslash', PageUp: 'PgUp', CapsLock: 'CapsLock', Semicolon: 'Semicolon', Quote: 'Quote', Enter: 'Enter', PageDown: 'PgDn', ShiftLeft: 'LShift', Comma: 'Comma',
  Period: 'Period', Slash: 'Slash', ShiftRight: 'RShift', ArrowUp: 'Up', ControlLeft: 'LCtrl', MetaLeft: 'LWin', AltLeft: 'LAlt', Space: 'Space', AltRight: 'RAlt',
  ContextMenu: 'Fn', ControlRight: 'RCtrl', ArrowLeft: 'Left', ArrowDown: 'Down', ArrowRight: 'Right', PrintScreen: 'Prt', Delete: 'Del', IntlBackslash: 'LShift',
};
const number = new Map(data.keys.map((k, i) => [k.id, i]));
const keyOf = (code) => number.get(CODES[code] ?? code.replace(/^(Key|Digit)/, ''));
addEventListener('keydown', (e) => { const i = keyOf(e.code); if (i !== undefined) product.hold(i, true); });
addEventListener('keyup', (e) => { const i = keyOf(e.code); if (i !== undefined) product.hold(i, false); });
addEventListener('blur', () => product.held.fill(0));
canvas.addEventListener('pointerdown', () => { if (t > 10.9 && t < 14.5) product.hold(data.sampleKey, true); });
addEventListener('pointerup', () => product.hold(data.sampleKey, false));
addEventListener('pointercancel', () => product.hold(data.sampleKey, false));

document.querySelectorAll('[data-way]').forEach((b) => { b.onclick = () => product.repaint(+b.dataset.way); });

// -- main loop ---------------------------------------------------------------------------------------
let last = 0;
let slow = 0;
const times = [];
let testing = false;

function frame(now) {
  requestAnimationFrame(frame);
  if (testing) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  let to = wanted();
  if (opening) {
    if (calm.matches || t >= OPENING) opening = false;
    else { t = Math.min(OPENING, t + dt * (scrollY > 4 ? 3.2 : 1)); to = t; dirty = true; }
  }
  if (!opening) {
    const step = calm.matches ? to - t : (to - t) * (1 - Math.exp(-dt * 7));
    if (Math.abs(to - t) > 5e-4) { t += step; dirty = true; }
  }
  // an edition chosen by hand lasts as long as the scene
  if (product.paint?.done && product.paint.to !== 0 && (t < 26.3 || t > 35.3)) product.repaint(0);
  const moving = product.tick(dt);
  if (!dirty && !moving) { times.length = 0; return; }
  dirty = false;
  draw(comparing() ? compare() : t);
  page();
  // frame rate, and fewer pixels if this device cannot keep up
  times.push(dt * 1000);
  if (times.length === 30) {
    const avg = times.reduce((a, b) => a + b) / 30;
    times.length = 0;
    $('#rate').textContent = `${Math.round(1000 / avg)} frames/s`;
    slow = avg > 24 ? slow + 1 : 0;
    if (slow > 1 && ratio > 0.85) { ratio = Math.max(0.85, ratio * 0.8); slow = 0; resize(); }
  }
}

// -- speed test -----------------------------------------------------------------------------------------
const report = $('#report');

/** Works without https too, for example on a phone in the same Wi-Fi. */
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older way below */ }
  const box = document.createElement('textarea');
  box.value = text;
  report.append(box);
  box.select();
  const ok = document.execCommand('copy');
  box.remove();
  return ok;
}

$('#report-close').onclick = () => report.close();
$('#bench').onclick = async () => {
  report.showModal();
  $('#report-table').hidden = $('#report-copy').hidden = true;
  $('#report-close').disabled = true;
  $('#report-device').textContent = '';
  testing = true;
  const r = await runBench({ renderer, draw, product, progress: (s) => { $('#report-state').textContent = s; } });
  testing = false;
  dirty = true;
  $('#report-state').textContent = r.verdict;
  $('#report-table tbody').replaceChildren(...r.rows.map((x) => { const tr = document.createElement('tr'); [x.title, x.time, x.possible].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.append(td); }); return tr; }));
  $('#report-table').hidden = $('#report-copy').hidden = false;
  $('#report-device').textContent = r.device;
  $('#report-close').disabled = false;
  $('#report-copy').onclick = async (e) => { const b = e.currentTarget; b.firstChild.textContent = (await copy(r.text)) ? 'Copied' : 'Copying is blocked'; };
};

// -- start --------------------------------------------------------------------------------------------------
const started = performance.now();
try {
  await product.load();
  scene.add(product.group);
  resize();
  addEventListener('resize', resize);
  if (scrollY > innerHeight * 0.3 || calm.matches) { opening = false; t = wanted(); }
  draw(t);
  document.body.classList.add('ready');
  window.k75 = { product, renderer, camera, scene, draw, data, loadMs: performance.now() - started, get t() { return t; }, bench: () => runBench({ renderer, draw, product, progress() {} }), pause(v) { testing = v; } };
  requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
} catch (e) {
  $('#status').textContent = renderer.getContext()?.isContextLost?.() === false ? 'The keyboard could not be loaded. Check the connection and reload the page.' : 'This browser cannot show live 3D (WebGL 2 is missing or switched off).';
  throw e;
}
