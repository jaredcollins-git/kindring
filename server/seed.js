'use strict';
// Sample data only. Three patients at different points of their course, with a little history.
const T = require('./time');
const M = require('./model');
const H = require('./health');
const { deskPhone } = require('./adapters/keys');

// With realTime, the clock starts at `now` and keeps following real time (see store.js); otherwise
// it starts at 8:55 am and moves only with the calls.
function seed(now = new Date(), { realTime = false } = {}) {
  const db = { version: 1, seq: 0, clock: null, patients: [], prescriptions: [], slots: [], calls: [], doseLogs: [], flags: [], misheard: [], devices: [], readings: [] };
  const today = T.dateOf(now.toISOString());
  db.clock = realTime ? now.toISOString() : T.at(today, '08:55');
  if (realTime) db.realTime = true;
  const consent = (lang) => ({ calls: true, stopInfo: true, language: lang, recordedBy: 'Nurse Elena', at: T.at(T.addDays(today, -20), '11:00') });

  const people = [
    {
      p: { name: 'Rosa Hernandez', age: 67, lang: 'es', phoneType: 'keypad', phone: '+1 213 555 0101',
        notes: 'Lives alone in Boyle Heights. Son Daniel lives in Phoenix.', shareWithFamily: true,
        family: { name: 'Daniel', relation: 'Son', phone: '+1 602 555 0111', note: 'Lives in Phoenix' } },
      rx: { medicine: 'Amoxicillin-Clavulanate', dose: '500 mg', slots: ['breakfast', 'lunch', 'dinner'], days: 14, day: 3, tablets: 1,
        // What the pill looks like, so the call can check it was the right one (sample data).
        tablet: { colour: 'white', shape: 'oval', box: 'Amoxicillin-Clavulanate 500' } },
      words: 'Ya me la tomé', yes: 'Sí',
    },
    {
      p: { name: 'Minh Nguyen', age: 58, lang: 'vi', phoneType: 'smart', phone: '+1 714 555 0102',
        notes: 'Lives in Westminster. Reports feeling fine.', shareWithFamily: false,
        family: { name: 'Lan', relation: 'Spouse', phone: '+1 714 555 0112', note: '' } },
      rx: { medicine: 'Atorvastatin', dose: '20 mg', slots: ['night'], days: 60, day: 15 },
      words: 'Tôi uống rồi', yes: 'Đúng rồi',
    },
    {
      p: { name: 'Grace Kim', age: 20, lang: 'ko', phoneType: 'smart', phone: '+1 213 555 0103',
        notes: 'College student. Lives in a dorm.', shareWithFamily: true,
        family: { name: 'Soo-jin', relation: 'Mother', phone: '+1 213 555 0113', note: '' } },
      rx: { medicine: 'Cefuroxime', dose: '500 mg', slots: ['breakfast', 'dinner'], days: 10, day: 5 },
      words: '먹었어요', yes: '네',
    },
  ];

  // The sample patients get the DESK_PHONE number when it is set, like every new patient.
  const phone = deskPhone();
  for (const { p, rx, words, yes } of people) {
    if (phone) p.phone = phone;
    const patient = { id: M.nextId(db, 'pat'), createdAt: T.at(T.addDays(today, -rx.day), '11:00'),
      verified: true, verifiedAt: T.at(T.addDays(today, -rx.day), '12:00'), verifiedBy: 'Nurse Elena',
      consent: consent(p.lang), callsStopped: false, hospital: 'City Hospital', ...p };
    db.patients.push(patient);
    const pres = { id: M.nextId(db, 'rx'), patientId: patient.id, medicine: rx.medicine, dose: rx.dose,
      slots: rx.slots, days: rx.days, relation: 'after', startDate: T.addDays(today, -(rx.day - 1)),
      tablets: rx.tablets || 1, tablet: rx.tablet || null, verified: true, createdAt: patient.createdAt };
    db.prescriptions.push(pres);
    M.generateSlots(db, pres);

    // History: everything before the sim clock was confirmed, except the cases below. On the
    // real-time clock the latest dose due today stays open, so the next call is about that dose
    // ("your after-dinner pill" at 8:30 pm), not tomorrow's.
    let past = db.slots.filter((s) => s.patientId === patient.id && s.due < db.clock);
    const latest = past[past.length - 1];
    if (realTime && latest && T.dateOf(latest.due) === today) past = past.slice(0, -1);
    past.forEach((s, i) => {
      const missed = (patient.name === 'Rosa Hernandez' && s.day === 2 && s.slot === 'dinner')
        || (patient.name === 'Minh Nguyen' && s.day === 9);
      if (missed) {
        s.status = 'missed';
        const flag = M.addFlag(db, { patientId: patient.id, slotId: s.id, type: 'missed',
          reason: 'No answer, rang once' });
        flag.createdAt = T.addMinutes(s.due, 20);
        if (patient.name === 'Minh Nguyen') { flag.status = 'closed'; flag.closedAt = T.addMinutes(s.due, 600); flag.closedBy = 'Nurse Elena'; }
        return;
      }
      const late = i % 5 === 3 ? 30 : 0;
      s.status = 'taken';
      s.postpones = late ? 1 : 0;
      s.takenAt = T.addMinutes(s.due, late + 2);
      db.doseLogs.push({ id: M.nextId(db, 'log'), slotId: s.id, patientId: patient.id, prescriptionId: pres.id,
        medicine: s.medicine, slot: s.slot, day: s.day, takenAt: s.takenAt, loggedAt: T.addMinutes(s.takenAt, 1),
        words, confirmWords: yes, via: 'voice', callId: null });
    });
  }

  const rosa = db.patients[0];
  db.misheard.push({ id: M.nextId(db, 'mis'), patientId: rosa.id, callId: null, lang: 'es',
    text: 'eh... ¿quién?', confidence: 0.38, reason: 'low confidence', at: T.at(T.addDays(today, -1), '13:02'), suggestion: null });

  // Health devices and the doctor's ranges. Rosa checks her blood pressure and sugar at home,
  // Minh wears an Android watch, Grace wears a smart ring.
  const byName = (n) => db.patients.find((p) => p.name.startsWith(n));
  const rangeSet = { setBy: 'Dr. Reyes', setAt: T.at(T.addDays(today, -3), '12:00') };
  byName('Rosa').ranges = { ...H.DEFAULT_RANGES, stepsGoal: 2500, ...rangeSet };
  byName('Minh Nguyen').ranges = { ...H.DEFAULT_RANGES, stepsGoal: 7000, ...rangeSet };
  byName('Grace').ranges = { ...H.DEFAULT_RANGES, stepsGoal: 6000, ...rangeSet };
  H.addDevice(db, { patientId: byName('Rosa').id, kind: 'bp', name: 'Blood pressure monitor' });
  H.addDevice(db, { patientId: byName('Rosa').id, kind: 'glucose', name: 'Glucose meter' });
  H.addDevice(db, { patientId: byName('Minh Nguyen').id, kind: 'androidWatch', name: 'Android smartwatch' });
  H.addDevice(db, { patientId: byName('Grace').id, kind: 'ring', name: 'Smart ring' });
  // One evening reading yesterday above the doctor's range, so the nurse has something to review.
  const bpDev = db.devices.find((d) => d.kind === 'bp');
  const high = db.readings.find((r) => r.deviceId === bpDev.id && r.type === 'bp' && T.dateOf(r.at) === T.addDays(today, -1) && T.timeOf(r.at) === '19:40');
  if (high) {
    db.readings.splice(db.readings.indexOf(high), 1);
    H.addReading(db, { patientId: bpDev.patientId, deviceId: bpDev.id, type: 'bp', value: { sys: 162, dia: 98, pulse: 84 }, at: high.at, source: 'sample' });
  }
  return db;
}

module.exports = { seed };
