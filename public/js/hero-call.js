// Hero story, one loop per call: a doctor writes the prescription on an Rx pad, the handwriting
// lifts off as words that travel along the dotted stream to the phone, the phone calls the
// patient, and the call fills the Care cards for the nurse, doctor and family.
// Two calls alternate: Rosa confirms her dose, Minh says he feels dizzy.
// data-phase on the scene drives the doctor and the stream (idle, write, send, call, fade, static);
// data-state on .ct-hcall drives the phone (idle, ringing, speaking, listening, processing, done, urgent).
import { esc, icon } from './lib.js';
import { logo } from './logo.js';
import { ROLES as CARD_ROLES } from './care-card.js';

const CALLS = [
  {
    who: 'Rosa Hernandez', name: 'Rosa', slot: 'After breakfast, 9 am', clock: '9:02', next: 'Next call 1 pm',
    rx: 'Amoxicillin-Clavulanate 500 mg   •   after every meal   •   14 days',
    lines: [
      { from: 'bot', lang: 'es', text: '¿Ya se la tomó?', gloss: 'Have you taken it?' },
      { from: 'patient', lang: 'es', text: 'Sí, ya me la tomé', gloss: 'Yes, I have taken it' },
      { from: 'bot', lang: 'es', text: 'Tomó su pastilla a las 9:02 de la mañana. ¿Es correcto?', gloss: 'You took your pill at 9:02 am. Is that right?' },
      { from: 'patient', lang: 'es', text: 'Sí', gloss: 'Yes' },
    ],
    result: ['taken', 'check', 'Dose confirmed, 9:02 am'],
    // Care card states: [state, text, time]. "start" before the call, numbers after that line,
    // "report" when the report is written, "settle" a moment later.
    cards: {
      start: { nurse: ['scheduled', 'Breakfast dose at 9 am'], doctor: ['scheduled', 'Amoxicillin-Clavulanate, day 3 of 14'], family: ['scheduled', 'Updates after the call'] },
      1: { nurse: ['received', 'Rosa says she took it', '9:02 am'] },
      3: { nurse: ['logged', 'Logged after her yes', '9:02 am'] },
      report: { doctor: ['logged', '6 of 7 doses confirmed so far', '9:03 am'], family: ['received', 'Breakfast dose confirmed', '9:03 am'] },
      settle: { family: ['shared', 'Shared with her son', '9:03 am'] },
    },
  },
  {
    who: 'Minh Nguyen', name: 'Minh', slot: 'Bedtime, 9 pm', clock: '9:01', next: 'Next call 9 pm',
    rx: 'Atorvastatin 20 mg   •   at bedtime   •   60 days',
    lines: [
      { from: 'bot', lang: 'vi', text: 'Quý vị đã uống chưa ạ?', gloss: 'Have you taken it?' },
      { from: 'patient', lang: 'vi', text: 'Uống rồi, nhưng tôi thấy chóng mặt', gloss: 'Took it, but I feel dizzy' },
      { from: 'bot', lang: 'vi', text: 'Y tá sẽ gọi cho quý vị trong vài phút nữa.', gloss: 'A nurse will call you in a few minutes.' },
    ],
    result: ['urgent', 'alert', 'Urgent: nurse calls back'],
    cards: {
      start: { nurse: ['scheduled', 'Bedtime dose at 9 pm'], doctor: ['scheduled', 'Atorvastatin 20 mg, day 15 of 60'], family: ['scheduled', 'Updates after the call'] },
      1: { nurse: ['urgent', 'Minh says he feels dizzy', '9:01 pm'] },
      2: { doctor: ['reviewing', 'His exact words are saved', '9:01 pm'] },
      report: { family: ['private', 'Minh keeps this private', '9:02 pm'] },
    },
  },
];
const ROLES = ['nurse', 'doctor', 'family'];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene = null;
let root = null;
let token = 0;
let ro = null;
let queued = 0;

// The doctor at a desk, writing the prescription. The anchor is where the dotted stream starts.
export function doctorMarkup(variant) {
  return `
  <svg class="ct-doc ct-doc--${variant}" viewBox="0 0 200 150" width="200" height="150" focusable="false" aria-hidden="true">
    <image href="/img/photos/doctor.webp" x="0" y="0" width="200" height="150" preserveAspectRatio="xMidYMid meet"/>
    <circle class="ct-doc__anchor" cx="176" cy="74" r="1"/>
  </svg>`;
}

