#!/usr/bin/env node
/**
 * explainer-video · core/audio/synth-audio.mjs
 * 100% Pure-Node.js Procedural Foley SFX & Ambient Musical Score Synthesizer (MIT).
 * Zero Python, zero NumPy/SciPy, zero sample packs — generates 48kHz stereo WAVs via Float64Array DSP.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SR = 48000;

export const SFX_NAMES = [
  "whoosh",
  "pop",
  "click",
  "keystroke",
  "marker",
  "riser",
  "sub_drop",
  "chime",
  "radar_ping",
  "paper_flip",
  "data_tick",
  "glitch",
  "shutter",
  "stamp",
];

export const CHORD_PROGRESSIONS = {
  editorial_pulse: [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 349.23],
    [196.0, 246.94, 293.66, 392.0],
    [164.81, 196.0, 246.94, 329.63],
  ],
  minimal_pad: [
    [130.81, 196.0, 246.94, 293.66],
    [110.0, 164.81, 220.0, 261.63],
  ],
  cyber_grid: [
    [110.0, 164.81, 220.0, 246.94],
    [87.31, 130.81, 174.61, 220.0],
    [98.0, 146.83, 196.0, 246.94],
  ],
  docu_drone: [
    [73.42, 110.0, 146.83, 220.0],
    [65.41, 98.0, 146.83, 196.0],
  ],
  bento_warm: [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
  ],
  finance_drive: [
    [146.83, 220.0, 293.66, 349.23],
    [130.81, 196.0, 261.63, 329.63],
    [116.54, 174.61, 233.08, 293.66],
    [130.81, 196.0, 261.63, 329.63],
  ],
};

export const BGM_STYLES = Object.keys(CHORD_PROGRESSIONS);

// ---------------------------------------------------------------------------
// Deterministic PRNG (Mulberry32 + Box-Muller Gaussian)
// ---------------------------------------------------------------------------

function createSeededRng(seed = 42) {
  let state = (seed >>> 0) || 1;
  let spare = null;
  const nextUniform = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    standardNormal() {
      if (spare !== null) {
        const v = spare;
        spare = null;
        return v;
      }
      let u1 = nextUniform();
      if (u1 < 1e-12) u1 = 1e-12;
      const u2 = nextUniform();
      const mag = Math.sqrt(-2.0 * Math.log(u1));
      const theta = 2.0 * Math.PI * u2;
      spare = mag * Math.sin(theta);
      return mag * Math.cos(theta);
    },
    gaussianArray(n) {
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) out[i] = this.standardNormal();
      return out;
    },
  };
}

// ---------------------------------------------------------------------------
// Exact Butterworth IIR Filters (Cascaded Biquad / SOS via Bilinear Transform)
// Matches scipy.signal.butter(order, wn, btype) + lfilter
// ---------------------------------------------------------------------------

function cAdd(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}
function cSub(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}
function cMul(a, b) {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cDiv(a, b) {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}
function cSqrt(z) {
  const r = Math.hypot(z[0], z[1]);
  const a = Math.atan2(z[1], z[0]) * 0.5;
  const sr = Math.sqrt(r);
  return [sr * Math.cos(a), sr * Math.sin(a)];
}
function cAbs(z) {
  return Math.hypot(z[0], z[1]);
}

function designButterLowpass2(cutoffHz, sampleRate = SR) {
  const k = Math.tan((Math.PI * cutoffHz) / sampleRate);
  const k2 = k * k;
  const norm = 1.0 / (1.0 + Math.SQRT2 * k + k2);
  const b0 = k2 * norm;
  const b1 = 2.0 * b0;
  const b2 = b0;
  const a1 = 2.0 * (k2 - 1.0) * norm;
  const a2 = (1.0 - Math.SQRT2 * k + k2) * norm;
  return [{ b0, b1, b2, a1, a2 }];
}

function designButterBandpass(order, lowHz, highHz, sampleRate = SR) {
  const w1 = lowHz / (sampleRate * 0.5);
  const w2 = highHz / (sampleRate * 0.5);
  const om1 = 2.0 * Math.tan((Math.PI * w1) * 0.5);
  const om2 = 2.0 * Math.tan((Math.PI * w2) * 0.5);
  const bw = om2 - om1;
  const w0Sq = om1 * om2;
  const w0 = Math.sqrt(w0Sq);

  const sections = [];
  const halfPairs = Math.floor(order / 2);

  const bilinear = (s) => cDiv(cAdd([2.0, 0.0], s), cSub([2.0, 0.0], s));

  // Complex conjugate prototype pole pairs -> 2 conjugate digital biquads each
  for (let k = 0; k < halfPairs; k++) {
    const theta = (Math.PI * (2 * k + order + 1)) / (2 * order);
    const p = [Math.cos(theta), Math.sin(theta)];
    const bpHalf = [0.5 * bw * p[0], 0.5 * bw * p[1]];
    const disc = cSqrt(cSub(cMul(bpHalf, bpHalf), [w0Sq, 0.0]));
    const s1 = cAdd(bpHalf, disc);
    const s2 = cSub(bpHalf, disc);

    for (const s of [s1, s2]) {
      const zp = bilinear(s);
      sections.push({
        b0: 1.0,
        b1: 0.0,
        b2: -1.0,
        a1: -2.0 * zp[0],
        a2: zp[0] * zp[0] + zp[1] * zp[1],
      });
    }
  }

  // Odd order has one real prototype pole at p = -1 -> splits into 2 BP poles (real or conjugate)
  if (order % 2 === 1) {
    const halfBw = -0.5 * bw;
    const discVal = halfBw * halfBw - w0Sq;
    if (discVal >= 0) {
      const sq = Math.sqrt(discVal);
      const z1 = (2.0 + (halfBw + sq)) / (2.0 - (halfBw + sq));
      const z2 = (2.0 + (halfBw - sq)) / (2.0 - (halfBw - sq));
      sections.push({
        b0: 1.0,
        b1: 0.0,
        b2: -1.0,
        a1: -(z1 + z2),
        a2: z1 * z2,
      });
    } else {
      const sq = Math.sqrt(-discVal);
      const zp = bilinear([halfBw, sq]);
      sections.push({
        b0: 1.0,
        b1: 0.0,
        b2: -1.0,
        a1: -2.0 * zp[0],
        a2: zp[0] * zp[0] + zp[1] * zp[1],
      });
    }
  }

  // Normalize exact unity gain at digital center frequency theta0 = 2 * atan(w0 / 2)
  const theta0 = 2.0 * Math.atan(w0 * 0.5);
  const zm1 = [Math.cos(-theta0), Math.sin(-theta0)];
  const zm2 = [Math.cos(-2.0 * theta0), Math.sin(-2.0 * theta0)];
  let totalGain = 1.0;
  for (const s of sections) {
    const num = cAdd([s.b0, 0.0], cAdd(cMul([s.b1, 0.0], zm1), cMul([s.b2, 0.0], zm2)));
    const den = cAdd([1.0, 0.0], cAdd(cMul([s.a1, 0.0], zm1), cMul([s.a2, 0.0], zm2)));
    totalGain *= cAbs(num) / cAbs(den);
  }
  const perSecScale = Math.pow(1.0 / totalGain, 1.0 / sections.length);
  for (const s of sections) {
    s.b0 *= perSecScale;
    s.b1 *= perSecScale;
    s.b2 *= perSecScale;
  }
  return sections;
}

function applySosFilter(input, sections) {
  let buf = Float64Array.from(input);
  const n = buf.length;
  for (const { b0, b1, b2, a1, a2 } of sections) {
    let z1 = 0.0;
    let z2 = 0.0;
    for (let i = 0; i < n; i++) {
      const x = buf[i];
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      buf[i] = y;
    }
  }
  return buf;
}

// ---------------------------------------------------------------------------
// DSP Helpers
// ---------------------------------------------------------------------------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function softClip(x, drive = 1.0) {
  return Math.tanh(x * drive);
}

function adsrEnv(n, attack, decay, sustain, release) {
  let a = Math.max(1, Math.trunc(attack * SR));
  let d = Math.max(1, Math.trunc(decay * SR));
  let r = Math.max(1, Math.trunc(release * SR));
  let sLen = Math.max(0, n - a - d - r);
  if (a + d + r > n) {
    const scale = n / (a + d + r);
    a = Math.max(1, Math.trunc(a * scale));
    d = Math.max(1, Math.trunc(d * scale));
    r = Math.max(1, n - a - d);
    sLen = 0;
  }
  const env = new Float64Array(n);
  let idx = 0;
  for (let i = 0; i < a && idx < n; i++, idx++) {
    env[idx] = i / a;
  }
  for (let i = 0; i < d && idx < n; i++, idx++) {
    env[idx] = 1.0 + (sustain - 1.0) * (i / d);
  }
  for (let i = 0; i < sLen && idx < n; i++, idx++) {
    env[idx] = sustain;
  }
  const rDen = r > 1 ? r - 1 : 1;
  for (let i = 0; i < r && idx < n; i++, idx++) {
    env[idx] = sustain * (1.0 - i / rDen);
  }
  return env;
}

function stereoPan(mono, pan = 0.0, scale = 1.0) {
  const angle = (clamp(pan, -1.0, 1.0) + 1.0) * (Math.PI / 4.0);
  const gL = Math.cos(angle) * scale;
  const gR = Math.sin(angle) * scale;
  const n = mono.length;
  const left = new Float64Array(n);
  const right = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    left[i] = mono[i] * gL;
    right[i] = mono[i] * gR;
  }
  return { left, right, frames: n };
}

// ---------------------------------------------------------------------------
// 14 Studio Foley Sound Effects
// ---------------------------------------------------------------------------

export function synthSfx(kind, seed = 42, pan = 0.0) {
  const rng = createSeededRng(seed);
  const k = String(kind || "stamp").toLowerCase().trim();

  if (k === "whoosh") {
    const n = Math.trunc(0.36 * SR);
    const noise = rng.gaussianArray(n);
    const swept = applySosFilter(noise, designButterBandpass(3, 220, 2600));
    const left = new Float64Array(n);
    const right = new Float64Array(n);
    const den = Math.max(1, n - 1);
    for (let i = 0; i < n; i++) {
      const t = i / den;
      const env = Math.pow(Math.sin(Math.PI * t), 1.8) * 0.34;
      const panL = 1.0 + (0.45 - 1.0) * t;
      const panR = 0.45 + (1.0 - 0.45) * t;
      left[i] = swept[i] * env * panL;
      right[i] = swept[i] * env * panR;
    }
    return { left, right, frames: n };
  }

  if (k === "pop") {
    const n = Math.trunc(0.11 * SR);
    const sig = new Float64Array(n);
    let phase = 0.0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const freq = 160.0 + 460.0 * Math.exp(-t * 42.0);
      phase += (2.0 * Math.PI * freq) / SR;
      sig[i] = Math.sin(phase) * Math.exp(-t * 32.0);
    }
    return stereoPan(sig, pan, 0.42);
  }

  if (k === "click" || k === "ui_click") {
    const n = Math.trunc(0.045 * SR);
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      sig[i] = (Math.sin(2.0 * Math.PI * 1850.0 * t) * 0.65 + Math.sin(2.0 * Math.PI * 3400.0 * t) * 0.35) * Math.exp(-t * 130.0);
    }
    return stereoPan(sig, pan, 0.35);
  }

  if (k === "keystroke" || k === "typewriter") {
    const n = Math.trunc(0.055 * SR);
    const burst = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      burst[i] = rng.standardNormal() * Math.exp(-t * 170.0);
    }
    const filtered = applySosFilter(burst, designButterBandpass(2, 900, 5500));
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      sig[i] = filtered[i] + Math.sin(2.0 * Math.PI * 920.0 * t) * Math.exp(-t * 140.0) * 0.3;
    }
    return stereoPan(sig, pan, 0.32);
  }

  if (k === "marker" || k === "highlighter") {
    const n = Math.trunc(0.28 * SR);
    const noise = rng.gaussianArray(n);
    const filtered = applySosFilter(noise, designButterBandpass(2, 1600, 6200));
    const sig = new Float64Array(n);
    const den = Math.max(1, n - 1);
    for (let i = 0; i < n; i++) {
      const t = i / den;
      sig[i] = filtered[i] * Math.pow(Math.sin(Math.PI * t), 0.7);
    }
    return stereoPan(sig, pan, 0.18);
  }

  if (k === "riser") {
    const n = Math.trunc(0.85 * SR);
    const noise = rng.gaussianArray(n);
    const filtered = applySosFilter(noise, designButterBandpass(2, 400, 4500));
    const sig = new Float64Array(n);
    const den = Math.max(1, n - 1);
    let phase = 0.0;
    for (let i = 0; i < n; i++) {
      const t = i / den;
      const freq = 140.0 * Math.pow(4.2, Math.pow(t, 1.7));
      phase += (2.0 * Math.PI * freq) / SR;
      const shimmer = filtered[i] * Math.pow(t, 2.2) * 0.35;
      const tail = Math.pow(1.0 - t, 0.12);
      sig[i] = (Math.sin(phase) * 0.55 + shimmer) * Math.pow(t, 1.6) * tail;
    }
    return stereoPan(sig, pan, 0.32);
  }

  if (k === "sub_drop" || k === "impact" || k === "stomp") {
    const n = Math.trunc(0.58 * SR);
    const sig = new Float64Array(n);
    let phase = 0.0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const freq = 44.0 + 125.0 * Math.exp(-t * 19.0);
      phase += (2.0 * Math.PI * freq) / SR;
      const punch = rng.standardNormal() * Math.exp(-t * 85.0) * 0.25;
      sig[i] = softClip(Math.sin(phase) * Math.exp(-t * 6.2) + punch, 1.35);
    }
    return stereoPan(sig, pan, 0.48);
  }

  if (k === "chime") {
    const n = Math.trunc(0.65 * SR);
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      sig[i] =
        (Math.sin(2.0 * Math.PI * 880.0 * t) * 0.55 +
          Math.sin(2.0 * Math.PI * 1318.5 * t) * 0.3 +
          Math.sin(2.0 * Math.PI * 1760.0 * t) * 0.15) *
        Math.exp(-t * 5.8);
    }
    return stereoPan(sig, pan, 0.3);
  }

  if (k === "radar_ping") {
    const n = Math.trunc(0.52 * SR);
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      sig[i] = Math.sin(2.0 * Math.PI * 1480.0 * t) * Math.exp(-t * 7.5) * (1.0 - Math.exp(-t * 250.0));
    }
    return stereoPan(sig, pan, 0.28);
  }

  if (k === "paper_flip" || k === "paper") {
    const n = Math.trunc(0.19 * SR);
    const noise = rng.gaussianArray(n);
    const filtered = applySosFilter(noise, designButterBandpass(2, 1200, 7500));
    const sig = new Float64Array(n);
    const den = Math.max(1, n - 1);
    for (let i = 0; i < n; i++) {
      const t = i / den;
      const d = t - 0.22;
      sig[i] = filtered[i] * Math.exp(-(d * d) / 0.035);
    }
    return stereoPan(sig, pan, 0.26);
  }

  if (k === "data_tick") {
    const n = Math.trunc(0.032 * SR);
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      sig[i] = Math.sin(2.0 * Math.PI * 2450.0 * t) * Math.exp(-t * 210.0);
    }
    return stereoPan(sig, pan, 0.22);
  }

  if (k === "glitch") {
    const n = Math.trunc(0.14 * SR);
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const sq = Math.sign(Math.sin(2.0 * Math.PI * (320.0 + 900.0 * ((t * 37.0) % 1.0)) * t));
      sig[i] = sq * Math.exp(-t * 18.0);
    }
    return stereoPan(sig, pan, 0.2);
  }

  if (k === "shutter") {
    const n = Math.trunc(0.12 * SR);
    const delay = Math.trunc(0.042 * SR);
    const c1 = new Float64Array(n);
    const raw2 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      c1[i] = rng.standardNormal() * Math.exp(-t * 160.0);
      raw2[i] = rng.standardNormal() * Math.exp(-t * 180.0);
    }
    const sig = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const c2 = i >= delay ? raw2[i - delay] : 0.0;
      sig[i] = c1[i] + c2;
    }
    return stereoPan(sig, pan, 0.25);
  }

  // Default: stamp
  const n = Math.trunc(0.26 * SR);
  const sig = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const thud = Math.sin(2.0 * Math.PI * (65.0 + 180.0 * Math.exp(-t * 38.0)) * t) * Math.exp(-t * 16.0);
    const snap = rng.standardNormal() * Math.exp(-t * 95.0) * 0.45;
    sig[i] = softClip(thud + snap, 1.4);
  }
  return stereoPan(sig, pan, 0.42);
}

// ---------------------------------------------------------------------------
// 6 Procedural Ambient BGM Underscore Generators
// ---------------------------------------------------------------------------

export function synthBgm(style, duration) {
  const totalN = Math.max(1, Math.trunc(duration * SR));
  const chords = CHORD_PROGRESSIONS[style] || CHORD_PROGRESSIONS.editorial_pulse;
  const barDur = style === "minimal_pad" || style === "docu_drone" ? 4.8 : 3.2;
  const barN = Math.trunc(barDur * SR);
  const numBars = Math.ceil(totalN / barN) + 1;

  const fullLeft = new Float64Array(numBars * barN);
  const fullRight = new Float64Array(numBars * barN);
  const env = adsrEnv(barN, 0.45, 0.4, 0.78, 0.55);
  const hasPulse =
    style === "editorial_pulse" ||
    style === "cyber_grid" ||
    style === "finance_drive" ||
    style === "bento_warm";

  for (let bIdx = 0; bIdx < numBars; bIdx++) {
    const chord = chords[bIdx % chords.length];
    const start = bIdx * barN;
    const padL = new Float64Array(barN);
    const padR = new Float64Array(barN);
    const voiceGain = 0.28 / chord.length;

    for (let c = 0; c < chord.length; c++) {
      const freq = chord[c];
      const detune = c % 2 === 0 ? 1.0025 : 0.9975;
      const wL = (2.0 * Math.PI * freq) / SR;
      const wR = (2.0 * Math.PI * (freq * detune)) / SR;
      for (let i = 0; i < barN; i++) {
        padL[i] += Math.sin(wL * i) * voiceGain;
        padR[i] += Math.sin(wR * i + 0.35) * voiceGain;
      }
    }

    if (hasPulse) {
      const stepDur = barDur / 8.0;
      for (let sIdx = 0; sIdx < 8; sIdx++) {
        const st = Math.trunc(sIdx * stepDur * SR);
        const plen = Math.min(Math.trunc(stepDur * 0.85 * SR), barN - st);
        if (plen <= 0) continue;
        const arpF = chord[sIdx % chord.length] * 2.0;
        const wArp = (2.0 * Math.PI * arpF) / SR;
        const decayPerSample = -9.5 / SR;
        const gL = sIdx % 2 === 0 ? 1.0 : 0.6;
        const gR = sIdx % 2 === 0 ? 0.6 : 1.0;
        for (let i = 0; i < plen; i++) {
          const pluck = Math.sin(wArp * i) * Math.exp(decayPerSample * i) * 0.085;
          padL[st + i] += pluck * gL;
          padR[st + i] += pluck * gR;
        }
      }
    }

    for (let i = 0; i < barN; i++) {
      fullLeft[start + i] += padL[i] * env[i];
      fullRight[start + i] += padR[i] * env[i];
    }
  }

  // Warm lowpass filter (2200 Hz) so BGM never clashes with narrator voice frequencies
  const lpSos = designButterLowpass2(2200, SR);
  const left = applySosFilter(fullLeft.subarray(0, totalN), lpSos);
  const right = applySosFilter(fullRight.subarray(0, totalN), lpSos);

  // Smooth fade-in and fade-out + 0.45 gain
  const fadeIn = Math.min(Math.trunc(0.6 * SR), Math.floor(totalN / 4));
  const fadeOut = Math.min(Math.trunc(1.1 * SR), Math.floor(totalN / 3));
  if (fadeIn > 1) {
    const den = fadeIn - 1;
    for (let i = 0; i < fadeIn; i++) {
      const r = i / den;
      left[i] *= r;
      right[i] *= r;
    }
  }
  if (fadeOut > 1) {
    const den = fadeOut - 1;
    const base = totalN - fadeOut;
    for (let i = 0; i < fadeOut; i++) {
      const r = 1.0 - i / den;
      left[base + i] *= r;
      right[base + i] *= r;
    }
  }
  for (let i = 0; i < totalN; i++) {
    left[i] *= 0.45;
    right[i] *= 0.45;
  }

  return { left, right, frames: totalN };
}

// ---------------------------------------------------------------------------
// Native RIFF/WAVE PCM16 Reader & Writer (Zero External Dependencies)
// ---------------------------------------------------------------------------

export function writeWavStereo(outPath, { left, right }, sampleRate = SR) {
  const frames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = frames * blockAlign;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write("RIFF", 0, 4, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, 4, "ascii");
  buf.write("fmt ", 12, 4, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write("data", 36, 4, "ascii");
  buf.writeUInt32LE(dataSize, 40);

  let off = 44;
  for (let i = 0; i < frames; i++) {
    const l = Math.trunc(clamp(left[i], -0.99, 0.99) * 32767.0);
    const r = Math.trunc(clamp(right[i], -0.99, 0.99) * 32767.0);
    buf.writeInt16LE(l, off);
    buf.writeInt16LE(r, off + 2);
    off += 4;
  }

  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

/**
 * Parses a standard PCM16 or IEEE Float32 RIFF/WAVE buffer into normalized stereo Float64Arrays.
 * Returns null if the file is not an uncompressed PCM16/F32 WAV.
 */
