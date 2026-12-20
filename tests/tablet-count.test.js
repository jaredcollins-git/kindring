'use strict';
// The weekly pill count. Nobody sees a dose taken, so about once a week, after a dose is
// confirmed, the patient is asked how many tablets are left. The answer is checked against the
// doses logged:
//   fits            -> "That matches our record."
//   more left       -> "By our count, N doses may have been missed. Do you remember when?" -> nurse
//   fewer left      -> nurse (extra doses, lost or shared tablets: the nurse asks, not Kindring)
//   no number, "I don't know" -> left there, no flag.
// A dose already logged is never changed by the count, by a hang-up, or by a key press.
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const M = require('../server/model');
const lang = require('../server/lang');
const { readCount } = require('../server/intents');

// Minh: Atorvastatin, one tablet at night, 60 days, day 15. Days 1 to 14 logged as taken except
// day 9. After tonight's dose: 14 taken, 1 not, of 60 given: 45 or 46 should be left.
function minh(code = 'vi') {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith('Minh'));
  p.lang = code;
  const call = flow.answer(db, flow.startNext(db, p.id));
  return { db, p, call, rx: db.prescriptions.find((r) => r.patientId === p.id) };
}
function toCount({ db, call }) {
  // Answered in the call's own language, so the call stays in it.
  const L = lang.get(call.lang || M.patient(db, call.patientId).lang);
  const yes = L.keywords.yes[0];
  flow.reply(db, call, { text: yes });
  flow.reply(db, call, { text: yes });
  flow.reply(db, call, { text: L.keywords.taken[0] });
  assert.equal(call.stage, 'confirm');
  flow.reply(db, call, { text: yes });
  return call;
}
const nurseFlags = (db, p) => db.flags.filter((f) => f.patientId === p.id && f.intent === 'tabletCount');

test('after the dose is logged, the count is asked in the call language', () => {
  const ctx = minh('vi');
  const logs = ctx.db.doseLogs.length;
  toCount(ctx);
  assert.equal(ctx.call.stage, 'tabletCount');
  assert.equal(ctx.db.doseLogs.length, logs + 1, 'the dose is logged before the count');
  const ask = ctx.call.turn.say.at(-1);
  assert.equal(ask.lineId, 'askTabletsLeft');
  assert.match(ask.text, /Atorvastatin/);
  assert.match(ask.text, /còn bao nhiêu viên/);
});

for (const said of ['46', 'còn 46 viên', 'bốn mươi lăm', '45 left']) {
  test(`"${said}" fits the doses logged`, () => {
    const ctx = minh('vi');
    toCount(ctx);
    flow.reply(ctx.db, ctx.call, { text: said });
    assert.equal(ctx.call.outcome, 'taken');
    assert.ok(ctx.call.turn.say.some((l) => l.lineId === 'countMatches'));
    assert.equal(nurseFlags(ctx.db, ctx.p).length, 0);
    assert.equal(ctx.rx.counts.at(-1).left, /46/.test(said) ? 46 : 45);
  });
}

test('more tablets left than logged: asked when, the nurse is told, no log changes', () => {
  const ctx = minh('vi');
  toCount(ctx);
  const logs = ctx.db.doseLogs.length;
  const taken = ctx.db.slots.filter((s) => s.status === 'taken').length;
  flow.reply(ctx.db, ctx.call, { text: 'còn 48 viên' });
  assert.equal(ctx.call.stage, 'countWhen');
  const line = ctx.call.turn.say.at(-1);
  assert.equal(line.lineId, 'countMissed');
  assert.match(line.en, /2 doses may have been missed/);
  assert.doesNotMatch(line.en, /you missed/i);
  flow.reply(ctx.db, ctx.call, { text: 'tối hôm kia tôi quên' });
  assert.equal(ctx.call.outcome, 'taken');
  const [f] = nurseFlags(ctx.db, ctx.p);
  assert.ok(f, 'a nurse flag');
  assert.equal(f.type, 'tabletCount', 'its own flag type, "Tablet count"');
  assert.match(f.reason, /48 Atorvastatin left, expected 45 to 46/);
  assert.match(f.reason, /About 2 doses logged as taken may have been missed/);
  assert.equal(f.count.when, 'tối hôm kia tôi quên', 'their answer to "when", as said');
  assert.deepEqual([f.count.left, f.count.least, f.count.most, f.count.given, f.count.doses, f.count.kind], [48, 45, 46, 60, 2, 'more']);
  assert.equal(f.say, 'As per our calculation, 2 doses may have been missed. Can you tell me when?', 'words for the nurse to use');
  assert.equal(ctx.db.doseLogs.length, logs, 'no log removed');
  assert.equal(ctx.db.slots.filter((s) => s.status === 'taken').length, taken, 'no slot changed');
});