// The dotted stream from the Rx pad to the phone. Its path is measured in mountHeroCall.
export function flowMarkup() {
  return `
  <svg class="ct-flow" aria-hidden="true" focusable="false">
    <defs>
      <mask id="ct-flow-mask" maskUnits="userSpaceOnUse"><path class="ct-flow__reveal" data-flow-path pathLength="1" d="M0 0"/></mask>
    </defs>
    <path class="ct-flow__dots" id="ct-flow-path" data-flow-path d="M0 0"/>
    <path class="ct-flow__dots ct-flow__dots--lit" data-flow-path mask="url(#ct-flow-mask)" d="M0 0"/>
    <text class="ct-flow__words" dy="-7"><textPath href="#ct-flow-path" startOffset="-100%" id="ct-flow-text">${esc(CALLS[0].rx)}<animate id="ct-flow-anim" attributeName="startOffset" from="-60%" to="100%" dur="2.8s" begin="indefinite" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.77 0 0.175 1"/></textPath></text>
    <circle class="ct-flow__in" r="5" cx="0" cy="0"/>
  </svg>`;
}

export function markup() {
  const bars = Array.from({ length: 9 }, () => '<span></span>').join('');
  const wave = 'M0 20 Q12.5 6 25 20 T50 20 T75 20 T100 20 T125 20 T150 20 T175 20 T200 20 T225 20 T250 20 T275 20 T300 20 T325 20 T350 20 T375 20 T400 20';
  return `
  <div class="ct-hcall" data-state="idle" aria-hidden="true">
    <div class="ct-hcall__phone">
      <div class="ct-hcall__notch"></div>
      <div class="ct-hcall__screen">
        <div class="ct-hcall__status"><span id="hc-clock">9:02</span><span class="ct-hcall__net"><span></span><span></span><span></span></span></div>
        <div class="ct-hcall__caller">
          <span class="ct-hcall__avatar">${logo()}</span>
          <strong>Kindring</strong>
          <span class="ct-hcall__sub" id="hc-sub"></span>
        </div>
        <div class="ct-hcall__talk" id="hc-talk"></div>
        <div class="ct-hcall__foot">
          <span class="ct-hcall__bars">${bars}</span>
          <span class="ct-hcall__state" id="hc-state"></span>
        </div>
        <div class="ct-hcall__voice">
          <span class="ct-hcall__wave">
            <svg viewBox="0 0 400 40" preserveAspectRatio="none" focusable="false"><path class="ct-hcall__wave-a" d="${wave}"/><path class="ct-hcall__wave-b" d="${wave}"/></svg>
          </span>
          <span class="ct-hcall__voice-label">${icon('mic')}<span id="hc-voice">Speaking</span></span>
        </div>
      </div>
    </div>
    <div class="ct-hcall__aside">
      <p class="ct-hcall__tag">Every confirmed dose reaches everyone who cares.</p>
      <ul class="ct-hcall__cards" id="hc-cards">
        ${ROLES.map((r) => `<li class="ct-hcall__card" data-role="${r}">${liveCard(r)}</li>`).join('')}
      </ul>
    </div>
  </div>`;
}

function bubble(l) {
  return `<p class="ct-hcall__bubble ct-hcall__bubble--${l.from}"><span lang="${esc(l.lang)}">${esc(l.text)}</span><span class="ct-hcall__gloss">${esc(l.gloss)}</span></p>`;
}

function resultChip([kind, ic, label], animate = true) {
  const checkSvg = kind === 'taken'
    ? '<svg class="ct-icon ct-dose-chip__check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path class="ct-dose-chip__stroke" pathLength="1" d="M8 12.5l2.5 2.5L16 9.5"/></svg>'
    : icon(ic);
  return `<span class="ct-dose-chip ct-dose-chip--hero ct-status ct-status--${esc(kind)}${animate ? ' is-entering' : ''}" data-state="${esc(kind)}">${checkSvg}<strong class="ct-dose-chip__label">${esc(label)}</strong></span>`;
}

function setState(state, label) {
  root.dataset.state = state;
  root.querySelector('#hc-state').innerHTML = label;
}

function setPhase(p) { scene.dataset.phase = p; }

