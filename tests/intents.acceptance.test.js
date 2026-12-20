'use strict';
// The phrases that must always be read right, one set for every language the calls speak.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../server/intents');
const lang = require('../server/lang');

const CASES = [
  ['ya me la tomé', 'es', 'taken'], ['no me la he tomado', 'es', 'notTaken'], ['me la tomé, pero estoy mareada', 'es', 'unwell'], ['en media hora', 'es', 'later', 30],
  ['吃了', 'zh', 'taken'], ['还没吃', 'zh', 'notTaken'], ['吃了，但是头晕', 'zh', 'unwell'], ['半小时后', 'zh', 'later', 30],
  ['uống rồi', 'vi', 'taken'], ['chưa uống', 'vi', 'notTaken'], ['uống rồi nhưng bị chóng mặt', 'vi', 'unwell'], ['nửa tiếng nữa', 'vi', 'later', 30],
  ['먹었어요', 'ko', 'taken'], ['안 먹었어요', 'ko', 'notTaken'], ['먹었는데 어지러워요', 'ko', 'unwell'], ['30분 후에', 'ko', 'later', 30],
  ['nainom ko na', 'tl', 'taken'], ['hindi pa', 'tl', 'notTaken'], ['nainom ko na pero nahihilo ako', 'tl', 'unwell'], ['kalahating oras', 'tl', 'later', 30],
  ['I took it', 'en', 'taken'], ['not yet', 'en', 'notTaken'], ['I took it but I feel dizzy', 'en', 'unwell'], ['half an hour', 'en', 'later', 30],
  ['I feel fine, I have stopped', 'en', 'stopped'],
];
for (const [text, code, intent, minutes] of CASES) {
  test(`acceptance: "${text}" (${code}) is ${intent}${minutes ? ' ' + minutes : ''}`, () => {
    const r = parse(text, { lang: code });
    assert.equal(r.intent, intent);
    if (minutes) assert.equal(r.minutes, minutes);
  });
}

test('low confidence is unclear even when a keyword matches', () => {
  assert.equal(parse('ya me la tomé', { lang: 'es', confidence: 0.4 }).intent, 'unclear');
  assert.equal(parse('ya me la tomé', { lang: 'es', confidence: 0.9 }).intent, 'taken');
});

test('silence and noise are unclear, never taken', () => {
  for (const code of lang.codes()) for (const t of ['', '   ', 'hmm', 'aaa', 'uh uh uh?', 'radio song playing']) {
    assert.ok(!['taken', 'yes'].includes(parse(t, { lang: code }).intent), `${code}: "${t}"`);
  }
  assert.equal(parse('', { lang: 'es' }).intent, 'unclear');
});

test('later minutes default to 30 and are clamped to 1..90', () => {
  assert.equal(parse('más tarde', { lang: 'es' }).minutes, 30);
  assert.equal(parse('call me in 5 minutes', { lang: 'en' }).minutes, 5);
  assert.equal(parse('call me in 3 hours', { lang: 'en' }).minutes, 90);
});

// Live test: "can you schedule this call to 5 minutes?" was rescheduled to 10 minutes.
// A call-back as soon as a minute away is what the patient asked for.
test('a short call-back is kept as asked, down to one minute', () => {
  const cases = [
    ['can you schedule this call to 5 minutes?', 'en', 5], ['call me in 1 minute', 'en', 1], ['call me in a minute', 'en', 1],
    ['call me after one minute', 'en', 1], ['call me in two minutes', 'en', 2], ['call me in five minutes', 'en', 5],
    ['llámeme en un minuto', 'es', 1], ['llámeme en 2 minutos', 'es', 2], ['llámeme en cinco minutos', 'es', 5],
    ['一分钟后再打', 'zh', 1], ['một phút nữa gọi lại', 'vi', 1], ['일 분 후에 전화 주세요', 'ko', 1], ['tawag ulit pagkatapos ng isang minuto', 'tl', 1],
  ];
  for (const [text, code, minutes] of cases) {
    const r = parse(text, { lang: code });
    assert.equal(r.intent, 'later', text);
    assert.equal(r.minutes, minutes, text);
  }
  // A number of pills is not a time.
  assert.equal(parse('me tomé una pastilla', { lang: 'es' }).intent, 'taken');
  assert.equal(parse('I took one tablet', { lang: 'en' }).intent, 'taken');
});

test('stop calls comes right after unwell', () => {
  assert.equal(parse('ya no me llamen', { lang: 'es' }).intent, 'optOut');
  assert.equal(parse('전화하지 마세요', { lang: 'ko' }).intent, 'optOut');
  assert.equal(parse('stop calls, I feel dizzy', { lang: 'en' }).intent, 'unwell');
});
