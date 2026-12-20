'use strict';
// The dose call dialogue (D1 to D5, E): one test per branch, values from the prescription.
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const M = require('../server/model');
const { toDose } = require('./helpers');

const fresh = () => seed(new Date('2026-11-28T17:00:00Z'));
const pid = (db, name) => db.patients.find((p) => p.name.startsWith(name)).id;
const ring = (db, name) => flow.answer(db, flow.startNext(db, pid(db, name)));
const ids = (call) => call.turn.say.map((l) => l.lineId);
const logsOf = (db, call) => db.doseLogs.filter((l) => l.callId === call.id);
const flagsOf = (db, call) => db.flags.filter((f) => f.slotId === call.slotId);
const rxOf = (db, call) => M.rxOf(db, M.slot(db, call.slotId).prescriptionId);

test('D1: greeting and identity check, and the medicine is not named before it', () => {
  const db = fresh();
  const call = ring(db, 'Rosa');
  assert.deepEqual(ids(call), ['hello', 'testCall', 'askIdentity']);
  assert.equal(call.stage, 'identity');
  assert.match(call.turn.say[0].en, /^Hello\. This is Kindring, an automated assistant from City Hospital after-care\.$/);
  assert.equal(call.turn.say[1].en, 'This is a test call.');
  assert.match(call.turn.say[2].text, /¿Hablo con Rosa\?/, 'asked in Spanish');
  for (const l of call.turn.say) { assert.doesNotMatch(l.text, /Amoxicillin-Clavulanate/); assert.doesNotMatch(l.en, /Amoxicillin-Clavulanate/); }
});

test('D1: the question uses the form each language puts round a name', () => {
  const db = fresh();
  const call = ring(db, 'Minh');
  assert.match(call.turn.say[2].text, /với Minh không ạ/);
});

test('D1: wrong person ends the call and logs wrong person, nothing taken', () => {
  for (const said of ['no', 'wrong number', 'número equivocado']) {
    const db = fresh();
    const call = ring(db, 'Rosa');
    flow.reply(db, call, { text: said });
    assert.equal(call.status, 'ended', said);
    assert.equal(call.outcome, 'wrongPerson', said);
    assert.deepEqual(ids(call), ['wrongPerson']);
    assert.equal(logsOf(db, call).length, 0);
    assert.ok(flagsOf(db, call).some((f) => f.reason === 'Wrong person answered'));
  }
});

test('D2: consent yes goes to the dose question, with the medicine', () => {
  const db = fresh();
  const call = ring(db, 'Rosa');
  flow.reply(db, call, { text: 'Sí' });
  assert.equal(call.stage, 'consent');
  assert.deepEqual(ids(call), ['askConsent']);
  flow.reply(db, call, { text: 'Sí, adelante' });
  assert.equal(call.stage, 'ask');
  assert.deepEqual(ids(call).slice(-2), ['aboutDose', 'askTaken']);
  assert.equal(call.turn.say.at(-2).en, 'I am calling about your after-breakfast Amoxicillin-Clavulanate pill.', 'one pill: singular');
  assert.equal(call.turn.say.at(-1).en, 'Have you taken it?');
});

test('D2: busy asks for a callback time and logs a reschedule', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  flow.reply(db, call, { text: 'yes' });
  flow.reply(db, call, { text: 'I am busy' });
  assert.equal(call.stage, 'callbackWhen');
  assert.deepEqual(ids(call), ['askCallbackWhen']);
  flow.reply(db, call, { text: 'in 40 minutes' });
  assert.equal(call.outcome, 'postponed');
  const s = M.slot(db, call.slotId);
  assert.equal(s.status, 'postponed');
  assert.equal(s.postpones, 0, 'a callback asked at consent is not a dose postponement');
  assert.ok(call.transcript.some((t) => t.who === 'system' && /Rescheduled to/.test(t.text)));
});

