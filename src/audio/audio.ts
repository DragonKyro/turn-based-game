// Procedural audio with WebAudio: no files to download. SFX are tiny synth recipes; music is
// a light lookahead sequencer (a handful of oscillators at a time). Everything starts on the
// first user gesture (browsers block audio before that).
import type { FactionId } from '@/game/types';
import { useOptions } from '@/store/options';

export type Sfx =
  | 'rifle' | 'mg' | 'cannon' | 'heavyCannon' | 'missile' | 'flak' | 'bomb' | 'torpedo' | 'explosion' | 'hit' | 'crit' | 'rotor' | 'jet' | 'capture'
  | 'march' | 'fly' | 'sail' | 'engine' | 'alert' | 'build' | 'power' | 'turn' | 'click' | 'select' | 'error' | 'victory' | 'defeat';

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  sfxGain = ctx.createGain();
  musicGain = ctx.createGain();
  sfxGain.connect(ctx.destination);
  musicGain.connect(ctx.destination);
  applyVolumes();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let x = 22222;
  for (let i = 0; i < d.length; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    d[i] = (x / 2147483648 - 1) * 0.9;
  }
  return ctx;
}

export function applyVolumes() {
  const o = useOptions.getState();
  if (sfxGain) sfxGain.gain.value = o.sfxVolume * 0.6;
  if (musicGain) musicGain.gain.value = o.musicVolume * 0.32;
}
useOptions.subscribe(applyVolumes);

/** Call from any user gesture; safe to call repeatedly. */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') void c.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number, dest?: AudioNode) {
  const c = ctx!;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest ?? sfxGain!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, at = 0, filter = 1800, q = 0.7, type: BiquadFilterType = 'lowpass', dest?: AudioNode) {
  const c = ctx!;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = filter;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest ?? sfxGain!);
  src.start(t, (t * 7.3) % 0.5);
  src.stop(t + dur + 0.02);
}

const lastPlayed = new Map<Sfx, number>();

export function sfx(name: Sfx) {
  const c = ensure();
  if (!c || c.state !== 'running' || useOptions.getState().sfxVolume <= 0) return;
  // Rate-limit identical sounds (bursts of shots) to keep it clean and cheap.
  const now = c.currentTime;
  if ((lastPlayed.get(name) ?? -1) > now - 0.035) return;
  lastPlayed.set(name, now);
  switch (name) {
    case 'rifle':
      noise(0.09, 0.5, 0, 2600, 1, 'bandpass');
      tone(180, 0.05, 'square', 0.08);
      break;
    case 'mg':
      for (let i = 0; i < 4; i++) noise(0.05, 0.38, i * 0.06, 3000, 1.2, 'bandpass');
      break;
    case 'cannon':
      noise(0.35, 0.8, 0, 700);
      tone(110, 0.25, 'triangle', 0.35, 0, 45);
      break;
    case 'heavyCannon':
      noise(0.55, 0.9, 0, 500);
      tone(80, 0.4, 'triangle', 0.45, 0, 32);
      break;
    case 'missile':
      noise(0.5, 0.35, 0, 1400, 2, 'bandpass');
      tone(600, 0.45, 'sawtooth', 0.05, 0, 1800);
      break;
    case 'flak':
      for (let i = 0; i < 3; i++) noise(0.08, 0.5, i * 0.09, 1600, 1, 'bandpass');
      break;
    case 'bomb':
      tone(900, 0.5, 'sine', 0.06, 0, 200);
      noise(0.6, 0.9, 0.45, 400);
      break;
    case 'torpedo':
      noise(0.6, 0.25, 0, 500, 3, 'bandpass');
      tone(140, 0.6, 'sine', 0.12, 0.1, 70);
      break;
    case 'explosion':
      noise(0.7, 0.9, 0, 520);
      tone(70, 0.5, 'triangle', 0.4, 0, 30);
      break;
    case 'hit':
      noise(0.12, 0.45, 0, 1800);
      break;
    case 'crit':
      tone(880, 0.12, 'square', 0.12);
      tone(1320, 0.18, 'square', 0.1, 0.07);
      noise(0.2, 0.5, 0, 2200);
      break;
    case 'rotor':
      for (let i = 0; i < 5; i++) noise(0.05, 0.25, i * 0.07, 300);
      break;
    case 'jet':
      noise(0.8, 0.3, 0, 2400, 0.5, 'highpass');
      break;
    case 'capture':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.1, i * 0.07));
      break;
    case 'march':
      for (let i = 0; i < 3; i++) noise(0.04, 0.18, i * 0.1, 900);
      break;
    case 'engine':
      tone(70, 0.35, 'sawtooth', 0.06, 0, 95);
      break;
    case 'fly':
      noise(0.4, 0.14, 0, 1800, 0.6, 'highpass');
      break;
    case 'sail':
      noise(0.45, 0.16, 0, 600);
      break;
    case 'alert':
      tone(988, 0.1, 'square', 0.12);
      tone(988, 0.1, 'square', 0.12, 0.14);
      break;
    case 'build':
      tone(392, 0.08, 'square', 0.09);
      tone(587, 0.12, 'square', 0.09, 0.07);
      break;
    case 'power':
      [262, 330, 392, 523, 659].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.07, i * 0.05));
      noise(0.8, 0.3, 0.25, 1200);
      break;
    case 'turn':
      tone(659, 0.09, 'triangle', 0.12);
      tone(880, 0.14, 'triangle', 0.12, 0.08);
      break;
    case 'click':
      tone(1200, 0.03, 'square', 0.05);
      break;
    case 'select':
      tone(740, 0.05, 'square', 0.07);
      tone(990, 0.06, 'square', 0.06, 0.04);
      break;
    case 'error':
      tone(220, 0.14, 'square', 0.08);
      break;
    case 'victory':
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.25, 'square', 0.1, i * 0.13));
      break;
    case 'defeat':
      [392, 370, 349, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.12, i * 0.22));
      break;
  }
}

