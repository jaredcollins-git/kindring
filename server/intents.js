'use strict';
// Rule-based understanding of short spoken replies. Per-language keyword lists live in lang/*.json.
// First match in PRIORITY wins. Anything that matches nothing, or is heard with low confidence, is unclear.
// There is deliberately no fallback that turns an uncertain reply into "taken".
const langs = require('./lang');

const PRIORITY = ['unwell', 'doubleDose', 'optOut', 'wrongPerson', 'wantPerson', 'someoneElse', 'stopped', 'notEaten', 'later', 'question', 'unsure', 'notTaken', 'taken', 'no', 'yes', 'goAhead'];
const MIN_CONFIDENCE = 0.5;
const DEFAULT_MINUTES = 30;

// Letters of the languages Kindring hears. Latin covers English, Spanish, Vietnamese and Tagalog,
// accents included. Chinese is written without spaces, and Korean joins endings to its words.
const HAN = /\p{Script=Han}/u;
const LATIN = /^[\p{Script=Latin}\p{M}\d ]+$/u;

function normalize(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘'`]/g, '')
    // A recogniser may put spaces between Chinese words: "我 吃 了" is "我吃了".
    .replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}%]+/gu, ' ')
    // "吃了2片" and "ok了": a number or a Latin word inside Chinese stands alone.
    .replace(/(?<=\p{Script=Han})(?=[\p{Script=Latin}\d])|(?<=[\p{Script=Latin}\d])(?=\p{Script=Han})/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// "tomé" and "tome": typed Spanish and Tagalog often leave the accents out. Only the languages whose
// file says foldAccents: in Vietnamese the accents make different words.
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');

function contains(text, keyword) {
  const k = normalize(keyword);
  if (!k) return false;
  const whole = () => (' ' + text + ' ').includes(' ' + k + ' ');
  // Words in Latin letters, accents or not, match whole words only: "no" is not in "noche".
  if (LATIN.test(k)) return whole();
  // One Chinese character or Korean syllable is a whole reply, never part of a longer one: "对"
  // (right) is also the first character of "对不起" (sorry), and "네" (yes) is inside "네 시" (4 o'clock).
  if ([...k].length === 1) return whole();
  return text.includes(k);
}
// Politeness words a language drops anywhere into a sentence ("hindi po pa"): listed by its file
// (ignoreWords) and left out before matching.
function bare(s, L) {
  if (!L.ignoreWords) return s;
  return s.split(' ').filter((w) => !L.ignoreWords.includes(w)).join(' ');
}
// The same, for one language's keyword.
function containsIn(text, keyword, L) {
  const t = bare(text, L);
  const k = bare(normalize(keyword), L) || normalize(keyword);
  return contains(text, keyword) || contains(t, k) || (!!L.foldAccents && contains(fold(t), fold(k)));
}

function langsFor(code) {
  if (!code) return langs.codes().map(langs.get);
  const list = [langs.get(code)];
  if (code !== 'en') list.push(langs.get('en')); // people mix English into every language
  return list;
}

// ---- numbers ------------------------------------------------------------------------------
// Chinese numbers: "二十五" is 25, "两" is 2. Digits by position, up to the hundreds.
const HAN_DIGIT = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function hanValue(run) {
  let total = 0; let digit = null;
  for (const ch of run) {
    if (ch === '十') { total += (digit === null ? 1 : digit) * 10; digit = null; }
    else if (ch === '百') { total += (digit === null ? 1 : digit) * 100; digit = null; }
    else digit = HAN_DIGIT[ch];
  }
  return total + (digit || 0);
}
// Only a number said with something to count: "一下" (a moment) and "一样" (the same) are not numbers.
const HAN_COUNTED = /([零〇一二两兩三四五六七八九十百]+)(?=(?:多)?(?:个|個)?(?:分钟|分鐘|分|小时|小時|钟头|鐘頭|片|粒|颗|顆|次|$| ))/gu;
// Korean has two sets of numbers: "다섯 알" (pills, hours) and "십오 분" (minutes).
const KO_TENS = { 열: 10, 스물: 20, 스무: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 };
const KO_ONES = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
const KO_SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const alt = (o) => Object.keys(o).sort((x, y) => y.length - x.length).join('|');
const KO_NATIVE = new RegExp(`(?<![가-힣])(?:(${alt(KO_TENS)})(${alt(KO_ONES)})?|(${alt(KO_ONES)}))(?= ?(?:시간|개|알|정|캡슐|번))`, 'gu');
const KO_NATIVE_ALONE = new RegExp(`(?<![가-힣])(?:(${alt(KO_TENS)})(${alt(KO_ONES)})?|(하나|다섯|여섯|일곱|여덟|아홉|둘|셋|넷))(?=(?:요|이요|이에요|입니다)?(?: |$))`, 'gu');
// "이분" is also "this person", so a bare 이 counts only before "minutes from now".
const KO_MINUTES = new RegExp(`(?<![가-힣])(?:([이삼사오육칠팔구])?(십)([일이삼사오육칠팔구])?|([일삼사오육칠팔구])|(이)(?= ?분 ?(?:뒤|후|있|만|정도|쯤)))(?= ?분)`, 'gu');
// "이십오 알": the other Korean numbers with a pill word. One number alone is left out: "이 알" is "this pill".
const KO_PILLS = new RegExp(`(?<![가-힣])([이삼사오육칠팔구])?십([일이삼사오육칠팔구])?(?= ?(?:개|알|정|캡슐))`, 'gu');
const koNative = (m, tens, ones, alone) => ` ${(KO_TENS[tens] || 0) + (KO_ONES[ones] || 0) + (KO_ONES[alone] || 0)} `;

function digitsOf(text) {
  return text
    .replace(HAN_COUNTED, (run) => ` ${hanValue(run)} `)
    .replace(KO_MINUTES, (m, t, ten, o, one, two) => ` ${ten ? (KO_SINO[t] || 1) * 10 + (KO_SINO[o] || 0) : KO_SINO[one || two]} `)
    .replace(KO_NATIVE, koNative);
}

const MINUTE_UNIT = '(?:minutes|minute|mins|min|minutitos?|minutos?|phút|분|分钟|分鐘|分)';
// Vietnamese "giờ" is "o'clock" unless something like "nữa" (from now) follows; "tiếng" is always an hour.
const HOUR_UNIT = '(?:hours|hour|hrs|hr|horas|hora|oras|tiếng|giờ (?:nữa|sau)|시간|(?:个|個)?(?:小时|小時|钟头|鐘頭))';
// "2 minutes ago", "hace 10 minutos", "10分钟前": a time past, never a time to call back.
const PAST = /(?:^| )(?:ago|before|earlier|hace|antes|trước|전(?:에)?(?:요)?|kanina|nakaraan|nakalipas)(?: |$)|前/u;
const UNIT_WORD = new RegExp(`^(?:${MINUTE_UNIT}|${HOUR_UNIT})$`, 'u');
// "at 9", "a las 9", "9点", "9시": a time on the clock, not minutes to wait.
const CLOCK_TIME = /(?:^| )(?:at|a las?|alas|lúc) \d{1,2}(?: |$)|\d{1,2} ?(?:oclock|am|pm|a m|p m|点|點|시(?!간)|giờ(?! (?:nữa|sau))|de la)/u;

// "Call me in a minute" is honoured: 1 minute at least, 90 at most.
function clamp(n) { return Math.min(90, Math.max(1, n)); }

function swapWords(t, map, { foldAccents } = {}) {
  // Longest phrases first, so "media hora" wins over "hora".
  for (const word of Object.keys(map).sort((a, b) => b.length - a.length)) {
    const k = normalize(word);
    if (!LATIN.test(k)) { t = t.split(k).join(` ${map[word]} `); continue; }
    t = t.split(` ${k} `).join(` ${map[word]} `);
    if (foldAccents && fold(k) !== k) t = t.split(` ${fold(k)} `).join(` ${map[word]} `);
  }
  return t;
}

// Minutes heard in a reply, clamped to 1..90, and whether a unit was said with them.
// Returns null when no time is mentioned.
function readMinutes(text, list) {
  // "in a minute" is one minute.
  let t = (' ' + normalize(text) + ' ').replace(/ an? (min|mins|minute) /g, ' 1 minute ');
  for (const L of list) t = swapWords(t, L.numbers || {}, L);
  t = digitsOf(t).replace(/\s+/g, ' ');
  let m = t.match(new RegExp('(?<!\\d)(\\d{1,3}) ?' + MINUTE_UNIT + '(?!\\p{Script=Latin})', 'u'));
  if (m) return { minutes: clamp(Number(m[1])), unit: true };
  m = t.match(new RegExp('(?<!\\d)(\\d{1,2}) ?' + HOUR_UNIT + '(?!\\p{Script=Latin})', 'u'));
  if (m) return { minutes: clamp(Number(m[1]) * 60), unit: true };
  if (CLOCK_TIME.test(t)) return null;
  m = t.match(/(?<!\d)(\d{1,3})(?!\d)/);
  if (m && Number(m[1]) >= 5 && Number(m[1]) <= 180) return { minutes: clamp(Number(m[1])), unit: false };
  return null;
}
function extractMinutes(text, list) {
  const r = readMinutes(text, list);
  return r ? r.minutes : null;
}

// ---- A pill count: "5 left", "me quedan cinco", "还剩五片", "다섯 알 남았어요" ---------------------
const PILL_WORDS = /^(tablets?|pills?|capsules?|left|remaining|pastillas?|tabletas?|capsulas?|cápsulas?|quedan?|viên|còn|알\S*|개\S*|정|캡슐\S*|남\S*|片|粒|颗|顆|\S*剩\S*|natitira|natira|piraso)$/u;
function readCount(text, code) {
  let t = ' ' + normalize(text) + ' ';
  for (const L of langsFor(code)) t = swapWords(t, L.counts || {}, L);
  t = digitsOf(t).replace(KO_PILLS, (m, tens, o) => ` ${(KO_SINO[tens] || 1) * 10 + (KO_SINO[o] || 0)} `).replace(KO_NATIVE_ALONE, koNative);
  t = normalize(t);
  const words = t.split(' ').filter(Boolean);
  const nums = [];
  words.forEach((w, i) => { if (/^\d{1,3}$/.test(w)) nums.push({ n: Number(w), i }); });
  // "forty five", "treinta y cinco", "hai mươi lăm": tens and then a unit are one number.
  const joined = [];
  for (let k = 0; k < nums.length; k++) {
    const a = nums[k]; const b = nums[k + 1];
    const next = b && (b.i === a.i + 1 || (b.i === a.i + 2 && ['y', 'at'].includes(words[a.i + 1])));
    if (next && a.n >= 20 && a.n <= 90 && a.n % 10 === 0 && b.n >= 1 && b.n <= 9) { joined.push({ n: a.n + b.n, i: b.i }); k++; } else joined.push(a);
  }
  if (!joined.length) return null;
  // Of several numbers, the one next to "pills" or "left".
  const near = joined.find(({ i }) => PILL_WORDS.test(words[i + 1] || '') || PILL_WORDS.test(words[i - 1] || ''));
  return (near || joined[0]).n;
}

// ---- A reply said in English on a call in another language --------------------------------
// Words that only an English sentence has. "OK", "yes", "busy", "call" are said inside every
// language, so they alone never make a reply English.
const ENGLISH_GRAMMAR = new Set(['i', 'am', 'was', 'is', 'are', 'my', 'your', 'me', 'you', 'she', 'it', 'we', 'they', 'the',
  'in', 'on', 'at', 'after', 'before', 'to', 'for', 'with', 'and', 'not', 'will', 'can', 'do', 'dont', 'did', 'didnt',
  'have', 'havent', 'has', 'had', 'already', 'just', 'went', 'gone', 'took', 'taken', 'what', 'when', 'please', 'im', 'ive', 'its', 'he']);
const ENGLISH_COMMON = ['a', 'all', 'brother', 'sister', 'mother', 'father', 'son', 'daughter', 'wife', 'husband', 'home', 'outside', 'work',
  'breakfast', 'lunch', 'dinner', 'food', 'medicine', 'medication', 'pill', 'pills', 'tablet', 'tablets', 'today', 'this', 'that', 'now', 'free',
  'good', 'time', 'morning', 'evening', 'night', 'tonight', 'ate', 'eat', 'yet', 'still', 'here', 'there', 'him', 'her', 'his', 'am', 'be', 'so', 'but', 'of'];
let englishWords = null;
function knownEnglish() {
  if (englishWords) return englishWords;
  englishWords = new Set([...ENGLISH_GRAMMAR, ...ENGLISH_COMMON]);
  const add = (s) => { for (const w of normalize(s).split(' ')) if (w) englishWords.add(w); };
  const en = langs.get('en');
  for (const list of Object.values(en.keywords || {})) list.forEach(add);
  Object.keys(en.numbers || {}).forEach(add);
  Object.keys(en.counts || {}).forEach(add);
  return englishWords;
}
// Words a language shares with English ("no", "me" and "he" in Spanish, "at" in Tagalog): they say
// nothing about which language a reply is in. Listed by each language file (sharedWithEnglish).
const sharedWords = (code) => new Set((langs.get(code).sharedWithEnglish || []).map(normalize));
// English when it has at least two English words, one of them grammar, and three in four words are
// English (a name, "Grace", may be the fourth). A mixed reply stays in the call's language.
function saidInEnglish(text, code) {
  const known = knownEnglish();
  const shared = sharedWords(code);
  const words = normalize(text).split(' ').filter((w) => w && !/^\d+$/.test(w) && !shared.has(w));
  const english = words.filter((w) => known.has(w));
  if (english.length < 2 || !english.some((w) => ENGLISH_GRAMMAR.has(w))) return false;
  return english.length / words.length >= 0.75;
}

function parse(text, opts = {}) {
  const { lang, confidence } = opts;
  const heard = normalize(text);
  const base = { text: String(text || ''), heard, confidence: typeof confidence === 'number' ? confidence : null };
  if (!heard) return { ...base, intent: 'unclear', reason: 'nothing heard' };
  if (typeof confidence === 'number' && confidence < MIN_CONFIDENCE) {
    return { ...base, intent: 'unclear', reason: 'low confidence' };
  }
  const list = langsFor(lang);
  for (const intent of PRIORITY) {
    for (const L of list) {
      let hit = (L.keywords[intent] || []).find((k) => containsIn(heard, k, L));
      // "Took it 10 minutes ago": a minute or hour word in a time past is not a "later".
      if (hit && intent === 'later' && PAST.test(heard) && UNIT_WORD.test(normalize(hit))) hit = null;
      if (hit) {
        const minutes = extractMinutes(text, list);
        const out = { ...base, intent, matched: hit, matchedLang: L.code };
        if (minutes) out.minutesHeard = true;
        // "I think so", "creo que sí": a guess, not the same as "I don't know" (see the pill check in flow.js).
        if (intent === 'unsure' && (L.hedges || []).includes(hit)) out.hedge = true;
        if (intent === 'later' || intent === 'notEaten') out.minutes = minutes || DEFAULT_MINUTES;
        else if (minutes) out.minutes = minutes;
        // "I took two and I feel dizzy": the nurse hears about both.
        if (intent === 'unwell') {
          const two = list.map((x) => (x.keywords.doubleDose || []).find((k) => containsIn(heard, k, x))).find(Boolean);
          if (two) { out.also = ['doubleDose']; out.alsoMatched = two; }
        }
        return out;
      }
    }
  }
  // No keyword, but a number with a unit ("10 phút", "十分钟"): a time to call back.
  // A bare number is not enough, and a time past ("2 minutes ago") is not one.
  const said = readMinutes(text, list);
  if (said && said.unit && !PAST.test(heard)) return { ...base, intent: 'later', matched: 'time said', minutesHeard: true, minutes: said.minutes };
  return { ...base, intent: 'unclear', reason: 'no rule matched' };
}

// A clear yes, before anything moves toward "taken": heard with confidence (when the recogniser gave
// a score), and made ONLY of known yes and taken phrases and filler words. Anything left over, and the
// question is asked again: "yeah talk", "吃了吧" (probably took it), "먹었나" (did I take it?) and
// "저녁 먹었어요" (I ate dinner) are not a clear yes. Each language file lists its own filler.
const TAKEN_MIN_CONFIDENCE = 0.7;
// Korean endings that state a fact. "-는데" (but), "-나" (did I?) and "-을걸" (probably) are left out.
const KO_ENDING = /^(?:요|어요|습니다|니다|죠|지요|네요)?$/;

function clearYes(r, code, { via = 'voice' } = {}) {
  if (!r || !r.heard) return false;
  if (via === 'voice' && typeof r.confidence === 'number' && r.confidence < TAKEN_MIN_CONFIDENCE) return false;
  const list = langsFor(code);
  const flat = list[0].foldAccents ? fold : (s) => s;
  const phrases = new Set();
  for (const L of list) for (const p of [...(L.filler || []), ...(L.ignoreWords || []), ...L.keywords.yes, ...L.keywords.taken]) phrases.add(flat(normalize(p)));
  const longest = [...phrases].filter(Boolean).sort((a, b) => b.length - a.length);
  // Chinese has no spaces: known phrases are taken out wherever they stand. Other languages: whole words.
  let rest = ` ${flat(r.heard)} `;
  for (const p of longest) rest = HAN.test(p) ? rest.split(p).join(' ') : rest.split(` ${p} `).join('  ');
  return rest.split(' ').filter(Boolean).every((w) => {
    if (phrases.has(w)) return true;
    return /^[가-힣]+$/.test(w) && longest.some((k) => [...k].length > 1 && w.startsWith(k) && KO_ENDING.test(w.slice(k.length)));
  });
}

// "I will take it tonight": a part of the day named in a reply, in any of the languages. Only parts
// still ahead today: a call cannot be moved to the past.
const PARTS_OF_DAY = {
  night: ['night', 'tonight', 'bedtime', 'noche', 'đêm', 'tối', 'tối nay', '밤에', '오늘 밤', '晚上', '今晚', '睡前', 'gabi', 'mamayang gabi'],
  evening: ['evening', 'this evening', 'atardecer', 'chiều tối', '저녁에', '오늘 저녁', '傍晚', 'dapithapon'],
};
const PART_TIMES = { evening: '18:30', night: '21:00' };
function partOfDay(text) {
  const heard = normalize(text);
  if (!heard) return null;
  // "chiều tối" (early evening) holds the word for night, so the evening is read first.
  for (const part of ['evening', 'night']) if (PARTS_OF_DAY[part].some((k) => contains(heard, k))) return part;
  return null;
}

const LABELS = {
  unwell: 'Feels unwell', doubleDose: 'Double dose', optOut: 'Stop calls', wantPerson: 'Wants a person', someoneElse: 'Someone else answered',
  stopped: 'Stopped the medicine', notEaten: 'Not eaten yet', later: 'Call later', notTaken: 'Not taken',
  taken: 'Taken', no: 'No', yes: 'Yes', goAhead: 'Yes, go ahead', unclear: 'Unclear',
  wrongPerson: 'Wrong person', question: 'Health question', unsure: 'Not sure',
  tookOtherTime: 'Took it at another time',
};

// "I took two": the number two in the words that matched, in the reply's language or English.
// "Twice" or "again" ("dos veces", "两次") counts times, never pills.
function saysTwo(r, code) {
  if (!r || !r.matched) return false;
  const m = normalize(r.matched);
  const list = langsFor(code);
  const said = normalize(r.heard || r.matched);
  // "两" and "두" are joined to the word they count, so they are looked for anywhere.
  const has = (key, t) => list.some((L) => (L[key] || []).some((w) => containsIn(t, w, L) || (!LATIN.test(normalize(w)) && t.includes(normalize(w)))));
  // "Twice" anywhere in the reply, not only in the words that matched: "me la tomé dos veces".
  return !has('times', said) && has('two', m);
}

module.exports = { saidInEnglish, readCount, partOfDay, PART_TIMES, PARTS_OF_DAY, clearYes, TAKEN_MIN_CONFIDENCE, saysTwo, parse, normalize, contains, containsIn, fold, extractMinutes, PRIORITY, LABELS, MIN_CONFIDENCE, DEFAULT_MINUTES };