export function readWavPcm(wavPath) {
  const buf = fs.readFileSync(wavPath);
  if (buf.length < 44) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }

  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  let pos = 12;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    const chunkStart = pos + 8;
    if (id === "fmt " && size >= 16 && chunkStart + 16 <= buf.length) {
      audioFormat = buf.readUInt16LE(chunkStart);
      channels = buf.readUInt16LE(chunkStart + 2);
      sampleRate = buf.readUInt32LE(chunkStart + 4);
      bitsPerSample = buf.readUInt16LE(chunkStart + 14);
    } else if (id === "data") {
      dataOffset = chunkStart;
      dataSize = Math.min(size, buf.length - chunkStart);
      break;
    }
    pos = chunkStart + size + (size & 1);
  }

  if (dataOffset < 0 || channels < 1 || channels > 2 || sampleRate <= 0) return null;

  const isPcm16 = audioFormat === 1 && bitsPerSample === 16;
  const isFloat32 = audioFormat === 3 && bitsPerSample === 32;
  if (!isPcm16 && !isFloat32) return null;

  const bytesPerSample = bitsPerSample / 8;
  const frameBytes = bytesPerSample * channels;
  const frames = Math.floor(dataSize / frameBytes);
  const left = new Float64Array(frames);
  const right = new Float64Array(frames);

  let off = dataOffset;
  if (isPcm16) {
    if (channels === 1) {
      for (let i = 0; i < frames; i++, off += 2) {
        const s = buf.readInt16LE(off) / 32768.0;
        left[i] = s;
        right[i] = s;
      }
    } else {
      for (let i = 0; i < frames; i++, off += 4) {
        left[i] = buf.readInt16LE(off) / 32768.0;
        right[i] = buf.readInt16LE(off + 2) / 32768.0;
      }
    }
  } else {
    if (channels === 1) {
      for (let i = 0; i < frames; i++, off += 4) {
        const s = buf.readFloatLE(off);
        left[i] = s;
        right[i] = s;
      }
    } else {
      for (let i = 0; i < frames; i++, off += 8) {
        left[i] = buf.readFloatLE(off);
        right[i] = buf.readFloatLE(off + 4);
      }
    }
  }

  return { sampleRate, channels, frames, left, right };
}

// ---------------------------------------------------------------------------
// Direct CLI Entrypoint
// ---------------------------------------------------------------------------

function isDirectRun() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
  } catch {
    return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
  }
}

if (isDirectRun()) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help") || args.includes("-h")) {
    console.log(`Usage: node core/audio/synth-audio.mjs (--sfx <name> | --bgm <style> [--duration 12]) --out <out.wav>
SFX: ${SFX_NAMES.join(", ")}
BGM: ${BGM_STYLES.join(", ")}`);
    process.exit(0);
  }
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };
  const sfx = getOpt("--sfx");
  const bgm = getOpt("--bgm");
  const duration = Number(getOpt("--duration", "12.0"));
  const out = getOpt("--out");
  if (!out) {
    console.error("Missing --out <path.wav>");
    process.exit(1);
  }
  let audio;
  if (sfx) audio = synthSfx(sfx);
  else if (bgm) audio = synthBgm(bgm, duration);
  else {
    console.error("Specify either --sfx or --bgm");
    process.exit(1);
  }
  writeWavStereo(out, audio, SR);
  console.log(JSON.stringify({ ok: true, out, frames: audio.frames, sr: SR }));
}