test('D2: a busy reply with a time is rescheduled at once', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  flow.reply(db, call, { text: 'yes' });
  flow.reply(db, call, { text: 'call me back in 20 minutes' });
  assert.equal(call.outcome, 'postponed');
});

test('D3 and D4: taken, then the pill check by colour, shape and bottle label', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Rosa'));
  flow.reply(db, call, { text: 'Ya me la tomé' });
  assert.equal(call.stage, 'confirm');
  assert.deepEqual(ids(call), ['justToBeSure', 'tabletCheck']);
  assert.match(call.turn.say[1].text, /blanca/);
  assert.match(call.turn.say[1].text, /Amoxicillin-Clavulanate 500/);
  assert.equal(call.turn.say[1].en, 'Is it the white oval pill from the bottle marked Amoxicillin-Clavulanate 500?');
  assert.equal(logsOf(db, call).length, 0, 'nothing logged before the yes');
  flow.reply(db, call, { text: 'Sí' });
  assert.equal(call.outcome, 'taken');
  const [log] = logsOf(db, call);
  assert.equal(log.selfReported, true);
  assert.ok(call.transcript.some((t) => t.text === 'Logged: Taken (self reported)'));
});

test('D5: close with the next dose time', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  M.rxOf(db, M.slot(db, call.slotId).prescriptionId).medicine = 'Acetaminophen';
  flow.reply(db, call, { text: 'I took it' });
  assert.deepEqual(ids(call), ['readback'], 'no tablet details: the read-back');
  assert.match(call.turn.say[0].en, /your after-breakfast pill at/, 'one pill: singular');
  flow.reply(db, call, { text: 'yes' });
  assert.deepEqual(ids(call), ['confirmed', 'nextDose', 'goodbye']);
  assert.equal(call.turn.say[0].en, 'Thank you, Grace. I have noted you took your Acetaminophen.');
  assert.match(call.turn.say[1].en, /^Your next dose is (this (morning|afternoon|evening)|tonight|tomorrow (morning|afternoon|evening|night)) at \d{1,2}(:\d\d)? (am|pm)\. I will call you then\.$/);
  assert.equal(call.turn.say[2].en, 'Take care. Goodbye.');
});

test('D4: a different tablet is flagged wrong medicine, never logged', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Rosa'));
  flow.reply(db, call, { text: 'I took it' });
  flow.reply(db, call, { text: 'no' });
  assert.equal(call.outcome, 'urgent');
  assert.equal(logsOf(db, call).length, 0);
  assert.ok(flagsOf(db, call).some((f) => f.type === 'urgent' && /Wrong medicine/.test(f.reason)));
});

test('D4: not knowing the tablet logs the dose with a low-priority check', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Rosa'));
  flow.reply(db, call, { text: 'I took it' });
  flow.reply(db, call, { text: 'No sé' });
  assert.equal(call.outcome, 'taken');
  assert.equal(logsOf(db, call).length, 1);
  const f = flagsOf(db, call).find((x) => x.type === 'checkTablet');
  assert.ok(f, 'low-priority check for the nurse');
  assert.ok(M.FLAG_ORDER.checkTablet > M.FLAG_ORDER.missed, 'lowest priority');
});

test('D3: not yet offers a 20 minute callback; yes reschedules, no flags missed', () => {
  let db = fresh();
  let call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'not yet' });
  assert.deepEqual(ids(call), ['offerLater']);
  assert.match(call.turn.say[0].en, /20 minutes/);
  const T = require('../server/time');
  flow.reply(db, call, { text: 'yes' });
  assert.equal(call.outcome, 'postponed');
  assert.equal(M.slot(db, call.slotId).due, T.addMinutes(db.clock, 20));

  db = fresh();
  call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'not yet' });
  flow.reply(db, call, { text: 'no' });
  assert.equal(call.outcome, 'missed');
  assert.equal(logsOf(db, call).length, 0);
});