test('one more than logged says one dose, singular; the nurse is given "one dose may have been missed"', () => {
  const ctx = minh('en');
  toCount(ctx);
  flow.reply(ctx.db, ctx.call, { text: 'forty seven tablets left' });
  assert.match(ctx.call.turn.say.at(-1).en, /By our count, 1 dose may have been missed/);
  flow.reply(ctx.db, ctx.call, { text: 'I think Tuesday night' });
  assert.equal(nurseFlags(ctx.db, ctx.p)[0].say, 'As per our calculation, one dose may have been missed. Can you tell me when?');
});

test('fewer tablets than possible: the nurse is told, and the patient is not questioned', () => {
  const ctx = minh('vi');
  toCount(ctx);
  flow.reply(ctx.db, ctx.call, { text: 'bốn mươi viên' });
  assert.equal(ctx.call.outcome, 'taken');
  assert.ok(ctx.call.turn.say.some((l) => l.lineId === 'tellingTeam'));
  const [f] = nurseFlags(ctx.db, ctx.p);
  assert.match(f.reason, /40 Atorvastatin left, expected 45 to 46.*Fewer than expected/);
  assert.equal(f.count.kind, 'fewer');
  assert.match(f.say, /fewer tablets than expected/);
});

test('"I don\'t know" or no number: left there, with no flag', () => {
  const a = minh('vi');
  toCount(a);
  flow.reply(a.db, a.call, { text: 'tôi không biết' });
  assert.equal(a.call.outcome, 'taken');
  assert.ok(a.call.turn.say.some((l) => l.lineId === 'countOkay'));
  const b = minh('vi');
  toCount(b);
  flow.reply(b.db, b.call, { text: 'hmm' });
  assert.equal(b.call.stage, 'tabletCount', 'asked once more');
  flow.reply(b.db, b.call, { silence: true });
  assert.equal(b.call.outcome, 'taken');
  assert.equal(nurseFlags(a.db, a.p).length + nurseFlags(b.db, b.p).length, 0);
});

test('a count above what was given is asked again, then checked by the nurse', () => {
  const ctx = minh('en');
  toCount(ctx);
  flow.reply(ctx.db, ctx.call, { text: '500' });
  assert.equal(ctx.call.stage, 'tabletCount');
  flow.reply(ctx.db, ctx.call, { text: '500' });
  assert.equal(ctx.call.outcome, 'taken');
  assert.match(nurseFlags(ctx.db, ctx.p)[0].reason, /more than the 60 given/);
});

test('the count in words, in every language', () => {
  for (const [code, said] of [['es', 'me quedan cuarenta y seis'], ['zh', '还有四十六片'], ['vi', 'còn bốn mươi sáu viên'], ['ko', '마흔여섯 알 남았어요'], ['tl', "apatnapu't anim pa po"], ['en', 'forty six']]) {
    const ctx = minh(code);
    toCount(ctx);
    assert.equal(ctx.call.stage, 'tabletCount', code);
    flow.reply(ctx.db, ctx.call, { text: said });
    assert.ok(ctx.call.turn.say.some((l) => l.lineId === 'countMatches'), `${code}: ${said}`);
  }
});

