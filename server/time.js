'use strict';
// The app clock runs in Southern California time (America/Los_Angeles), whatever the host timezone
// is. The offset from UTC changes twice a year, so it is looked up for each moment, never fixed.
const ZONE = 'America/Los_Angeles';
const WALL = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function pad(n) { return String(n).padStart(2, '0'); }
function wall(iso) {
  const out = {};
  for (const { type, value } of WALL.formatToParts(new Date(iso))) out[type] = value;
  return out;
}
// Wall clock minus UTC at a moment, in milliseconds (-8 hours in winter, -7 in summer).
function offsetAt(ms) {
  const w = wall(ms);
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(ms / 1000) * 1000;
}

function dateOf(iso) {
  const w = wall(iso);
  return `${w.year}-${w.month}-${w.day}`;
}
function timeOf(iso) {
  const w = wall(iso);
  return `${w.hour}:${w.minute}`;
}
// For screens and care team notes: "8:30 pm", "9:00 am". Calls say times through lang.clock.
function twelve(iso) {
  const [h, m] = timeOf(iso).split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}
// A wall time as a moment. The offset is read at the first guess, then again at the corrected one,
// so a time close to a clock change is right. A time skipped in March moves one hour on; a time
// that happens twice in November is the first of the two.
function at(dateStr, hhmm) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const asUtc = Date.UTC(y, m - 1, d, h, mi);
  const before = offsetAt(asUtc - 86400000);
  const after = offsetAt(asUtc + 86400000);
  const first = asUtc - before;
  if (offsetAt(first) === before) return new Date(first).toISOString();
  const second = asUtc - after;
  return new Date(offsetAt(second) === after ? second : first).toISOString();
}
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
function addMinutes(iso, n) { return new Date(new Date(iso).getTime() + n * 60000).toISOString(); }
function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

// After-meal call times for each slot.
const SLOT_TIMES = { breakfast: '09:00', lunch: '13:00', dinner: '19:00', night: '21:00' };
const SLOT_ORDER = ['breakfast', 'lunch', 'dinner', 'night'];

// The clock follows real time (the time on this computer, shown in Southern California time) unless
// CLOCK_MODE=simulated, where it moves only when a call or "Next slot" moves it.
function realTimeMode() { return String(process.env.CLOCK_MODE || 'real').trim().toLowerCase() !== 'simulated'; }
function nowIso() { return new Date().toISOString(); }

module.exports = { ZONE, dateOf, timeOf, twelve, at, addDays, addMinutes, daysBetween, realTimeMode, nowIso, SLOT_TIMES, SLOT_ORDER };
