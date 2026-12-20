'use strict';
// English said on a call in another language. People mix: "estoy busy", "nasa work ako".
//   all English  -> the call answers in English, with no announcement;
//   mixed        -> the call stays in its language ("llámeme in 20 minutes");
//   one word     -> "OK", "yes", "busy" never move a call: everyone says them.
// The patient's own language (next calls) never becomes English unless they ask for it by name.
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const M = require('../server/model');
const lang = require('../server/lang');
const twilio = require('../server/adapters/twilio');
const { parse, saidInEnglish } = require('../server/intents');

const OTHERS = lang.codes().filter((c) => c !== 'en');

const READ = [
  ['es', 'estoy busy ahorita', 'later'], ['es', 'llámeme in 20 minutes', 'later'], ['es', 'I took it', 'taken'], ['es', 'todavía no, I forgot', 'notTaken'],
  ['es', 'I am his daughter, he is sleeping', 'someoneElse'], ['es', 'quiero hablar con la nurse', 'wantPerson'],
  ['zh', '我很 busy', 'later'], ['zh', 'ok 我吃了', 'taken'], ['zh', 'not yet', 'notTaken'],
  ['vi', 'tôi đang busy', 'later'], ['vi', 'yes uống rồi', 'taken'], ['vi', 'I feel dizzy', 'unwell'],
  ['ko', 'yes 먹었어요', 'taken'], ['ko', '지금 meeting 중이라 바빠요', 'later'], ['ko', 'no thank you', 'no'],
  ['tl', 'nasa work pa ako, mamaya na', 'later'], ['tl', 'opo, done na po', 'taken'], ['tl', 'I will call you later, busy ako', 'later'],
  ['en', 'no I am his brother, he went outside', 'someoneElse'],
];
for (const [code, text, intent] of READ) {
  test(`${code}: "${text}" is ${intent}`, () => assert.equal(parse(text, { lang: code }).intent, intent));
}

const LANGUAGE = [
  ['es', 'I am busy right now', true], ['es', 'call me in two minutes', true], ['es', 'no', false], ['es', 'no me la he tomado', false], ['es', 'ok', false], ['es', 'busy', false],
  ['es', 'llámeme in 20 minutes', false], ['zh', 'I was outside', true], ['zh', '我很 busy', false], ['zh', 'ok', false],
  ['vi', 'I was outside', true], ['vi', 'yes', false], ['vi', 'tôi đang busy', false],
  ['ko', 'I already took it', true], ['ko', 'okay yes', false], ['ko', '지금 busy 해요', false],
  ['tl', 'I will take it at home', true], ['tl', 'nasa work ako', false], ['tl', 'busy ako', false],
];
for (const [code, text, english] of LANGUAGE) {
  test(`${code}: "${text}" ${english ? 'is' : 'is not'} said in English`, () => assert.equal(saidInEnglish(text, code), english));
}

function callFor(name, code) {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith(name));
  p.lang = code;
  const call = flow.answer(db, flow.startNext(db, p.id));
  return { db, p, call, yes: lang.get(code).keywords.yes[0] };
}
const lastLang = (call) => call.turn.say.at(-1).lang;
const NOT_YET = { es: 'todavía no me la he tomado', zh: '我还没吃药', vi: 'tôi chưa uống thuốc', ko: '아직 안 먹었어요', tl: 'hindi ko pa po nainom' };
const MIXED = { es: 'estoy busy, llámeme in 20 minutes', zh: '我很 busy，20 分钟后再打', vi: 'tôi đang busy, 20 phút nữa gọi lại', ko: '지금 busy 해요, 20분 후에 전화 주세요', tl: 'busy po ako, tawag ulit after 20 minutes' };

for (const code of OTHERS) {
  test(`${code}: a call answered in English goes on in English, with no announcement`, () => {
    const { db, p, call, yes } = callFor('Grace', code);
    flow.reply(db, call, { text: yes });
    assert.equal(call.stage, 'consent');
    flow.reply(db, call, { text: 'call me after 2 minutes' });
    assert.equal(call.outcome, 'postponed');
    assert.equal(call.lang, 'en');
    assert.ok(call.turn.say.every((l) => l.lang === 'en'), 'every line in English');
    assert.ok(!call.turn.say.some((l) => /language/i.test(l.en)), 'no line about the language');
    assert.equal(p.lang, code, 'the patient record keeps its language');
  });

  test(`${code}: English twice does not change the patient record; their own language moves the call back`, () => {
    const { db, p, call } = callFor('Grace', code);
    flow.reply(db, call, { text: 'yes it is me' });
    assert.equal(call.lang, 'en');
    assert.equal(flow.listenLang(call, p), code, 'still heard with their own recognizer');
    flow.reply(db, call, { text: 'yes I am free now' });
    assert.equal(p.lang, code);
    flow.reply(db, call, { text: NOT_YET[code] });
    assert.equal(call.lang, code);
    assert.equal(lastLang(call), code);
  });

  test(`${code}: a mixed reply keeps the call in its language`, () => {
    const { db, call, yes } = callFor('Grace', code);
    flow.reply(db, call, { text: yes });
    flow.reply(db, call, { text: MIXED[code] });
    assert.equal(call.outcome, 'postponed');
    assert.equal(lastLang(call), code);
  });

  test(`${code}: "OK" and "yes" never move a call to English`, () => {
    const { db, call } = callFor('Grace', code);
    flow.reply(db, call, { text: 'OK' });
    flow.reply(db, call, { text: 'yes' });
    assert.notEqual(call.lang, 'en');
    assert.equal(lastLang(call), code);
  });

  test(`${code}: an English word alone never logs a dose without the read-back and its yes`, () => {
    const { db, call } = callFor('Grace', code);
    const logs = db.doseLogs.length;
    for (let i = 0; i < 3; i++) flow.reply(db, call, { text: 'yes' });
    assert.equal(call.stage, 'confirm');
    assert.equal(db.doseLogs.length, logs, 'the read-back and its yes are still needed');
    assert.ok(M.slot(db, call.slotId));
  });
}

test('an English patient moved to Korean is heard in Korean', () => {
  const { db, p, call } = callFor('Grace', 'en');
  flow.reply(db, call, { text: '네, 저예요. 말씀하세요' });
  assert.equal(call.lang, 'ko');
  assert.equal(flow.listenLang(call, p), 'ko');
  assert.match(twilio.twiml(call, lang.get(flow.listenLang(call, p)), ''), /language="ko"/);
});