test('D3: unsure is asked to check the pill box or bottle, then asked again', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'I am not sure' });
  assert.deepEqual(ids(call), ['checkBottle', 'askTaken']);
  assert.equal(call.stage, 'ask');
  flow.reply(db, call, { text: 'yes I took it' });
  assert.equal(call.stage, 'confirm');
});

test('D3: took two is a wrong dose for a one-tablet prescription', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'I took two' });
  assert.equal(call.outcome, 'urgent');
  assert.ok(flagsOf(db, call).some((f) => /Wrong dose/.test(f.reason)));
  assert.equal(logsOf(db, call).length, 0);
});

test('D3: took two is correct when the prescription is 2 tablets, and still needs the yes', () => {
  for (const [name, said, yes] of [['Grace', 'I took two', 'yes'], ['Rosa', 'Me tomé dos pastillas', 'Sí']]) {
    const db = fresh();
    const call = toDose(flow, db, ring(db, name));
    rxOf(db, call).tablets = 2;
    flow.reply(db, call, { text: said });
    assert.equal(call.stage, 'confirm', said);
    assert.equal(logsOf(db, call).length, 0);
    flow.reply(db, call, { text: yes });
    assert.equal(call.outcome, 'taken', said);
  }
});

test('D3: an extra tablet is a wrong dose even on a 2-tablet prescription', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  rxOf(db, call).tablets = 2;
  flow.reply(db, call, { text: 'I took an extra tablet' });
  assert.equal(call.outcome, 'urgent');
});

test('D3: side effects are urgent and the patient hears to call 911', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'I have a rash, side effects' });
  assert.equal(call.outcome, 'urgent');
  assert.deepEqual(ids(call).slice(0, 3), ['sorryUnwell', 'nurseComing', 'call911']);
  assert.equal(call.turn.say[2].en, 'If it feels serious, please call 911 or go to the emergency room.');
});

// The phone screen says "Urgent: a nurse will call you soon. If it feels serious, call 911 or go to
// the hospital." Every urgent call ends with the same two lines, so voice and screen match.
test('every urgent call ends the same way: a nurse will call, 911 if serious, goodbye', () => {
  const cases = [
    ['unwell', (db, call) => flow.reply(db, call, { text: 'I feel dizzy' })],
    ['double dose', (db, call) => flow.reply(db, call, { text: 'I took it twice' })],
    ['key 3', (db, call) => flow.key(db, call, '3')],
    ['wants a person', (db, call) => flow.reply(db, call, { text: 'I want to talk to a nurse' })],
  ];
  for (const [label, act] of cases) {
    const db = fresh();
    const call = toDose(flow, db, ring(db, 'Grace'));
    act(db, call);
    assert.equal(call.outcome, 'urgent', label);
    assert.deepEqual(ids(call).slice(-3), ['nurseComing', 'call911', 'goodbye'], label);
  }
});

test('D3: a health question is never answered: flagged for the nurse, then the question again', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'can I take it with milk' });
  assert.equal(call.status, 'active');
  assert.deepEqual(ids(call), ['askNurse', 'askTaken']);
  assert.ok(flagsOf(db, call).some((f) => f.type === 'question' && f.words === 'can I take it with milk'));
});

test('E: unclear speech gets a re-ask, then the keypad', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  flow.reply(db, call, { text: 'hmm' });
  assert.deepEqual(ids(call), ['askIdentity'], 'the same question again');
  flow.reply(db, call, { text: 'hmm' });
  assert.equal(call.stage, 'keypad');
});

test('E: every key press is said back aloud', () => {
  let db = fresh();
  let call = toDose(flow, db, ring(db, 'Rosa'));
  flow.key(db, call, '1');
  assert.deepEqual(ids(call), ['key1', 'justToBeSure', 'tabletCheck']);
  flow.key(db, call, '1');
  assert.deepEqual(ids(call).slice(0, 2), ['key1Only', 'confirmed']);
  assert.equal(call.outcome, 'taken');

  db = fresh();
  call = toDose(flow, db, ring(db, 'Grace'));
  flow.key(db, call, '2');
  assert.deepEqual(ids(call).slice(0, 2), ['key2', 'postponeOk']);

  db = fresh();
  call = toDose(flow, db, ring(db, 'Grace'));
  flow.key(db, call, '3');
  assert.deepEqual(ids(call).slice(0, 2), ['key3', 'nurseComing']);
  assert.equal(call.outcome, 'urgent');
});

