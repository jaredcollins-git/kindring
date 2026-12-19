'use strict';
// Which language is this reply in? Three signals, strongest first:
//   1. the patient names a language ("Spanish please", "en español", "说中文"),
//   2. the letters it is written in (Korean, Chinese, or the letters only Vietnamese has),
//   3. words that match one language's reply keywords ("ya me la tomé" is Spanish).
// Spanish, Tagalog and English share an alphabet and some words ("no", "me", "at"), so a shared
// word never moves a call. English mixed into another language is normal and never switches a call
// by itself. A reply said wholly in English does: see saidInEnglish in intents.js.
const langs = require('./lang');
const { normalize, containsIn, saidInEnglish } = require('./intents');

const SCRIPTS = [
  ['ko', /\p{Script=Hangul}/gu],
  ['zh', /\p{Script=Han}/gu],
  // Letters and tone marks that Spanish and Tagalog never use.
  ['vi', /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽềếểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gu],
];

// How many of a language's keywords a reply holds. A word two languages share counts for neither.
let owners = null;
function wordOwners() {
  if (owners) return owners;
  owners = new Map();
  for (const code of langs.codes()) {
    const L = langs.get(code);
    for (const k of Object.values(L.keywords || {}).flat()) {
      const nk = normalize(k);
      if (!owners.has(nk)) owners.set(nk, new Set());
      owners.get(nk).add(code);
    }
  }
  return owners;
}
function keywordScore(text, L) {
  const own = wordOwners();
  const shared = new Set((L.sharedWithEnglish || []).map(normalize));
  let score = 0;
  for (const k of Object.values(L.keywords || {}).flat()) {
    const nk = normalize(k);
    if (shared.has(nk) || own.get(nk).size > 1) continue;
    // Very short words ("oo", "si") are too easy to mishear to move a call.
    if (nk.replace(/\s/g, '').length < 4) continue;
    if (containsIn(text, k, L)) score += nk.includes(' ') ? 2 : 1;
  }
  return score;
}

function detect(input, { current } = {}) {
  const raw = String(input || '').normalize('NFC');
  const text = normalize(raw);
  if (!text) return null;
  const all = langs.codes().map(langs.get);

  for (const L of all) {
    if ((L.aliases || []).some((a) => containsIn(text, a, L))) return { lang: L.code, by: 'name', confidence: 0.95 };
  }

  if (current && current !== 'en' && saidInEnglish(raw, current)) return { lang: 'en', by: 'english', confidence: 0.8 };

  let best = null;
  for (const [code, re] of SCRIPTS) {
    const n = (raw.toLowerCase().match(re) || []).length;
    if (n && (!best || n > best.n)) best = { code, n };
  }
  if (best && langs.codes().includes(best.code)) return { lang: best.code, by: 'script', confidence: 0.9 };

  const enScore = keywordScore(text, langs.get('en'));
  const scores = all.filter((L) => L.code !== 'en').map((L) => ({ lang: L.code, s: keywordScore(text, L) })).sort((a, b) => b.s - a.s);
  const [top, second] = scores;
  if (top && top.s > 0 && top.s > (second ? second.s : 0)) {
    if (current && keywordScore(text, langs.get(current)) >= top.s) return { lang: current, by: 'words', confidence: 0.6 };
    if (enScore >= top.s) return { lang: 'en', by: 'words', confidence: 0.6 };
    return { lang: top.lang, by: 'words', confidence: Math.min(0.9, 0.55 + 0.1 * (top.s - (second ? second.s : 0))) };
  }
  if (enScore > 0) return { lang: 'en', by: 'words', confidence: 0.6 };
  return null;
}

// Should a call in `current` move to the detected language?
function shouldSwitch(d, current) {
  if (!d || d.lang === current) return false;
  if (d.by === 'name' || d.by === 'english') return true;
  if (d.lang === 'en') return false; // English words inside another language are normal
  return d.confidence >= 0.6;
}

module.exports = { detect, shouldSwitch };