// ---------------------------------------------------------------- music

interface Track {
  bpm: number;
  /** Semitone offsets from root for each 8th note; null = rest. */
  lead: (number | null)[];
  bass: (number | null)[];
  root: number; // MIDI note
  drums: string; // per 8th: k = kick, s = snare, h = hat, . = rest
  leadWave: OscillatorType;
}

// Faction themes share a few motifs, re-keyed and re-voiced per nation.
const MOTIF_A = [0, null, 3, 5, 7, null, 5, 3, 2, null, 3, null, 0, null, -2, null, 0, null, 3, 5, 7, 10, 12, 10, 7, null, 5, 7, 3, null, null, null];
const MOTIF_B = [7, 7, null, 5, 3, null, 5, 7, 8, null, 7, 5, 3, null, 2, null, 0, 0, null, 3, 5, null, 7, 8, 10, null, 8, 7, 5, null, 3, null];
const BASS_A = [0, null, 0, null, -5, null, -5, null, -4, null, -4, null, -2, null, -2, null];
const BASS_B = [0, 0, null, 0, -2, -2, null, -2, -4, -4, null, -4, -5, null, -5, -7];

const TRACKS: Record<string, Track> = {
  title: { bpm: 96, lead: MOTIF_A, bass: BASS_A, root: 57, drums: 'k...s...k.k.s...', leadWave: 'triangle' },
  vardan: { bpm: 132, lead: MOTIF_A, bass: BASS_B, root: 60, drums: 'k.h.s.h.k.k.s.hh', leadWave: 'square' },
  isenmark: { bpm: 112, lead: MOTIF_B, bass: BASS_A, root: 57, drums: 'k...s...k...s..h', leadWave: 'triangle' },
  verdance: { bpm: 124, lead: MOTIF_B, bass: BASS_B, root: 62, drums: 'k.hhs.h.k.hhs.h.', leadWave: 'triangle' },
  sahrim: { bpm: 118, lead: MOTIF_A, bass: BASS_A, root: 64, drums: 'k..hs.h.k..hs.hh', leadWave: 'sawtooth' },
  corsa: { bpm: 128, lead: MOTIF_B, bass: BASS_B, root: 59, drums: 'k.h.s.hkk.h.s.h.', leadWave: 'square' },
  halcyon: { bpm: 120, lead: MOTIF_A, bass: BASS_B, root: 58, drums: 'k.h.h.h.s.h.h.h.', leadWave: 'sawtooth' },
  ashfall: { bpm: 138, lead: MOTIF_B, bass: BASS_A, root: 55, drums: 'k.k.s.h.k.kks.hh', leadWave: 'square' },
  kestrel: { bpm: 108, lead: MOTIF_A, bass: BASS_A, root: 61, drums: 'k...s.h.k.h.s...', leadWave: 'triangle' },
};

let timer: number | null = null;
let current: string | null = null;
let step = 0;
let nextAt = 0;

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export function playMusic(track: 'title' | FactionId | null) {
  if (track === current) return;
  current = track;
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  if (!track) return;
  const c = ensure();
  if (!c) return;
  step = 0;
  nextAt = c.currentTime + 0.1;
  timer = window.setInterval(schedule, 90);
}

function schedule() {
  const c = ctx;
  const tr = current ? TRACKS[current] : null;
  if (!c || !tr || c.state !== 'running') return;
  if (useOptions.getState().musicVolume <= 0) {
    nextAt = c.currentTime + 0.1;
    return;
  }
  const eighth = 60 / tr.bpm / 2;
  while (nextAt < c.currentTime + 0.25) {
    const at = nextAt - c.currentTime;
    const li = step % tr.lead.length;
    const l = tr.lead[li];
    if (l !== null) tone(midi(tr.root + 12 + l), eighth * 0.9, tr.leadWave, 0.05, at, undefined, musicGain!);
    const b = tr.bass[step % tr.bass.length];
    if (b !== null && step % 2 === 0) tone(midi(tr.root - 12 + b), eighth * 1.8, 'triangle', 0.12, at, undefined, musicGain!);
    // arpeggio pad on off-beats for movement
    if (step % 4 === 2) tone(midi(tr.root + (b ?? 0) + 7), eighth * 0.6, 'square', 0.018, at, undefined, musicGain!);
    const d = tr.drums[step % tr.drums.length];
    if (d === 'k') tone(110, 0.12, 'sine', 0.35, at, 40, musicGain!);
    else if (d === 's') noise(0.12, 0.22, at, 2400, 0.8, 'bandpass', musicGain!);
    else if (d === 'h') noise(0.03, 0.07, at, 7000, 0.7, 'highpass', musicGain!);
    step++;
    nextAt += eighth;
  }
}