// Waiting states keep a sweeping clock so the card reads as live, not stalled.
const ROLE_ICON = { nurse: 'flag', doctor: 'stethoscope', family: 'users' };
const LIVE_STATE = {
  scheduled: ['later', 'Scheduled', 'clock'], reviewing: ['unclear', 'Reviewing', 'clock'],
  received: ['taken', 'Received', 'tick'], logged: ['taken', 'Logged', 'tick'], shared: ['taken', 'Shared', 'tick'],
  urgent: ['urgent', 'Urgent', 'alert'], private: ['missed', 'Private', 'lock'],
};
const CLOCK = '<svg class="ct-live__clock" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path class="ct-live__hour" d="M12 12h3.2"/><path class="ct-live__minute" d="M12 12V6.6"/></svg>';
const TICK = '<svg class="ct-live__tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path pathLength="1" d="M8 12.5l2.5 2.5L16 9.5"/></svg>';

function liveMark(mark) {
  if (mark === 'clock') return CLOCK;
  if (mark === 'tick') return TICK;
  return icon(mark);
}

function liveCard(role) {
  return `<div class="ct-live" data-state="scheduled">
    <span class="ct-live__mark" aria-hidden="true">${icon(ROLE_ICON[role])}</span>
    <span class="ct-live__body">
      <span class="ct-live__top"><strong>${esc(CARD_ROLES[role].name)}</strong><time class="ct-live__time tabular"></time></span>
      <span class="ct-live__text"></span>
      <span class="ct-live__state ct-status ct-status--later"></span>
    </span>
    <span class="ct-live__bar" aria-hidden="true"></span>
  </div>`;
}

function setCard(role, [state, text, time = ''], on) {
  const li = root.querySelector(`.ct-hcall__card[data-role="${role}"]`);
  const card = li.querySelector('.ct-live');
  const [kind, label, mark] = LIVE_STATE[state] || LIVE_STATE.received;
  const line = card.querySelector('.ct-live__text');
  const changed = card.dataset.state !== state || line.textContent !== text;
  li.classList.toggle('is-on', on);
  card.classList.toggle('is-on', on);
  card.dataset.state = state;
  card.querySelector('.ct-live__time').textContent = time;
  const chip = card.querySelector('.ct-live__state');
  if (chip.dataset.state !== state) {
    chip.className = `ct-live__state ct-status ct-status--${kind}`;
    chip.innerHTML = `${liveMark(mark)}<span>${esc(label)}</span>`;
    chip.dataset.state = state;
  }
  if (line.textContent !== text) {
    line.classList.remove('is-in');
    line.textContent = text;
    void line.offsetWidth;
    line.classList.add('is-in');
  }
  if (changed && on) {
    li.classList.remove('is-pulse');
    void li.offsetWidth;
    li.classList.add('is-pulse');
  }
}

function applyCards(step, on = true) {
  if (!step) return;
  for (const role of ROLES) if (step[role]) setCard(role, step[role], on);
}

// Measure the doctor's pad and the phone, then draw the stream between them.
function layoutFlow() {
  queued = 0;
  if (!scene) return;
  const doc = [...scene.querySelectorAll('.ct-doc')].find((d) => d.getClientRects().length);
  const phone = scene.querySelector('.ct-hcall__phone');
  if (!doc || !phone) return;
  const box = scene.getBoundingClientRect();
  const a = doc.querySelector('.ct-doc__anchor').getBoundingClientRect();
  const p = phone.getBoundingClientRect();
  const sx = a.left + a.width / 2 - box.left;
  const sy = a.top + a.height / 2 - box.top;
  const side = p.left - box.left > sx + 200;
  const k = side ? 0.8 : 0.55;
  const r = (n) => Math.round(n * 10) / 10;
  const pt = (x, y) => `${r(sx + x * k)} ${r(sy + y * k)}`;
  const lx = sx + 215 * k;
  const ly = sy + 24 * k;
  let d = `M${r(sx)} ${r(sy)} C${pt(75, 6)} ${pt(135, 0)} ${pt(178, -22)} C${pt(222, -44)} ${pt(232, -84)} ${pt(200, -98)} C${pt(168, -112)} ${pt(122, -98)} ${pt(114, -60)} C${pt(106, -22)} ${pt(142, 14)} ${pt(215, 24)}`;
  let ex;
  let ey;
  if (side) {
    ex = p.left - box.left;
    ey = Math.min(Math.max(ly, p.top - box.top + 96), p.bottom - box.top - 96);
    const dx = ex - lx;
    d += ` C${r(lx + dx * 0.35)} ${r(ly + dx * 0.35 * (10 / 73))} ${r(ex - dx * 0.35)} ${r(ey)} ${r(ex)} ${r(ey)}`;
  } else {
    ex = p.left + p.width / 2 - box.left;
    ey = p.top - box.top;
    const dy = Math.max(24, (ey - ly) * 0.6);
    d += ` C${r(lx + 30)} ${r(ly + 4)} ${r(ex)} ${r(ey - dy)} ${r(ex)} ${r(ey)}`;
  }
  scene.querySelectorAll('[data-flow-path]').forEach((n) => n.setAttribute('d', d));
  const dot = scene.querySelector('.ct-flow__in');
  dot.setAttribute('cx', r(ex));
  dot.setAttribute('cy', r(ey));
  scene.querySelector('.ct-flow').classList.add('is-ready');
}
const queueLayout = () => { if (!queued) queued = requestAnimationFrame(layoutFlow); };

