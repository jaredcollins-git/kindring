'use strict';
// Hard rule 4: nothing is logged as taken without a clear yes, and a doubtful reply is never a yes.
// Each language has words that look like a yes or a "took it" and are not one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, clearYes } = require('../server/intents');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const langs = require('../server/lang');

const CLEAR = {
  en: ['yes', 'yes I took it', 'I took my pills', 'already took them after breakfast', 'yes that is right'],
  es: ['sí', 'si', 'sí, ya me la tomé', 'ya la tomé', 'me la tomé después del desayuno', 'claro que sí', 'así es', 'sí señora'],
  zh: ['对', '是的', '吃了', '我已经吃了', '早餐后吃了药', '我刚才吃过了', '對，吃了', '没错'],
  vi: ['đúng rồi', 'vâng', 'tôi uống rồi', 'dạ uống rồi ạ', 'tôi đã uống thuốc sau bữa sáng', 'có'],
  ko: ['네', '네, 먹었어요', '약 먹었습니다', '아까 먹었어요', '맞아요', '아침 약 먹었어요', '네 맞습니다'],
  tl: ['opo', 'oo', 'nainom ko na po', 'opo, nainom ko na', 'tama po', 'nakainom na po ako kanina'],
};
// [reply, why it is not a clear yes]
const NOT_CLEAR = {
  en: [['yeah talk', 'not an answer'], ['did I take it', 'a question'], ['I had lunch', 'food, not medicine'], ['I took my lunch', 'food'],
    ['I almost took it', 'not taken'], ['yes but not today', 'a but']],
  es: [['¿bueno?', 'hello'], ['casi la tomé', 'almost'], ['nunca la tomé', 'never'], ['tomé café', 'coffee'], ['tomé desayuno', 'breakfast'],
    ['¿quiere que la tome?', 'a question'], ['creo que sí', 'not sure'], ['me la tomé ayer', 'yesterday'], ['mi esposo se la tomó', 'someone else took it']],
  zh: [['对不起', 'sorry'], ['吃了吗', 'a question'], ['吃了吧', 'probably'], ['吃了饭', 'ate a meal'], ['我吃过饭了', 'ate a meal'],
    ['是不是', 'a question'], ['昨天吃了', 'yesterday'], ['好像是', 'not sure'], ['对不对', 'a question'], ['她吃了', 'someone else']],
  vi: [['dạ', 'may be pardon'], ['uống chưa', 'a question'], ['đã uống cà phê', 'coffee'], ['có uống không', 'a question'],
    ['phải không', 'a question'], ['chắc uống rồi', 'probably'], ['hôm qua uống rồi', 'yesterday'], ['ăn sáng rồi', 'ate']],
  ko: [['저녁 먹었어요', 'ate dinner'], ['밥 먹었어요', 'ate'], ['먹었나', 'did I'], ['먹었나요', 'a question'], ['먹었는데', 'a but'],
    ['먹었을걸요', 'probably'], ['어제 먹었어요', 'yesterday'], ['괜찮아요', 'no thanks'], ['커피 먹었어요', 'coffee'], ['까먹었어요', 'forgot']],
  tl: [['sige', 'go ahead'], ['nainom ko na ba', 'a question'], ['uminom na ako ng kape', 'coffee'], ['nainom na niya', 'someone else'],
    ['nainom ko na yata', 'probably'], ['kahapon nainom ko na', 'yesterday'], ['kumain na ako', 'ate']],
};

const toward = (r) => r.intent === 'taken' || r.intent === 'yes';
for (const [lang, list] of Object.entries(CLEAR)) {
  for (const text of list) {
    test(`${lang}: "${text}" is a clear yes`, () => {
      const r = parse(text, { lang });
      assert.ok(toward(r), `read as ${r.intent} (${r.matched})`);
      assert.equal(clearYes(r, lang), true);
    });
  }
}
for (const [lang, list] of Object.entries(NOT_CLEAR)) {
  for (const [text, why] of list) {
    test(`${lang}: "${text}" is not a clear yes (${why})`, () => {
      const r = parse(text, { lang });
      assert.ok(!(toward(r) && clearYes(r, lang)), `read as ${r.intent} (${r.matched})`);
    });
  }
}