test('a hang-up at the count keeps the dose logged; at "when" the nurse still hears', () => {
  const a = minh('vi');
  toCount(a);
  flow.hangUp(a.db, a.call);
  assert.equal(a.call.outcome, 'taken');
  assert.equal(M.slot(a.db, a.call.slotId).status, 'taken');
  assert.ok(!a.db.flags.some((f) => f.slotId === a.call.slotId && f.type === 'missed'));
  const b = minh('vi');
  toCount(b);
  flow.reply(b.db, b.call, { text: '48' });
  flow.phoneEnded(b.db, b.call, 'completed');
  assert.equal(b.call.outcome, 'taken');
  assert.equal(M.slot(b.db, b.call.slotId).status, 'taken');
  assert.match(nurseFlags(b.db, b.p)[0].reason, /ended before they said when/);
});

test('key 3 at the count reaches a nurse, and the dose stays logged', () => {
  const ctx = minh('vi');
  toCount(ctx);
  flow.key(ctx.db, ctx.call, '3');
  assert.equal(ctx.call.outcome, 'taken');
  assert.equal(ctx.call.endedAs, 'urgent');
  assert.equal(M.slot(ctx.db, ctx.call.slotId).status, 'taken');
  assert.ok(ctx.db.flags.some((f) => f.slotId === ctx.call.slotId && f.type === 'urgent'));
});

test('not asked before day 8, within a week of the last count, or on a keypad call', () => {
  // Rosa is on day 3.
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const rosa = db.patients.find((x) => x.name.startsWith('Rosa'));
  const c1 = flow.answer(db, flow.startNext(db, rosa.id));
  flow.reply(db, c1, { text: 'Sí' });
  flow.reply(db, c1, { text: 'Sí' });
  flow.reply(db, c1, { text: 'Ya me la tomé' });
  flow.reply(db, c1, { text: 'Sí' });
  assert.equal(c1.outcome, 'taken');
  assert.ok(!c1.turn.say.some((l) => l.lineId === 'askTabletsLeft'));
  // Minh was counted today.
  const ctx = minh('vi');
  ctx.rx.counts = [{ at: ctx.db.clock, left: 46 }];
  toCount(ctx);
  assert.equal(ctx.call.outcome, 'taken');
  // Minh on the keypad.
  const k = minh('vi');
  flow.key(k.db, k.call, '1');
  flow.key(k.db, k.call, '1');
  flow.key(k.db, k.call, '1');
  flow.key(k.db, k.call, '1');
  assert.equal(k.call.outcome, 'taken');
});

test('the nurse can ask for a count on the next call, even early', () => {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const grace = db.patients.find((x) => x.name.startsWith('Grace'));
  grace.lang = 'en';
  db.prescriptions.find((r) => r.patientId === grace.id).countAsk = 'next';
  const call = flow.answer(db, flow.startNext(db, grace.id));
  toCount({ db, call });
  assert.equal(call.stage, 'tabletCount');
});

const COUNTS = [
  ['en', 'five left', 5], ['en', 'I have 12 tablets', 12], ['en', 'none, all gone', 0], ['en', 'forty-five', 45], ['en', 'I do not know', null],
  ['es', 'me quedan cinco', 5], ['es', 'treinta y cinco pastillas', 35], ['es', 'ya no tengo', 0], ['es', 'no sé', null],
  ['zh', '还剩二十五片', 25], ['zh', '還有十二片', 12], ['zh', '吃完了', 0], ['zh', '不知道', null],
  ['vi', 'còn hai mươi lăm viên', 25], ['vi', 'mười hai viên', 12], ['vi', 'hết rồi', 0], ['vi', 'tôi không biết', null],
  ['ko', '스물다섯 알 남았어요', 25], ['ko', '열두 개요', 12], ['ko', '이십오 알', 25], ['ko', '모르겠어요', null],
  ['tl', "dalawampu't lima pa po", 25], ['tl', 'labindalawa po', 12], ['tl', 'ubos na po', 0], ['tl', 'hindi ko po alam', null],
];
for (const [code, text, n] of COUNTS) {
  test(`${code}: "${text}" is ${n === null ? 'no count' : n}`, () => assert.equal(readCount(text, code), n));
}