// The travel curve is the --ease-in-out token, read from tokens.css.
function useTokenEase() {
  const m = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').match(/cubic-bezier\(([^)]+)\)/);
  if (m) scene.querySelector('#ct-flow-anim').setAttribute('keySplines', m[1].split(',').map((n) => n.trim()).join(' '));
}

function startCall(call) {
  const talk = root.querySelector('#hc-talk');
  talk.innerHTML = '';
  root.querySelector('#hc-clock').textContent = call.clock;
  root.querySelector('#hc-sub').textContent = call.next;
  root.querySelector('#hc-voice').textContent = `${call.name} is speaking`;
  scene.querySelector('#ct-flow-text').firstChild.textContent = call.rx;
  applyCards(call.cards.start, false);
  return talk;
}

async function play(t) {
  let i = 0;
  while (t === token) {
    const call = CALLS[i % CALLS.length];
    const live = () => t === token;
    const talk = startCall(call);
    if (reduced()) {
      setPhase('static');
      scene.querySelector('#ct-flow-text').setAttribute('startOffset', '4%');
      talk.innerHTML = call.lines.slice(-3).map(bubble).join('');
      root.querySelector('#hc-sub').textContent = `Called ${call.who}, ${call.slot}`;
      setState('done', resultChip(call.result, false));
      for (const key of Object.keys(call.cards).filter((k) => k !== 'start')) applyCards(call.cards[key]);
      return;
    }
    setPhase('idle');
    setState('idle', `${icon('clock')}${esc(call.next)}`);
    await wait(500); if (!live()) return;

    setPhase('write');
    await wait(2000); if (!live()) return;

    setPhase('send');
    setState('idle', `${icon('pending')}Dose times arriving`);
    scene.querySelector('#ct-flow-anim').beginElement();
    await wait(2700); if (!live()) return;

    setPhase('call');
    root.querySelector('#hc-sub').textContent = `Calling ${call.who}, ${call.slot}`;
    setState('ringing', `${icon('phone')}Ringing`);
    await wait(1300); if (!live()) return;

    for (const [n, l] of call.lines.entries()) {
      const bot = l.from === 'bot';
      setState(bot ? 'speaking' : 'listening', bot ? `${icon('waveform')}Kindring speaking` : `${icon('mic')}Listening`);
      talk.insertAdjacentHTML('beforeend', bubble(l));
      while (talk.children.length > 3) talk.firstElementChild.remove();
      await wait(bot ? 1500 : 900); if (!live()) return;
      applyCards(call.cards[n]);
      if (!bot) { await wait(600); if (!live()) return; }
    }
    setState('processing', `${icon('pending')}Writing the report`);
    await wait(900); if (!live()) return;
    setState(call.result[0] === 'taken' ? 'done' : 'urgent', resultChip(call.result, true));
    applyCards(call.cards.report);
    await wait(1400); if (!live()) return;
    applyCards(call.cards.settle);
    await wait(3000); if (!live()) return;

    setPhase('fade');
    await wait(500); if (!live()) return;
    i += 1;
  }
}

export function mountHeroCall(container) {
  scene = container.querySelector('[data-hero-scene]');
  root = scene && scene.querySelector('.ct-hcall');
  if (!root) return;
  token += 1;
  useTokenEase();
  layoutFlow();
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(queueLayout);
    ro.observe(scene);
    scene.querySelectorAll('.ct-doc, .ct-hcall__phone').forEach((n) => ro.observe(n));
  }
  window.addEventListener('resize', queueLayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueLayout);
  play(token);
}

export function stopHeroCall() {
  token += 1;
  if (ro) ro.disconnect();
  ro = null;
  window.removeEventListener('resize', queueLayout);
  if (queued) cancelAnimationFrame(queued);
  queued = 0;
  scene = null;
  root = null;
}
