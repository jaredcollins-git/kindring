'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { detect, shouldSwitch } = require('../server/langdetect');
const { seed } = require('../server/seed');
const flow = require('../server/flow');

const cases = [
  ['ya me la tomé', 'es'], ['todavía no he comido', 'es'], ['estoy mareada', 'es'],
  ['吃了', 'zh'], ['我還沒吃', 'zh'], ['uống rồi', 'vi'], ['tôi bị chóng mặt', 'vi'], ['먹었어요', 'ko'],
  ['nainom ko na po', 'tl'], ['hindi pa ako kumakain', 'tl'], ['nahihilo po ako', 'tl'],
  ['Spanish please', 'es'], ['en español por favor', 'es'], ['说中文', 'zh'], ['Mandarin', 'zh'], ['Korean please', 'ko'], ['Tagalog po', 'tl'], ['Vietnamese', 'vi'],
];
for (const [text, lang] of cases) {
  test(`detects ${lang} in "${text}"`, () => assert.equal(detect(text, { current: 'en' }).lang, lang));
}

test('English mixed into another language does not switch the call', () => {
  assert.equal(shouldSwitch(detect('yes'), 'es'), false);
  assert.equal(shouldSwitch(detect('ok ok'), 'ko'), false);
});

test('words that two languages share never move a call', () => {
  for (const [cur, text] of [['en', 'no'], ['es', 'no'], ['en', 'me'], ['en', 'a la'], ['tl', 'no'], ['en', 'si'], ['en', 'oo'], ['en', 'at home'], ['tl', 'at'], ['en', 'he is at home']]) {
    const d = detect(text, { current: cur });
    assert.ok(!d || d.lang === cur || !shouldSwitch(d, cur), `${cur}: "${text}" would move to ${d && d.lang}`);
  }
});

test('a name with accents in an English sentence does not move the call to Vietnamese or Spanish', () => {
  for (const text of ['this is José', 'my name is Peña', 'Señora Muñoz speaking']) {
    const d = detect(text, { current: 'en' });
    assert.ok(!d || !shouldSwitch(d, 'en'), `"${text}" would move to ${d && d.lang}`);
  }
});

test('a call switches language when the patient answers in another one', () => {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith('Minh'));
  const call = flow.answer(db, flow.startNext(db, p.id));
  flow.reply(db, call, { text: '먹었어요' });
  assert.equal(call.lang, 'ko');
  assert.equal(p.lang, 'vi', 'one reply moves the call, not yet the patient');
  assert.equal(call.stage, 'confirm');
  assert.equal(call.turn.say[0].lang, 'ko', 'read-back is now in Korean');
  assert.ok(call.transcript.some((t) => t.who === 'system' && /switched from Vietnamese to Korean/.test(t.text)));
  flow.reply(db, call, { text: '네, 맞아요' });
  assert.equal(p.lang, 'ko', 'a second Korean reply: Korean for the next calls too');
});

test('naming a language re-asks the question in it without counting as unclear', () => {
  const db = seed(new Date('2026-11-28T17:00:00Z'));
  const p = db.patients.find((x) => x.name.startsWith('Grace'));
  const call = flow.answer(db, flow.startNext(db, p.id));
  flow.reply(db, call, { text: 'Tagalog please' });
  assert.equal(p.lang, 'tl');
  assert.equal(call.unclear, 0);
  assert.equal(call.turn.say[0].lineId, 'askIdentity', 'the question being asked, now in Tagalog');
  assert.equal(call.turn.say[0].lang, 'tl');
});
