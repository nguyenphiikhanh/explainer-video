#!/usr/bin/env node
/**
 * explainer-video · core/audio/mix-master.mjs
 * Pure-Node.js Broadcast Audio Mixer & -14 LUFS Loudness Master (zero Python/NumPy/SciPy):
 * 1. Synthesizes frame-accurate Foley SFX from timeline events (`[{t, sfx, gain, pan}]`).
 * 2. Generates procedural ambient BGM underscore.
 * 3. Sidechain-ducks BGM smoothly (-9 dB) whenever narrator voice is active (O(N) sliding window).
 * 4. Normalizes final master to YouTube broadcast standard (-14 LUFS, -1.5 dBTP) via FFmpeg `loudnorm`.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SR, synthBgm, synthSfx, writeWavStereo, readWavPcm } from "./synth-audio.mjs";
import { resolveFfmpegBin } from "../render/ffmpeg.mjs";

/**
 * Loads an audio file as 48 kHz stereo Float64Arrays.
 * Fast path: native zero-spawn RIFF/WAVE reader for 48 kHz PCM16/F32 WAVs (e.g. VieNeu-TTS output).
 * Fallback: FFmpeg transcode for MP3, M4A, 24 kHz Nano WAVs, etc.
 */
export function loadAudioStereo48k(audioPath) {
  try {
    const parsed = readWavPcm(audioPath);
    if (parsed && parsed.sampleRate === SR) {
      return { left: parsed.left, right: parsed.right, frames: parsed.frames };
    }
  } catch {
    // Fall through to FFmpeg conversion
  }

  const tmpWav = path.join(os.tmpdir(), `explainer-norm-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
  try {
    execFileSync(resolveFfmpegBin(), ["-y", "-i", audioPath, "-ar", String(SR), "-ac", "2", "-c:a", "pcm_s16le", tmpWav], {
      stdio: "ignore",
    });
    const parsed = readWavPcm(tmpWav);
    if (!parsed) throw new Error(`Failed to decode normalized WAV from ${audioPath}`);
    return { left: parsed.left, right: parsed.right, frames: parsed.frames };
  } finally {
    fs.rmSync(tmpWav, { force: true });
  }
}

/**
 * O(N) moving average equivalent to numpy.convolve(arr, ones(win)/win, mode="same").
 */
function movingAverageSame(arr, win) {
  const n = arr.length;
  const out = new Float64Array(n);
  if (n === 0) return out;
  const k = Math.max(1, Math.trunc(win));
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + arr[i];

  const half = Math.floor(k / 2);
  const invK = 1.0 / k;
  for (let i = 0; i < n; i++) {
    let lo = i - half;
    let hi = lo + k;
    if (lo < 0) lo = 0;
    if (hi > n) hi = n;
    out[i] = (prefix[hi] - prefix[lo]) * invK;
  }
  return out;
}

export function computeDuckingEnvelope(voiceLeft, voiceRight, totalN, duckDb = -9.0) {
  const env = new Float64Array(totalN);
  env.fill(1.0);
  if (!voiceLeft || voiceLeft.length === 0) return env;

  const vlen = Math.min(voiceLeft.length, totalN);
  const monoAbs = new Float64Array(vlen);
  for (let i = 0; i < vlen; i++) {
    const al = Math.abs(voiceLeft[i]);
    const ar = Math.abs(voiceRight[i]);
    monoAbs[i] = al > ar ? al : ar;
  }

  // Smooth RMS-like detector (120 ms window)
  const level = movingAverageSame(monoAbs, Math.max(1, Math.trunc(0.12 * SR)));
  const active = new Float64Array(vlen);
  for (let i = 0; i < vlen; i++) {
    active[i] = level[i] > 0.015 ? 1.0 : 0.0;
  }

  // Smooth attack/release envelope (220 ms)
  const smooth = movingAverageSame(active, Math.max(1, Math.trunc(0.22 * SR)));
  const duckGain = Math.pow(10.0, duckDb / 20.0);
  const range = 1.0 - duckGain;
  for (let i = 0; i < vlen; i++) {
    let d = smooth[i] * 1.25;
    if (d > 1.0) d = 1.0;
    else if (d < 0.0) d = 0.0;
    env[i] = 1.0 - d * range;
  }
  return env;
}

export function buildMasterMix({
  duration = 12.0,
  outWav,
  bgmStyle = "editorial_pulse",
  bgmGain = 0.28,
  events = [],
  voicePath = null,
  voiceOffset = 0.25,
  loudnorm = true,
} = {}) {
  if (!outWav) throw new Error("buildMasterMix requires outWav");

  let targetDuration = Number(duration) || 12.0;
  let voice = null;
  if (voicePath && fs.existsSync(voicePath)) {
    voice = loadAudioStereo48k(voicePath);
    const voiceEnd = voiceOffset + voice.frames / SR + 0.6;
    if (voiceEnd > targetDuration) targetDuration = voiceEnd;
  }

  const totalN = Math.max(1, Math.trunc(targetDuration * SR));
  const masterL = new Float64Array(totalN);
  const masterR = new Float64Array(totalN);

  // 1. Procedural BGM + sidechain ducking
  if (bgmStyle && bgmStyle !== "none") {
    const bgm = synthBgm(bgmStyle, targetDuration);
    const copyBgmN = Math.min(bgm.frames, totalN);

    if (voice) {
      const shiftedL = new Float64Array(totalN);
      const shiftedR = new Float64Array(totalN);
      const vStart = Math.max(0, Math.trunc(voiceOffset * SR));
      const vCopy = Math.min(voice.frames, totalN - vStart);
      for (let i = 0; i < vCopy; i++) {
        shiftedL[vStart + i] = voice.left[i];
        shiftedR[vStart + i] = voice.right[i];
      }
      const duck = computeDuckingEnvelope(shiftedL, shiftedR, totalN, -9.0);
      for (let i = 0; i < copyBgmN; i++) {
        const g = bgmGain * duck[i];
        masterL[i] += bgm.left[i] * g + shiftedL[i] * 0.95;
        masterR[i] += bgm.right[i] * g + shiftedR[i] * 0.95;
      }
      for (let i = copyBgmN; i < totalN; i++) {
        masterL[i] += shiftedL[i] * 0.95;
        masterR[i] += shiftedR[i] * 0.95;
      }
    } else {
      for (let i = 0; i < copyBgmN; i++) {
        masterL[i] += bgm.left[i] * bgmGain;
        masterR[i] += bgm.right[i] * bgmGain;
      }
    }
  } else if (voice) {
    const vStart = Math.max(0, Math.trunc(voiceOffset * SR));
    const vCopy = Math.min(voice.frames, totalN - vStart);
    for (let i = 0; i < vCopy; i++) {
      masterL[vStart + i] += voice.left[i] * 0.95;
      masterR[vStart + i] += voice.right[i] * 0.95;
    }
  }

  // 2. Frame-accurate Foley SFX placement
  let placedSfx = 0;
  const evList = Array.isArray(events) ? events : [];
  for (let idx = 0; idx < evList.length; idx++) {
    const ev = evList[idx];
    if (!ev) continue;
    const sfxName = ev.sfx || ev.type;
    if (!sfxName) continue;
    const t = Number(ev.t || 0);
    const gain = ev.gain !== undefined ? Number(ev.gain) : 0.72;
    const pan = ev.pan !== undefined ? Number(ev.pan) : 0.0;
    const clip = synthSfx(sfxName, 100 + idx * 17, pan);
    const st = Math.max(0, Math.trunc(t * SR));
    const copyN = Math.min(clip.frames, totalN - st);
    if (copyN > 0) {
      for (let i = 0; i < copyN; i++) {
        masterL[st + i] += clip.left[i] * gain;
        masterR[st + i] += clip.right[i] * gain;
      }
      placedSfx++;
    }
  }

  // Peak safety before FFmpeg EBU R128 / YouTube -14 LUFS loudnorm
  let peak = 0.0;
  for (let i = 0; i < totalN; i++) {
    const al = Math.abs(masterL[i]);
    const ar = Math.abs(masterR[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  if (peak > 0.96) {
    const scale = 0.92 / peak;
    for (let i = 0; i < totalN; i++) {
      masterL[i] *= scale;
      masterR[i] *= scale;
    }
  }

  const absOut = path.resolve(outWav);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  if (!loudnorm) {
    writeWavStereo(absOut, { left: masterL, right: masterR }, SR);
  } else {
    const preWav = path.join(os.tmpdir(), `explainer-premix-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
    try {
      writeWavStereo(preWav, { left: masterL, right: masterR }, SR);
      execFileSync(
        resolveFfmpegBin(),
        ["-y", "-i", preWav, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", String(SR), "-ac", "2", absOut],
        { stdio: "ignore" }
      );
    } finally {
      fs.rmSync(preWav, { force: true });
    }
  }

  return {
    ok: true,
    duration: Number(targetDuration.toFixed(3)),
    bgm: bgmStyle,
    sfxCount: placedSfx,
    hasVoice: voice !== null,
    out: outWav,
  };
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
    console.log(`Usage: node core/audio/mix-master.mjs --out <mix.wav> [options]
Options:
  --duration <sec>         Target duration in seconds (default: 12.0)
  --bgm <style|none>       BGM style or 'none' (default: editorial_pulse)
  --bgm-gain <float>       BGM gain before ducking (default: 0.28)
  --events-json <file|str> JSON file or inline JSON array of [{t, sfx, gain, pan}]
  --voice <path>           Optional voiceover WAV/MP3 path
  --voice-offset <sec>     Voice start offset in seconds (default: 0.25)
  --no-loudnorm            Skip FFmpeg -14 LUFS loudnorm pass`);
    process.exit(0);
  }
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };

  let events = [];
  const evRaw = getOpt("--events-json");
  if (evRaw) {
    const parsed = fs.existsSync(evRaw) ? JSON.parse(fs.readFileSync(evRaw, "utf-8")) : JSON.parse(evRaw);
    events = Array.isArray(parsed) ? parsed : parsed.events || [];
  }

  const res = buildMasterMix({
    duration: Number(getOpt("--duration", "12.0")),
    bgmStyle: getOpt("--bgm", "editorial_pulse"),
    bgmGain: Number(getOpt("--bgm-gain", "0.28")),
    events,
    voicePath: getOpt("--voice"),
    voiceOffset: Number(getOpt("--voice-offset", "0.25")),
    loudnorm: !args.includes("--no-loudnorm"),
    outWav: getOpt("--out"),
  });
  console.log(JSON.stringify(res));
}
