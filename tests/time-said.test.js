'use strict';
// A time said in words, digits or English mixed in ("en 2 minutes", "两分钟后", "이 분 후에"). The
// time said must be the time used: on an early call a missed "2 minutes" became the 30 minute example.
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const M = require('../server/model');
const { parse } = require('../server/intents');

const SAID = [
  ['en', 'after two minutes', 2], ['en', 'in an hour', 60], ['en', 'give me fifteen minutes', 15],
  ['es', 'en 2 minutos', 2], ['es', 'en dos minutos', 2], ['es', 'en una hora', 60], ['es', 'en 2 minutes', 2], ['es', 'en media hora', 30], ['es', 'en dos horas', 90], ['es', 'en un cuarto de hora', 15],
  ['zh', '2分钟后', 2], ['zh', '两分钟后', 2], ['zh', '一個小時後', 60], ['zh', '半个小时以后', 30], ['zh', '四十五分钟后', 45], ['zh', '一刻钟后', 15],
  ['vi', '2 phút nữa', 2], ['vi', 'hai phút nữa', 2], ['vi', 'một tiếng nữa', 60], ['vi', 'nửa tiếng nữa', 30], ['vi', 'hai mươi phút nữa', 20],
  ['ko', '2분 후에요', 2], ['ko', '이 분 후에요', 2], ['ko', '한 시간 뒤에', 60], ['ko', '이십 분 있다가', 20], ['ko', '삼십 분 뒤에요', 30],
  ['tl', 'pagkatapos ng 2 minuto', 2], ['tl', 'after dalawang minuto', 2], ['tl', 'isang oras pa', 60], ['tl', 'mga kalahating oras', 30], ['tl', 'after 20 minutes po', 20],
];
for (const [code, text, minutes] of SAID) {
  test(`${code}: "${text}" is later, in ${minutes} minutes`, () => {
    const r = parse(text, { lang: code });
    assert.equal(r.intent, 'later', `${text}: ${r.intent}`);
    assert.equal(r.minutesHeard, true, text);
    assert.equal(r.minutes, minutes, text);
  });
}

test('a number or a person is not a time', () => {
  for (const [code, text] of [['ko', '이분은 제 어머니예요'], ['es', 'tengo dos hijos'], ['zh', '我有两个孩子'], ['en', 'I have two sons'], ['vi', 'nhà có hai người']]) {
    assert.ok(!parse(text, { lang: code }).minutesHeard, `${text}: no time heard`);
  }
});

test('"2 minutes ago" is not a time to call back', () => {
  for (const [code, text] of [['en', 'I took it 10 minutes ago'], ['en', 'took it an hour ago'], ['es', 'me la tomé hace 10 minutos'], ['es', 'hace una hora'], ['zh', '十分钟前吃了'], ['zh', '半小时之前'],
    ['vi', 'uống 10 phút trước rồi'], ['ko', '10분 전에 먹었어요'], ['ko', '한 시간 전에요'], ['tl', 'nainom ko na 10 minuto na ang nakalipas']]) {
    assert.notEqual(parse(text, { lang: code }).intent, 'later', text);
  }
});

test('a time with a unit is never read as taken', () => {
  for (const [code, text] of SAID) assert.notEqual(parse(text, { lang: code }).intent, 'taken', text);
});

function busyCall(code = 'es') {
  const W = { es: ['sí', 'estoy ocupada'], ko: ['네', '지금 바빠요'] }[code];
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith('Grace'));
  p.lang = code;
  const call = flow.answer(db, flow.startNext(db, p.id));
  flow.reply(db, call, { text: W[0] });
  assert.equal(call.stage, 'consent');
  flow.reply(db, call, { text: W[1] });
  assert.equal(call.turn.say.at(-1).lineId, 'askCallbackWhen');
  return { db, call, yes: W[0], logs: db.doseLogs.length };
}
const moved = (db, call, from) => (Date.parse(M.slot(db, call.slotId).due) - Date.parse(from)) / 60000;

for (const [code, text] of [['es', 'en 2 minutos'], ['ko', '2분 후에요']]) {
  test(`${code}: busy, then "${text}" moves the call 2 minutes, not 30`, () => {
    const { db, call, logs } = busyCall(code);
    const from = db.clock;
    flow.reply(db, call, { text, confidence: 0.89 });
    assert.equal(call.outcome, 'postponed');
    assert.equal(moved(db, call, from), 2);
    assert.match(call.turn.say.find((l) => l.lineId === 'postponeOk').en, /2 minutes/);
    assert.equal(db.doseLogs.length, logs, 'nothing logged');
  });

  test(`${code}: asked "when are you free", then "${text}" moves the call 2 minutes`, () => {
    const { db, call, yes } = busyCall(code);
    flow.reply(db, call, { text: yes });
    assert.equal(call.turn.say.at(-1).lineId, 'askWhenFree');
    const from = db.clock;
    flow.reply(db, call, { text, confidence: 0.88 });
    assert.equal(call.outcome, 'postponed');
    assert.equal(moved(db, call, from), 2);
  });
}

test('at "when are you free" the model may give the minutes the words did not', () => {
  const { db, call, yes } = busyCall();
  flow.reply(db, call, { text: yes });
  const from = db.clock;
  flow.reply(db, call, { text: 'pues deje veo, ya mero', understood: { intent: 'later', minutes: 15, by: 'gemini' } });
  assert.equal(call.outcome, 'postponed');
  assert.equal(moved(db, call, from), 15);
});

test('at "when are you free" the model never gives a yes, a no or a taken', () => {
  for (const intent of ['taken', 'yes', 'no', 'notTaken']) {
    const { db, call, yes, logs } = busyCall();
    flow.reply(db, call, { text: yes });
    flow.reply(db, call, { text: 'mmm pues deje veo', understood: { intent, by: 'gemini' } });
    assert.equal(call.status, 'active', `${intent}: the call goes on`);
    assert.equal(call.turn.say.at(-1).lineId, 'askWhenFree', `${intent}: asks the time again`);
    assert.equal(db.doseLogs.length, logs, `${intent}: nothing logged`);
  }
});

test('a keyword "later" with no time takes the minutes the model heard', () => {
  const { db, call } = busyCall();
  const from = db.clock;
  flow.reply(db, call, { text: 'más tarde, ando en la calle', understood: { intent: 'later', minutes: 20, by: 'gemini' } });
  assert.equal(call.outcome, 'postponed');
  assert.equal(moved(db, call, from), 20);
});
