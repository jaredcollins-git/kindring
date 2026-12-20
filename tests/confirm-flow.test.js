'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const M = require('../server/model');

const fresh = () => seed(new Date('2026-11-28T17:00:00Z'));
const pid = (db, name) => db.patients.find((p) => p.name.startsWith(name)).id;
const { toDose } = require('./helpers');
// Answered, and past the identity and consent questions: the dose question is next.
const ringAndAnswer = (db, name) => toDose(flow, db, flow.answer(db, flow.startNext(db, pid(db, name))));

test('Spanish taken then yes logs one dose with voice via and confirmWords', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  assert.equal(call.status, 'active');
  assert.equal(call.stage, 'confirm');
  assert.ok(call.pendingTaken && call.pendingTaken.at);
  assert.equal(call.pendingTaken.words, 'Ya me la tomé');
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);

  flow.reply(db, call, { text: 'Sí' });
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'taken');
  const logs = db.doseLogs.filter((l) => l.callId === call.id);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].via, 'voice');
  assert.equal(logs[0].confirmWords, 'Sí');
  assert.equal(logs[0].words, 'Ya me la tomé');
});

test('taken then "no es correcto" returns to ask stage, clears pendingTaken, and logs nothing', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  const rx = M.rxOf(db, M.slot(db, call.slotId).prescriptionId);
  rx.tablet = null; rx.medicine = 'Acetaminophen'; // no tablet details anywhere: the plain read-back
  flow.reply(db, call, { text: 'Ya me la tomé' });
  assert.equal(call.stage, 'confirm');
  assert.ok(call.pendingTaken);

  flow.reply(db, call, { text: 'no es correcto' });
  assert.equal(call.status, 'active');
  assert.equal(call.stage, 'ask');
  assert.equal(call.pendingTaken, null);
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
});

test('taken then hmm stays in confirm stage with pendingTaken set and zero logs', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  assert.equal(call.stage, 'confirm');

  flow.reply(db, call, { text: 'hmm' });
  assert.equal(call.status, 'active');
  assert.equal(call.stage, 'confirm');
  assert.ok(call.pendingTaken);
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
});

test('taken then two silences moves to keypad, rejects reply, then key 1 answers the read-back and logs', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  flow.reply(db, call, { silence: true });
  flow.reply(db, call, { silence: true });
  assert.equal(call.status, 'active');
  assert.equal(call.stage, 'keypad');
  assert.equal(call.keypadMode, true);
  assert.ok(call.pendingTaken);
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);

  assert.throws(() => flow.reply(db, call, { text: 'Sí' }), (err) => {
    assert.ok(err instanceof flow.FlowError);
    assert.match(err.message, /Waiting for a key press/);
    return true;
  });

  // The keypad was offered at the read-back, so key 1 is the yes to it.
  flow.key(db, call, '1');
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'taken');
  const logs = db.doseLogs.filter((l) => l.callId === call.id);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].via, 'key');
  assert.equal(logs[0].confirmWords, 'Pressed 1');
});

test('keypad timeout ends call as missed with zero logs', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  flow.reply(db, call, { silence: true });
  flow.reply(db, call, { silence: true });
  assert.equal(call.stage, 'keypad');

  flow.key(db, call, null);
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'missed');
  assert.ok(call.pendingTaken);
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
});

test('key 9 during confirm ends call as optOut, stops calls, and logs nothing', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  assert.equal(call.stage, 'confirm');

  flow.key(db, call, '9');
  assert.equal(call.status, 'active', 'one 9 only asks to press 9 again');
  assert.equal(call.turn.say[0].lineId, 'keyStopAsk');
  flow.key(db, call, '9');
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'optOut');
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
  const rosa = db.patients.find((p) => p.id === call.patientId);
  assert.equal(rosa.callsStopped, true);
});

test('Minh unwell plus taken ends as urgent with zero logs and an urgent flag', () => {
  const db = fresh();
  const flagsBefore = db.flags.length;
  const call = ringAndAnswer(db, 'Minh');
  flow.reply(db, call, { text: 'uống rồi nhưng bị chóng mặt' });
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'urgent');
  assert.equal(call.pendingTaken || null, null);
  assert.equal(db.doseLogs.filter((l) => l.callId === call.id).length, 0);
  assert.equal(db.flags.length, flagsBefore + 1);
  const flag = db.flags.find((f) => f.slotId === call.slotId && f.type === 'urgent');
  assert.ok(flag);
  assert.equal(flag.words, 'uống rồi nhưng bị chóng mặt');
});

test('flow.reply on an ended call throws FlowError', () => {
  const db = fresh();
  const call = ringAndAnswer(db, 'Rosa');
  flow.reply(db, call, { text: 'Ya me la tomé' });
  flow.reply(db, call, { text: 'Sí' });
  assert.equal(call.status, 'ended');
  assert.throws(() => flow.reply(db, call, { text: 'Sí' }), (err) => {
    assert.ok(err instanceof flow.FlowError);
    assert.match(err.message, /Call is not active/);
    return true;
  });
});