test('E: key 9 must be pressed twice; anything else goes back to the question', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.key(db, call, '9');
  assert.equal(call.stage, 'stopConfirm');
  assert.deepEqual(ids(call), ['keyStopAsk']);
  flow.reply(db, call, { silence: true, live: true });
  assert.equal(call.stage, 'ask');
  assert.deepEqual(ids(call), ['askTaken']);
  assert.equal(M.patient(db, call.patientId).callsStopped, false);
  flow.key(db, call, '9');
  flow.key(db, call, '9');
  assert.equal(call.outcome, 'optOut');
  assert.equal(M.patient(db, call.patientId).callsStopped, true);
});

test('E: key 1 answers the question asked: yes at identity and consent, taken only at the dose question', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  assert.equal(call.stage, 'identity');
  flow.key(db, call, '1');
  assert.equal(call.stage, 'consent');
  flow.key(db, call, '1');
  assert.equal(call.stage, 'ask');
  assert.equal(logsOf(db, call).length, 0);
  flow.key(db, call, '1');
  assert.equal(call.stage, 'confirm');
  assert.equal(logsOf(db, call).length, 0);
  flow.key(db, call, '1');
  assert.equal(call.outcome, 'taken');
});

test('E: after silence at identity, key 1 is a yes to identity, not taken (seen on a live call)', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  flow.reply(db, call, { silence: true });
  flow.reply(db, call, { silence: true });
  assert.equal(call.stage, 'keypad');
  flow.key(db, call, '1');
  assert.equal(call.stage, 'consent');
  assert.equal(call.pendingTaken, undefined);
  assert.equal(logsOf(db, call).length, 0);
});

test('E: key 2 at identity means wrong person', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  flow.key(db, call, '2');
  assert.equal(call.outcome, 'wrongPerson');
  assert.equal(logsOf(db, call).length, 0);
});

test('C: a call that runs past two minutes ends, logged as missed', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.timeUp(db, call);
  assert.equal(call.outcome, 'missed');
  assert.equal(ids(call)[0], 'timeUp');
  assert.equal(flow.MAX_CALL_SECONDS, 120);
});

test('A4: End on the page hangs up and logs nothing as taken', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'I took it' });
  flow.hangUp(db, call);
  assert.equal(call.status, 'ended');
  assert.equal(call.outcome, 'missed');
  assert.equal(logsOf(db, call).length, 0);
});

test('G: Rosa\'s Amoxicillin-Clavulanate 500 has its tablet fields', () => {
  const db = fresh();
  const rx = db.prescriptions.find((r) => r.patientId === pid(db, 'Rosa'));
  assert.equal(rx.tablets, 1);
  assert.deepEqual(rx.tablet, { colour: 'white', shape: 'oval', box: 'Amoxicillin-Clavulanate 500' });
  // Every word of it is said in all six languages.
  const script = require('../server/script/dose-call');
  for (const w of ['white', 'blue', 'oval', 'oblong']) for (const c of script.ORDER) assert.ok(script.words[w][c], `${w} in ${c}`);
});

test('F: where phone speech has the fewest recognizers (Tagalog), the keypad is offered with the dose question', () => {
  const db = fresh();
  M.patient(db, pid(db, 'Grace')).lang = 'tl';
  const call = toDose(flow, db, ring(db, 'Grace'));
  assert.deepEqual(ids(call).slice(-2), ['askTaken', 'keypad']);
  const db2 = fresh();
  const es = toDose(flow, db2, ring(db2, 'Rosa'));
  assert.ok(!ids(es).includes('keypad'), 'Spanish leads with speech');
});

