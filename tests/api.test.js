'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kindring-'));
for (const k of ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM', 'LLM_API_KEY']) delete process.env[k];
const { createApp } = require('../server/app');
const store = require('../server/store');

let server; let base;
test.before(async () => {
  store.load();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });

test('healthz, main website, tour, and mobile app modules', async () => {
  assert.deepEqual(await (await fetch(base + '/healthz')).json(), { ok: true });
  const html = await (await fetch(base + '/')).text();
  assert.match(html, /Kindring/);
  assert.match(html, /#tour/);
  assert.match(html, /#mobile/);
  for (const mod of ['/js/screens/home.js', '/js/screens/tour.js', '/js/screens/mobile.js']) {
    const r = await fetch(base + mod);
    assert.equal(r.status, 200, mod);
  }
});

test('seeded on first start', async () => {
  const patients = await (await fetch(base + '/api/patients')).json();
  assert.deepEqual(patients.map((p) => p.name), ['Rosa Hernandez', 'Minh Nguyen', 'Grace Kim']);
});

test('new patient needs consent, prescription and verify before calls', async () => {
  let r = await post('/api/patients', { name: 'Test Person', lang: 'vi', consent: { calls: true } });
  assert.equal(r.status, 400);
  r = await post('/api/patients', { name: 'Test Person', lang: 'vi', consent: { calls: true, stopInfo: true, recordedBy: 'Nurse A' } });
  const p = await r.json();
  assert.equal((await post('/api/slots/next', { patientId: p.id })).status, 400);
  assert.equal((await post(`/api/verify/${p.id}`)).status, 400, 'no prescription yet');
  await post('/api/prescriptions', { patientId: p.id, medicine: 'Acetaminophen', dose: '500 mg', slots: ['breakfast', 'dinner'], days: 5 });
  assert.equal((await post(`/api/verify/${p.id}`)).status, 200);
  const slots = await (await fetch(`${base}/api/slots?patientId=${p.id}`)).json();
  assert.equal(slots.length, 10);
});

test('keyed features say key not set', async () => {
  const r = await post('/api/twilio/call/nobody');
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /key not set/);
  const cfg = await (await fetch(base + '/api/config')).json();
  assert.ok(Object.values(cfg.keys).every((v) => v === false));
  assert.equal((await post('/api/tts', { text: 'hi', lang: 'es' })).status, 404, 'the old speech service is gone');
});

test('family report respects share with family', async () => {
  const patients = await (await fetch(base + '/api/patients')).json();
  const id = (n) => patients.find((p) => p.name.startsWith(n)).id;
  assert.equal((await fetch(`${base}/api/report/${id('Minh')}?view=family`)).status, 403);
  const r = await (await fetch(`${base}/api/report/${id('Rosa')}?view=family`)).json();
  assert.ok(r.summary.length);
});

test('reset reseeds', async () => {
  await post('/api/reset');
  const patients = await (await fetch(base + '/api/patients')).json();
  assert.equal(patients.length, 3);
});

test('health devices: add a sample watch, add a spoken reading, out of range reaches the nurse board', async () => {
  await post('/api/reset');
  const patients = await (await fetch(base + '/api/patients')).json();
  const grace = patients.find((p) => p.name.startsWith('Grace'));
  const dev = await (await post('/api/devices', { patientId: grace.id, kind: 'appleWatch', via: 'sample' })).json();
  assert.equal(dev.via, 'sample');
  const h = await (await fetch(`${base}/api/health/${grace.id}`)).json();
  assert.ok(h.devices.some((d) => d.id === dev.id));
  assert.ok(h.feedback.length > 0);
  const r = await (await post('/api/readings', { patientId: grace.id, text: 'BP 172 by 104', source: 'voice' })).json();
  assert.equal(r.reading.type, 'bp');
  assert.equal(r.flag.type, 'reading');
  const flags = await (await fetch(`${base}/api/flags?status=open`)).json();
  assert.equal(flags[0].type === 'urgent' || flags.some((f) => f.type === 'reading' && f.patientId === grace.id), true);
  assert.equal((await post('/api/readings', { patientId: grace.id, text: 'hello there' })).status, 400);
  const minh = patients.find((p) => p.name.startsWith('Minh'));
  assert.equal((await fetch(`${base}/api/health/${minh.id}?view=family`)).status, 403, 'family view respects sharing');
  const del = await fetch(`${base}/api/devices/${dev.id}`, { method: 'DELETE' });
  assert.equal(del.status, 200);
});

test('switching patient language to English updates existing call transcripts and quotes', async () => {
  await post('/api/reset');
  const patients = await (await fetch(base + '/api/patients')).json();
  const rosa = patients.find((p) => p.name.startsWith('Rosa'));
  let call = await (await post('/api/slots/next', { patientId: rosa.id })).json();
  call = await (await post(`/api/calls/${call.id}/answer`)).json();
  assert.equal(call.lang, 'es');

  const patchRes = await fetch(`${base}/api/patients/${rosa.id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ lang: 'en' }),
  });
  assert.equal(patchRes.status, 200);

  const callsAfter = await (await fetch(`${base}/api/calls?patientId=${rosa.id}&limit=1`)).json();
  assert.equal(callsAfter[0].lang, 'en');
  const botLines = callsAfter[0].transcript.filter((t) => t.who === 'bot');
  assert.ok(botLines.length >= 2);
  for (const b of botLines) {
    assert.equal(b.lang, 'en');
    assert.equal(b.text, b.en);
  }

  const rep = await (await fetch(`${base}/api/report/${rosa.id}`)).json();
  for (const q of rep.quotes) {
    assert.equal(/Ya me la tom/.test(q.words), false, 'no Spanish words remain in English quotes');
  }
});

test('no recorded clips are shipped, so every line is spoken with its present words', async () => {
  const cfg = await (await fetch(base + '/api/config')).json();
  assert.deepEqual(Object.keys(cfg.audio).sort(), ['en', 'es', 'ko', 'tl', 'vi', 'zh']);
  for (const [code, clips] of Object.entries(cfg.audio)) assert.deepEqual(clips, [], code);
});

// Live test, 12 Dec: a patient registered with a smartphone showed a keypad phone. The phone type
// chosen at the desk is the patient's, and the phone page's toggle changes that same choice.
test('the phone type chosen at the desk is kept, and can be changed', async () => {
  await post('/api/reset');
  const consent = { calls: true, stopInfo: true, recordedBy: 'Nurse Elena' };
  const smart = await (await post('/api/patients', { name: 'Maya', lang: 'en', phoneType: 'smart', consent })).json();
  assert.equal(smart.phoneType, 'smart');
  const keypad = await (await post('/api/patients', { name: 'Luis', lang: 'es', phoneType: 'keypad', consent })).json();
  assert.equal(keypad.phoneType, 'keypad');
  const patch = (body) => fetch(`${base}/api/patients/${smart.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await patch({ phoneType: 'keypad' })).status, 200);
  const list = await (await fetch(base + '/api/patients')).json();
  assert.equal(list.find((p) => p.id === smart.id).phoneType, 'keypad');
  assert.equal((await patch({ phoneType: 'flip' })).status, 400);
});

test('the desk phone number comes from DESK_PHONE, never from the code', async () => {
  const had = process.env.DESK_PHONE;
  try {
    delete process.env.DESK_PHONE;
    assert.equal((await (await fetch(base + '/api/config')).json()).deskPhone, null);
    process.env.DESK_PHONE = ' +1 213 555 0111 ';
    assert.equal((await (await fetch(base + '/api/config')).json()).deskPhone, '+1 213 555 0111');
    process.env.DESK_PHONE = '<script>alert(1)</script>';
    assert.equal((await (await fetch(base + '/api/config')).json()).deskPhone, null);
  } finally {
    if (had === undefined) delete process.env.DESK_PHONE; else process.env.DESK_PHONE = had;
  }
  const desk = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'screens', 'desk.js'), 'utf8');
  assert.match(desk, /cfg\.deskPhone/);
});

test('with DESK_PHONE set, the sample patients get that number too', () => {
  const { seed } = require('../server/seed');
  const had = process.env.DESK_PHONE;
  try {
    process.env.DESK_PHONE = '+1 213 555 0111';
    assert.deepEqual([...new Set(seed().patients.map((p) => p.phone))], ['+1 213 555 0111']);
    delete process.env.DESK_PHONE;
    assert.ok(seed().patients.every((p) => /^\+1 (213|714) 555 010\d$/.test(p.phone)));
  } finally {
    if (had === undefined) delete process.env.DESK_PHONE; else process.env.DESK_PHONE = had;
  }
});
