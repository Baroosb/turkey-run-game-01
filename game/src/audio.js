// audio.js — Gobble Run's sound, synthesized live with WebAudio: no audio
// files, nothing to load. A small effects bank (jump, flap, stumble, corn,
// boost, the knife whistle, the caught and escaped jingles) plus a quiet
// two-part music loop — a walking bass and a pentatonic melody — that starts
// on the first user gesture and can be muted with M or the speaker button.

const MELODY = [0, 2, 4, 7, 4, 2, 0, -1, 0, 2, 4, 9, 7, 4, 2, 0]; // scale steps over A minor pentatonic
const BASS = [0, 0, -4, -2]; // one root note per bar
const BASE_NOTE = 220; // A3

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  /** Create the context on a user gesture (browsers refuse it before). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { type = 'square', from = 0, dur = 0.12, vol = 0.16, slide = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + from;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ from = 0, dur = 0.15, vol = 0.12 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + from;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain).connect(this.master);
    src.start(t0);
  }

  jump() { this.tone(320, { slide: 260, dur: 0.14, type: 'triangle', vol: 0.2 }); }
  flap() { this.noise({ dur: 0.09, vol: 0.07 }); this.tone(520, { slide: 140, dur: 0.08, type: 'triangle', vol: 0.1 }); }
  duck() { this.noise({ dur: 0.06, vol: 0.05 }); }
  hit() { this.tone(140, { slide: -70, dur: 0.22, type: 'sawtooth', vol: 0.22 }); this.noise({ dur: 0.18, vol: 0.16 }); }
  splash() { this.noise({ dur: 0.25, vol: 0.14 }); }
  corn() { this.tone(880, { dur: 0.07, type: 'sine', vol: 0.18 }); this.tone(1320, { from: 0.06, dur: 0.1, type: 'sine', vol: 0.16 }); }
  golden() { [660, 880, 1100, 1470].forEach((f, i) => this.tone(f, { from: i * 0.07, dur: 0.12, type: 'sine', vol: 0.16 })); }
  boost() { this.tone(240, { slide: 620, dur: 0.3, type: 'triangle', vol: 0.18 }); }
  knifeThrow() { this.noise({ dur: 0.16, vol: 0.06 }); this.tone(1500, { slide: -900, dur: 0.16, type: 'sine', vol: 0.07 }); }
  spotted() { this.tone(988, { dur: 0.09, type: 'square', vol: 0.12 }); this.tone(988, { from: 0.13, dur: 0.09, type: 'square', vol: 0.12 }); }
  stageClear() { [523, 659, 784].forEach((f, i) => this.tone(f, { from: i * 0.09, dur: 0.14, type: 'triangle', vol: 0.16 })); }
  caught() { [392, 370, 349, 311].forEach((f, i) => this.tone(f, { from: i * 0.16, dur: 0.2, type: 'triangle', vol: 0.2 })); }
  escaped() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, { from: i * 0.11, dur: 0.16, type: 'triangle', vol: 0.18 })); }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const tick = () => {
      if (!this.muted) {
        const step = this.step;
        const melodyStep = MELODY[step % MELODY.length];
        const melodyFreq = BASE_NOTE * Math.pow(2, melodyStep / 12) * 2;
        this.tone(melodyFreq, { dur: 0.16, type: 'triangle', vol: 0.055 });
        if (step % 4 === 0) {
          const bassStep = BASS[(step / 4) % BASS.length];
          this.tone(BASE_NOTE * Math.pow(2, bassStep / 12) * 0.5, { dur: 0.34, type: 'sine', vol: 0.09 });
        }
      }
      this.step++;
    };
    this.musicTimer = window.setInterval(tick, 168);
  }

  stopMusic() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}
