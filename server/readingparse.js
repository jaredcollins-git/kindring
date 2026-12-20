'use strict';
// Reads a spoken or typed reading: "BP 130 by 85", "pressure 140 over 90 pulse 72",
// "sugar 145 after lunch", "presión 130 sobre 85", "血压 130 85", "혈압 130에 85". Rules only.
const BP = /(\bbp\b|\bb p\b|blood pressure|pressure|presi[oó]n|血压|血壓|huyết áp|혈압|presyon)/;
const SUGAR = /(sugar|glucose|az[uú]car|glucosa|血糖|đường huyết|đường|혈당|asukal)/;
const PULSE = /(pulse|heart rate|heartbeat|pulso|ritmo card[ií]aco|心率|脉搏|脈搏|nhịp tim|mạch|맥박|심박수?|tibok ng puso)/;
const STEPS = /(steps|pasos|步|bước|걸음|hakbang)/;
const OXY = /(oxygen|spo2|sp o2|saturation|ox[ií]geno|血氧|oxy|산소|oksiheno)/;
const FASTING = /(fasting|empty stomach|before (food|eating|breakfast|meals?)|en ayunas|空腹|lúc đói|trước khi ăn|공복|식전|walang kain|bago kumain)/;
const AFTER_MEAL = /(after (food|eating|a meal|meals?|lunch|dinner|breakfast)|post meal|despu[eé]s de (comer|desayunar|almorzar|cenar|la comida)|餐后|餐後|饭后|飯後|sau (khi ăn|bữa)|식후|pagkatapos kumain)/;

function parseReading(input) {
  const t = String(input || '').normalize('NFKC').toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const pair = t.match(/(\d{2,3})\s*(?:\/|by|over|sobre|con|trên|에|比|sa)?\s*(?<!\d)(\d{2,3})/);
  const first = (re) => { const m = re.exec(t); return m ? t.slice(m.index + m[0].length) : null; };
  const after = (re, digits, gap = 16) => { const rest = first(re); const m = rest && rest.match(new RegExp(`^\\D{0,${gap}}(\\d{${digits}})`)); return m ? Number(m[1]) : null; };
  // Two numbers are a blood pressure only with a word or mark between them, or the words "blood pressure".
  const joined = pair && /\/|by|over|sobre|con|trên|에|比/.test(pair[0]);
  if (pair && (BP.test(t) || (joined && !SUGAR.test(t)))) {
    const out = { type: 'bp', value: { sys: Number(pair[1]), dia: Number(pair[2]) } };
    const pulse = after(PULSE, '2,3', 12);
    if (pulse !== null) out.value.pulse = pulse;
    return out;
  }
  if (SUGAR.test(t)) {
    const any = t.match(/(\d{2,3})/);
    const n = after(SUGAR, '2,5') ?? (any ? Number(any[1]) : null);
    if (n === null) return null;
    const context = FASTING.test(t) ? 'fasting' : AFTER_MEAL.test(t) ? 'after meal' : null;
    return { type: 'glucose', value: context ? { mgdl: n, context } : { mgdl: n } };
  }
  if (OXY.test(t)) { const n = after(OXY, '2,5'); return n === null ? null : { type: 'spo2', value: { pct: n } }; }
  if (PULSE.test(t)) { const n = after(PULSE, '2,5'); return n === null ? null : { type: 'heartRate', value: { bpm: n } }; }
  if (STEPS.test(t)) { const m = t.match(/(\d{3,6})/); return m ? { type: 'steps', value: { count: Number(m[1]) } } : null; }
  return null;
}

module.exports = { parseReading };
