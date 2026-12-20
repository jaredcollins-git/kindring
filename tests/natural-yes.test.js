'use strict';
// People say yes in many ways, mixed with English. Each must be understood, and none of the
// "go ahead" kind may ever log a dose.
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const { parse, clearYes } = require('../server/intents');

const YES = [
  ['en', 'yeah it is a good time'], ['en', 'yep'], ['en', 'uh huh yes'],
  ['es', 'sí, claro'], ['es', 'sip'], ['es', 'correcto'], ['es', 'sí señor'], ['es', 'exacto'],
  ['zh', '对对对'], ['zh', '是啊'], ['zh', '好的'], ['zh', '是，對'],
  ['vi', 'dạ đúng'], ['vi', 'ừ đúng rồi'], ['vi', 'dạ có'], ['vi', 'phải rồi'],
  ['ko', '네네'], ['ko', '예'], ['ko', '그렇습니다'], ['ko', '네 좋아요'],
  ['tl', 'oo naman'], ['tl', 'opo tama'], ['tl', 'oho'],
];
for (const [lang, text] of YES) {
  test(`yes in ${lang}: "${text}"`, () => assert.equal(parse(text, { lang }).intent, 'yes'));
}

const GO_AHEAD = [['en', 'go ahead'], ['es', 'dígame'], ['es', 'con ella habla'], ['zh', '请说'], ['zh', '你说吧'], ['vi', 'nói đi'], ['vi', 'tôi nghe đây'], ['ko', '말씀하세요'], ['ko', '전데요'], ['tl', 'sige po'], ['tl', 'ako nga po']];
for (const [lang, text] of GO_AHEAD) {
  test(`go ahead in ${lang}: "${text}"`, () => assert.equal(parse(text, { lang }).intent, 'goAhead'));
}

const STILL_NOT_YES = [
  ['en', 'not a good time', 'later'], ['es', 'sí, pero todavía no', 'notTaken'], ['es', 'sí, estoy mareada', 'unwell'], ['es', 'un momento', 'later'],
  ['zh', '对，还没吃', 'notTaken'], ['zh', '是的，我头晕', 'unwell'], ['vi', 'dạ chưa', 'notTaken'], ['vi', 'dạ không', 'no'],
  ['ko', '네, 아직 안 먹었어요', 'notTaken'], ['ko', '네, 어지러워요', 'unwell'], ['tl', 'opo, hindi pa', 'notTaken'], ['tl', 'opo, nahihilo ako', 'unwell'],
];
for (const [lang, text, want] of STILL_NOT_YES) {
  test(`not a yes in ${lang}: "${text}" is ${want}`, () => assert.equal(parse(text, { lang }).intent, want));
}

const ring = (code) => {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith('Rosa'));
  p.lang = code;
  return { db, call: flow.answer(db, flow.startNext(db, p.id)) };
};
const WORDS = { // [go ahead, yes, taken]
  en: ['go ahead', 'yes', 'I took it'], es: ['dígame', 'sí', 'ya me la tomé'], zh: ['请说', '对', '吃了'],
  vi: ['nói đi', 'đúng rồi', 'uống rồi'], ko: ['말씀하세요', '네', '먹었어요'], tl: ['sige po', 'opo', 'nainom ko na'],
};
for (const [code, [ahead, yes, taken]] of Object.entries(WORDS)) {
  test(`${code}: go ahead answers who is speaking and a good time, then the dose question is asked`, () => {
    const { db, call } = ring(code);
    flow.reply(db, call, { text: ahead });
    assert.equal(call.stage, 'consent');
    flow.reply(db, call, { text: ahead });
    assert.equal(call.stage, 'ask');
    assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
  });

  test(`${code}: go ahead at the read-back never logs a dose, and a yes does`, () => {
    const { db, call } = ring(code);
    flow.reply(db, call, { text: yes });
    flow.reply(db, call, { text: yes });
    flow.reply(db, call, { text: taken });
    assert.equal(call.stage, 'confirm');
    const before = db.doseLogs.length;
    flow.reply(db, call, { text: ahead });
    assert.equal(db.doseLogs.length, before);
    assert.notEqual(call.outcome, 'taken');
    // The question was asked again: taken, read back, and only then the yes.
    flow.reply(db, call, { text: taken });
    assert.equal(db.doseLogs.length, before);
    flow.reply(db, call, { text: yes });
    assert.equal(db.doseLogs.length, before + 1);
  });
}

// Naming the medicine in the patient's own words is still a clear taken reply.
const NAMED = [
  ['en', 'I took the pill'], ['en', 'took my pills'], ['es', 'ya me tomé la pastilla'], ['es', 'me tomé la medicina'], ['es', 'ya tomé mi medicamento'],
  ['zh', '我吃了药'], ['zh', '药已经吃了'], ['vi', 'tôi uống thuốc rồi'], ['vi', 'uống viên thuốc đó rồi'],
  ['ko', '약 먹었어요'], ['ko', '알약 먹었습니다'], ['tl', 'nainom ko na po ang gamot'], ['tl', 'uminom na ako ng gamot'],
];
for (const [lang, text] of NAMED) {
  test(`naming the medicine is still a clear taken reply in ${lang}: "${text}"`, () => {
    const r = parse(text, { lang });
    assert.equal(r.intent, 'taken');
    assert.equal(clearYes(r, lang, { via: 'typed' }), true);
  });
}

const NAMED_NOT = [['es', 'no me tomé la pastilla', 'notTaken'], ['zh', '药没吃', 'notTaken'], ['vi', 'tôi chưa uống thuốc', 'notTaken'], ['ko', '약 안 먹었어요', 'notTaken'],
  ['tl', 'hindi ko pa nainom ang gamot', 'notTaken'], ['es', 'me tomé la pastilla pero estoy mareada', 'unwell']];
for (const [lang, text, want] of NAMED_NOT) {
  test(`naming the medicine never makes a no a yes in ${lang}: "${text}" is ${want}`, () => assert.equal(parse(text, { lang }).intent, want));
}
