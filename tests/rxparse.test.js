'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRx } = require('../server/rxparse');

test('dictation from the brief fills the form', () => {
  assert.deepEqual(parseRx('Acetaminophen 500, after breakfast and dinner, 5 days'),
    { medicine: 'Acetaminophen', dose: '500 mg', slots: ['breakfast', 'dinner'], days: 5, relation: 'after' });
});
test('frequency words and weeks', () => {
  const r = parseRx('Amoxicillin-Clavulanate 500mg thrice daily for two weeks');
  assert.equal(r.medicine, 'Amoxicillin-Clavulanate');
  assert.deepEqual(r.slots, ['breakfast', 'lunch', 'dinner']);
  assert.equal(r.days, 14);
});
test('night only, no dose number', () => {
  const r = parseRx('Atorvastatin at night for 60 days');
  assert.equal(r.medicine, 'Atorvastatin');
  assert.equal(r.dose, null);
  assert.deepEqual(r.slots, ['night']);
  assert.equal(r.days, 60);
});
