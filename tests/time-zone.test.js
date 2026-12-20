'use strict';
// The clock is Southern California time, through both clock changes of the year.
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../server/time');

test('winter is UTC-8 and summer is UTC-7', () => {
  assert.equal(T.at('2026-12-15', '09:00'), '2026-12-15T17:00:00.000Z');
  assert.equal(T.at('2026-07-15', '09:00'), '2026-07-15T16:00:00.000Z');
  assert.equal(T.timeOf('2026-12-15T07:59:00.000Z'), '23:59');
  assert.equal(T.dateOf('2026-12-15T07:59:00.000Z'), '2026-12-14');
  assert.equal(T.timeOf('2026-12-15T08:00:00.000Z'), '00:00');
});

test('every hour of both change days goes to UTC and back, except the skipped hour', () => {
  for (const day of ['2026-03-07', '2026-03-08', '2026-03-09', '2026-10-31', '2026-11-01', '2026-11-02']) {
    for (let h = 0; h < 24; h++) {
      const hhmm = `${String(h).padStart(2, '0')}:30`;
      const iso = T.at(day, hhmm);
      assert.equal(T.dateOf(iso), day, `${day} ${hhmm}`);
      assert.equal(T.timeOf(iso), day === '2026-03-08' && h === 2 ? '03:30' : hhmm, `${day} ${hhmm}`);
    }
  }
});

test('a time that happens twice in November is the first of the two', () => {
  assert.equal(T.at('2026-11-01', '01:30'), '2026-11-01T08:30:00.000Z');
});

test('a 9 am dose stays at 9 am across a clock change', () => {
  const sat = T.at('2026-03-07', '09:00');
  const sun = T.at(T.addDays('2026-03-07', 1), '09:00');
  assert.equal(T.twelve(sat), '9:00 am');
  assert.equal(T.twelve(sun), '9:00 am');
  assert.equal((Date.parse(sun) - Date.parse(sat)) / 3600000, 23);
});