test('Taken needs a clear yes: "yeah talk" or an unsure yes is asked again, never logged', () => {
  let db = fresh();
  let call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'yeah talk', confidence: 0.92 });
  assert.equal(call.stage, 'ask', 'not moved to the pill check');
  assert.equal(call.pendingTaken, undefined);
  assert.equal(call.transcript.filter((t) => t.who === 'patient').at(-1).label, 'Unclear');
  assert.deepEqual(ids(call), ['unclear']);
  assert.equal(call.turn.say[0].en, 'Sorry, I did not catch that. Did you take it, yes or no?');

  db = fresh();
  call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'yes I took it', confidence: 0.95 });
  assert.equal(call.stage, 'confirm');
  flow.reply(db, call, { text: 'yes', confidence: 0.55 });
  assert.equal(call.status, 'active', 'a yes heard with low confidence is not enough');
  assert.equal(logsOf(db, call).length, 0);
  flow.reply(db, call, { text: 'yes', confidence: 0.93 });
  assert.equal(call.outcome, 'taken');
  // Typed replies have no confidence and still need the clear yes.
  db = fresh();
  call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'yes I took it', via: 'typed' });
  assert.equal(call.stage, 'confirm');
});

test('D3: not yet, then no to the call back: missed, and a nurse flag', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'not yet' });
  assert.equal(call.turn.say[0].en, 'That is okay. Shall I call again in 20 minutes?');
  flow.reply(db, call, { text: 'no' });
  assert.equal(call.outcome, 'missed');
  assert.ok(flagsOf(db, call).some((f) => f.type === 'nurse'));
});

test('D3: unsure is asked to look at the pill box or bottle', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { text: 'I am not sure' });
  assert.match(call.turn.say[0].en, /^That is okay\. Please look at your pill box or bottle\.$/);
});

test('a 2-tablet prescription says "pills" and "them"; a 1-tablet one says "pill" and "it"', () => {
  const db = fresh();
  const call = ring(db, 'Grace');
  rxOf(db, call).tablets = 2;
  toDose(flow, db, call);
  assert.match(call.turn.say.at(-2).en, /Cefuroxime pills\.$/);
  assert.equal(call.turn.say.at(-1).en, 'Have you taken them?');
  flow.reply(db, call, { text: 'I took them' });
  assert.match(call.turn.say.at(-1).en, /^Are they the blue oblong pills from the bottle marked/);
  const one = fresh();
  const c1 = toDose(flow, one, ring(one, 'Grace'));
  assert.match(c1.turn.say.at(-2).en, /Cefuroxime pill\.$/);
  assert.equal(c1.turn.say.at(-1).en, 'Have you taken it?');
});

test('E: the second silence offers the keys in the new words', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Grace'));
  flow.reply(db, call, { silence: true, live: true });
  flow.reply(db, call, { silence: true, live: true });
  assert.equal(call.turn.say.at(-1).en, 'You can also press 1 for yes, or 2 for no.');
  flow.key(db, call, null);
  assert.equal(call.outcome, 'missed', 'third: no key, logged unreachable');
});

test('a prescription saved without tablet details still gets the pill check from the sample pharmacy list', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Rosa'));
  rxOf(db, call).tablet = null; // as in an older copy of the data
  flow.reply(db, call, { text: 'I took it' });
  assert.deepEqual(ids(call), ['justToBeSure', 'tabletCheck']);
});

test('Urgent: "took two and dizzy" flags unwell and the double dose together (seen on a live call)', () => {
  const db = fresh();
  const call = toDose(flow, db, ring(db, 'Minh'));
  flow.reply(db, call, { text: 'dạ tôi uống hai viên, hơi chóng mặt' });
  assert.equal(call.outcome, 'urgent');
  const f = flagsOf(db, call).find((x) => x.type === 'urgent');
  assert.match(f.reason, /more than prescribed/);
  assert.equal(logsOf(db, call).length, 0);
});