// "No me tomé la pastilla" was once read as taken because it holds "tomé". The nurse reads these labels.
const DID_NOT = {
  en:['I did not take the pill', 'I didn\'t take my pills', 'I never took it', 'I have not yet taken my medicine', 'I don\'t think I took it', 'nobody gave me the pill', 'I did not take any pills today', 'I couldn\'t take it', 'I refuse to take it', 'I won\'t take it', 'no I did not take them', 'I took nothing'],
  es:['no me tomé la pastilla', 'no tomé la pastilla', 'no tomé nada', 'no me tomé nada', 'no me he tomado la medicina', 'no la pude tomar', 'no pude tomármela', 'no quiero tomarla', 'yo no tomé ninguna', 'todavía no tomo la pastilla', 'no las tomé', 'no me las tomé', 'ni la tomé', 'no tomé mi medicamento hoy', 'no se la tomó', 'nunca me la tomé', 'aún no la tomo', 'no alcancé a tomarla'],
  zh:['我没吃药', '我没有吃药', '药我没吃', '我还没有吃', '我不想吃', '今天没吃', '没有，没吃', '我没吃过', '我未吃', '不吃', '没吃呢', '我沒有吃過藥', '还没有吃药呢', '不能吃'],
  vi:['tôi không uống thuốc', 'tôi chưa uống thuốc', 'tôi đâu có uống', 'tôi không có uống thuốc', 'chưa có uống', 'tôi không uống được', 'tôi không muốn uống', 'hôm nay tôi không uống', 'chưa uống viên nào', 'tôi vẫn chưa uống', 'tôi uống không được'],
  ko:['약을 안 먹었어요', '약 못 먹었어요', '아직 못 먹었어요', '먹지 않았어요', '먹지 못했어요', '안 먹었습니다', '약을 먹지 않았습니다', '먹기 싫어요', '아무것도 안 먹었어요', '약은 아직 안 먹었는데요', '안먹었어요', '못먹었어요', '먹은 적 없어요'],
  tl:['hindi ko nainom ang gamot', 'hindi ko po nainom', 'hindi ako uminom', 'hindi pa ako uminom ng gamot', 'di ko nainom', 'ayaw kong uminom', 'hindi ako nakainom', 'wala akong nainom', 'hindi ko pa po naiinom', 'hindi nainom', 'di pa nainom']};
for (const [lang, list] of Object.entries(DID_NOT)) {
  test(`${lang}: ${list.length} ways to say "I did not take it" are never read as taken or yes`, () => {
    for (const text of list) {
      const r = parse(text, { lang });
      assert.ok(!toward(r), `"${text}" read as ${r.intent} (${r.matched})`);
    }
  });
}

test('no doubtful reply logs a dose at the read-back, in any language', () => {
  for (const [lang, list] of Object.entries(NOT_CLEAR)) {
    for (const [text] of list) {
      const db = seed(new Date('2026-12-15T16:55:00Z'));
      const p = db.patients[2];
      p.lang = lang;
      const call = flow.answer(db, flow.startNext(db, p.id));
      const yes = langs.get(lang).keywords.yes[0];
      flow.reply(db, call, { text: yes });
      flow.reply(db, call, { text: yes });
      flow.reply(db, call, { text: langs.get(lang).samples[0] });
      assert.equal(call.stage, 'confirm', `${lang}: at the read-back`);
      const before = db.doseLogs.length;
      flow.reply(db, call, { text });
      assert.equal(db.doseLogs.length, before, `${lang}: "${text}" logged a dose`);
    }
  }
});

test('a yes heard with low confidence is not a clear yes in any language', () => {
  for (const code of langs.codes()) {
    const r = parse(langs.get(code).keywords.yes[0], { lang: code, confidence: 0.6 });
    assert.equal(clearYes(r, code), false, code);
  }
});
