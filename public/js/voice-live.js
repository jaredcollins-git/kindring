// The two voices behind the VoiceAdapter interface (see voice-adapter.mjs).
// Simulated: exactly the on-screen phone voice as before (voice.js).
// Live (browser): Chrome listens; Kindring answers with recorded .mp3 clips for fixed lines and the
// browser's own voice for the rest. The browser never listens while a line plays (no barge-in
// here: the speaker would be heard as the patient); a real phone call keeps Twilio's barge-in.
import * as voice from './voice.js';
import { liveClip, rejectHeard, withFallback, LISTEN_DELAY_MS } from './voice-adapter.mjs';

const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function simulatedVoice() {
  return {
    mode: 'simulated',
    interrupted: false,
    async start() {},
    play: (line, o = {}) => voice.speakLine(line, o.speechCode, { clips: o.clips || [] }),
    listen: (o = {}) => voice.listen({ speechCode: o.speechCode, onInterim: o.onInterim, silenceMs: o.silenceMs }),
    stop() { voice.stopListening(); voice.stopSpeaking(); },
    end() { voice.stopListening(); voice.stopSpeaking(); },
  };
}

// One listening session per turn. It opens only after Kindring has finished speaking (and a
// short gap), never during a line, so the speaker's own voice is not taken for the patient. A
// result that echoes the last prompt, or is heard with low confidence, is ignored.
class Hearing {
  constructor(speechCode, { onInterim, prompt = '', onIgnored } = {}) {
    this.code = speechCode;
    this.onInterim = onInterim || (() => {});
    this.onIgnored = onIgnored || (() => {});
    this.prompt = prompt;
    this.done = false;
    this.outcome = null;
    this.waiter = null;
    this.timer = null;
    this.silenceMs = 8000;
    this.open();
  }

  open() {
    const Rec = Recognition();
    const rec = new Rec();
    this.rec = rec;
    rec.lang = this.code;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const said = res[0].transcript;
        if (res.isFinal) {
          // Chrome reports 0 when it computed no score; that is sent as "unknown", not as low.
          const c = res[0].confidence;
          const heard = { text: said, confidence: c > 0 ? c : null };
          const why = rejectHeard(heard, this.prompt);
          if (why) { this.onIgnored(why, heard); this.onInterim(''); continue; }
          return this.settle(heard);
        }
        interim += said;
      }
      if (!interim) return;
      this.onInterim(interim);
      this.rearm();
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      this.settle({ error: e.error });
    };
    // Chrome stops on its own after a pause: open again until the turn is settled.
    rec.onend = () => {
      if (this.done) return;
      try { this.open(); } catch (err) { this.settle({ error: err.message }); }
    };
    rec.start();
  }

  settle(r) {
    if (this.done) return;
    this.done = true;
    clearTimeout(this.timer);
    try { this.rec.abort(); } catch { /* already stopped */ }
    this.outcome = r;
    if (this.waiter) this.waiter(r);
  }

  // The silence clock starts when listening starts, and restarts while the patient talks.
  result(silenceMs) {
    this.silenceMs = silenceMs;
    if (this.outcome) return Promise.resolve(this.outcome);
    return new Promise((resolve) => { this.waiter = resolve; this.rearm(); });
  }

  rearm() {
    if (!this.waiter) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.settle({ silence: true }), this.silenceMs);
  }

  abort() { this.settle({ aborted: true }); }
}

function liveVoice() {
  let hearing = null;
  let audio = null;
  let stopAudio = () => {};
  const playSrc = (src, onStart) => new Promise((resolve, reject) => {
    const a = new Audio(src);
    audio = a;
    let done = false;
    let guard = setTimeout(() => finish(), 20000);
    const finish = (err) => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      if (audio === a) audio = null;
      stopAudio = () => {};
      if (err) reject(err); else resolve();
    };
    stopAudio = () => { try { a.pause(); } catch { /* ignore */ } finish(); };
    a.onplaying = () => { if (onStart) onStart(); };
    a.onloadedmetadata = () => {
      if (Number.isFinite(a.duration) && a.duration > 0) {
        clearTimeout(guard);
        guard = setTimeout(() => finish(), Math.ceil(a.duration * 1000) + 1500);
      }
    };
    a.onended = () => finish();
    a.onerror = () => finish(new Error('the voice could not play'));
    a.play().catch((err) => finish(err));
  });

  const self = {
    mode: 'browser',
    interrupted: false,
    async start() {
      if (!Recognition()) throw new Error('this browser has no speech recognition');
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      s.getTracks().forEach((t) => t.stop());
    },
    // o.first marks the first line of a turn.
    async play(line, o = {}) {
      if (o.first) {
        self.interrupted = false;
        if (hearing) { hearing.abort(); hearing = null; }
      }
      const clip = liveClip(line, o.clips);
      if (clip) {
        try { await playSrc(clip, o.onStart); return 'file'; } catch { /* spoken by the browser instead */ }
      }
      if (self.interrupted) return 'text';
      if (o.onStart) o.onStart();
      return voice.speakLine(line, o.speechCode);
    },
    // Opens the microphone a moment after the last line ended.
    async listen(o = {}) {
      await wait(navigator.webdriver ? 30 : LISTEN_DELAY_MS);
      if (o.cancelled && o.cancelled()) return { aborted: true };
      const h = new Hearing(o.speechCode, { onInterim: o.onInterim, prompt: o.prompt, onIgnored: o.onIgnored });
      hearing = h;
      const r = await h.result(o.silenceMs || 8000);
      if (hearing === h) hearing = null;
      return r;
    },
    stop() {
      self.interrupted = true;
      stopAudio();
      voice.stopSpeaking();
      if (audio) { try { audio.pause(); } catch { /* ignore */ } audio = null; }
      if (hearing) { hearing.abort(); hearing = null; }
    },
    end() { self.stop(); },
  };
  return self;
}

// The voice for one call. Live voice falls back to the simulated voice on any error.
export function createVoice(mode, { onFallback } = {}) {
  const sim = simulatedVoice();
  if (mode !== 'browser') return sim;
  return withFallback(liveVoice(), sim, onFallback);
}
