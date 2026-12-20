'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { seed } = require('../server/seed');
const flow = require('../server/flow');
const { report } = require('../server/report');

const fresh = () => seed(new Date('2026-11-28T17:00:00Z'));

test('report todaySummary tracks due, confirmed, and lastTakenAt for shared and unshared patients', () => {
  const db = fresh();
  const rosa = db.patients.find((p) => p.name.startsWith('Rosa'));
  const minh = db.patients.find((p) => p.name.startsWith('Minh'));

  const before = report(db, rosa.id);
  assert.ok(before.todaySummary);
  assert.equal(before.todaySummary.due, 0);
  assert.equal(before.todaySummary.confirmed, 0);
  assert.equal(before.todaySummary.lastTakenAt, null);

  const call = flow.answer(db, flow.startNext(db, rosa.id));
  flow.reply(db, call, { text: 'Ya me la tomé' });
  const pendingAt = call.pendingTaken.at;
  flow.reply(db, call, { text: 'Sí' });

  const after = report(db, rosa.id);
  assert.equal(after.todaySummary.due, 1);
  assert.equal(after.todaySummary.confirmed, before.todaySummary.confirmed + 1);
  assert.equal(after.todaySummary.lastTakenAt, pendingAt);

  const minhRep = report(db, minh.id);
  assert.equal(minh.shareWithFamily, false);
  assert.ok(minhRep.todaySummary);
  assert.equal(typeof minhRep.todaySummary.due, 'number');
  assert.equal(typeof minhRep.todaySummary.confirmed, 'number');
});
