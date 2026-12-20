'use strict';
// Phone mode: one call turn spoken on a real phone. A fixed line plays its recorded .mp3 when there
// is one; Twilio's voice for the language says every other line.
// Every Twilio webhook is checked against Twilio's signature, so nobody else can answer for a patient.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { has } = require('./keys');
const { style } = require('../script/dose-call');

const AUDIO_DIR = path.join(__dirname, '..', '..', 'public', 'audio');

// PUBLIC_URL as pasted into a host can carry a space, quote or line break: trim it all away.
function publicBase() {
  const raw = String(process.env.PUBLIC_URL || '').replace(/[\s"'`]+/g, '').replace(/\/+$/, '');
  if (!raw) return '';
  const u = new URL(raw); // throws on a malformed address
  if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') throw new Error('PUBLIC_URL must start with https://');
  return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
}
const base = () => publicBase();

// A per-call token in every webhook address we give Twilio. Twilio does not always sign the
// request for the call script (seen on a trial: no X-Twilio-Signature header), so a webhook is
// accepted when it is signed OR carries the token for its call. Both need our auth token.
function callToken(callId) {
  return crypto.createHmac('sha256', process.env.TWILIO_AUTH_TOKEN || '').update(`webhook:${callId}`).digest('hex').slice(0, 32);
}
function esc(s) { return String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c])); }

// Twilio's request signature: HMAC-SHA1 of the full URL followed by the sorted POST fields.
function signature(url, params = {}) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  return crypto.createHmac('sha1', process.env.TWILIO_AUTH_TOKEN || '').update(data, 'utf8').digest('base64');
}

// The same signature from the raw form body, keeping repeated fields (Twilio signs each value).
function signatureFromPairs(url, pairs) {
  const data = url + [...pairs].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)).map(([k, v]) => k + v).join('');
  return crypto.createHmac('sha1', process.env.TWILIO_AUTH_TOKEN || '').update(data, 'utf8').digest('base64');
}

const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// Checks the signature against the address Twilio was given (PUBLIC_URL) and the address the
// request arrived on, with the parsed and the raw form fields. Every check needs our auth token.
// Returns why a request was refused, never a value from it.
function checkRequest(req) {
  if (!has('TWILIO_AUTH_TOKEN', 'PUBLIC_URL')) return { ok: false, why: 'keys not set' };
  const given = String(req.get('x-twilio-signature') || '');
  const callId = String((req.query && req.query.callId) || '');
  const tokenOk = !!callId && !!req.query.t && same(String(req.query.t), callToken(callId));
  if (given) {
    const host = req.get('x-forwarded-host') || req.get('host');
    const urls = [...new Set([base() + req.originalUrl, host ? `https://${host}${req.originalUrl}` : null].filter(Boolean))];
    const post = req.method === 'POST';
    const pairs = post && typeof req.rawBody === 'string' ? [...new URLSearchParams(req.rawBody)] : null;
    for (const url of urls) {
      if (same(given, signature(url, post ? req.body || {} : {}))) return { ok: true, by: 'signature' };
      if (pairs && same(given, signatureFromPairs(url, pairs))) return { ok: true, by: 'signature' };
    }
    if (tokenOk) return { ok: true, by: 'call token (signature did not match)' };
    return { ok: false, why: 'signature mismatch', fields: Object.keys(post ? req.body || {} : {}).sort().join(','), hosts: urls.map((u) => new URL(u).host).join(',') };
  }
  if (tokenOk) return { ok: true, by: 'call token (no signature header)' };
  return { ok: false, why: 'no signature header and no valid call token', headers: Object.keys(req.headers || {}).sort().join(',') };
}
function validRequest(req) { return checkRequest(req).ok; }

function clipUrl(line) {
  if (!line.fixed || !line.lineId || !/^[a-z]{2}$/.test(line.lang || '')) return null;
  return fs.existsSync(path.join(AUDIO_DIR, line.lang, `${line.lineId}.mp3`)) ? `${base()}/audio/${line.lang}/${line.lineId}.mp3` : null;
}

// Voice style (server/script/dose-call.js): slightly slow, no dead air between lines, and a question
// asked again after silence is slower still. A slow line never plays a recorded clip.
const paceOf = (l) => (l.slow ? style.slowPace : style.pace);
function sayVerb(l, langInfo) {
  const rate = `${Math.round(paceOf(l) * 100)}%`;
  return `<Say voice="${esc(langInfo.twilioVoice || 'alice')}" language="${esc(langInfo.sayCode || langInfo.speechCode)}"><prosody rate="${rate}">${esc(l.text)}</prosody></Say>`;
}
// Twilio pauses in whole seconds only, so no pause verb unless the style asks for one.
const PAUSE = () => (style.pauseSeconds >= 1 ? `<Pause length="${Math.round(style.pauseSeconds)}"/>` : '');

// TwiML verbs for every line of the call's current turn.
function turnVerbs(call, langInfo) {
  return (call.turn ? call.turn.say : []).map((l) => {
    const clip = l.slow ? null : clipUrl(l);
    return clip ? `<Play>${esc(clip)}</Play>` : sayVerb(l, langInfo);
  }).join(PAUSE());
}

module.exports = { sayVerb, PAUSE, publicBase, callToken, signature, signatureFromPairs, checkRequest, validRequest, turnVerbs };
