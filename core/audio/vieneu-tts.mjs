#!/usr/bin/env node
/**
 * explainer-video · core/audio/vieneu-tts.mjs
 * Pure-Node.js Adapter for VieNeu-TTS-Rust (zero Python, 48kHz Vietnamese Neural TTS):
 * - Primary: `vieneu worker` JSON-lines daemon (loads model once for all sentences/scenes,
 *   supports 33 built-in 3-region voices, per-scene multi-speaker switching, emotion/prosody,
 *   zero-shot cloned voices, and millisecond-accurate cue/SRT alignment).
 * - Optional HTTP mode: `VIENEU_SERVER_URL` / `--server-url` (`vieneu serve` OpenAI-compatible API).
 * - Offline fallback: deterministic WPM-paced silent timing track + SRT + captions.json (zero Python/FFmpeg).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SR, writeWavStereo, readWavPcm } from "./synth-audio.mjs";
import { loadAudioStereo48k } from "./mix-master.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

export const LANG_VOICE_PRESETS = {
  vi: "hai_dang",
  "vi-roast": "adam_bua",
  roast: "adam_bua",
  "vi-female": "truc_ly",
  "vi-south": "thuy_dung",
  "vi-central": "quang_son",
};

export function vietnameseToSlug(input) {
  return String(input || "")
    .trim()
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function formatSrtTime(sec) {
  const msTotal = Math.max(0, Math.round(Number(sec || 0) * 1000));
  const hrs = Math.floor(msTotal / 3600000);
  let rem = msTotal % 3600000;
  const mins = Math.floor(rem / 60000);
  rem %= 60000;
  const secs = Math.floor(rem / 1000);
  const ms = rem % 1000;
  const p2 = (n) => String(n).padStart(2, "0");
  const p3 = (n) => String(n).padStart(3, "0");
  return `${p2(hrs)}:${p2(mins)}:${p2(secs)},${p3(ms)}`;
}

export function writeSrt(cues, srtPath) {
  const lines = [];
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    lines.push(String(i + 1));
    lines.push(`${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}`);
    lines.push(String(c.text || "").trim());
    lines.push("");
  }
  const abs = path.resolve(srtPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, lines.join("\n"), "utf-8");
}

function isExecutableFile(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return false;
    if (process.platform === "win32") return true;
    fs.accessSync(p, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveVieNeuBinary(explicitBin = null) {
  const exeName = process.platform === "win32" ? "vieneu.exe" : "vieneu";
  const candidates = [
    explicitBin,
    process.env.VIENEU_BIN,
    process.env.VIENEU_HOME ? path.join(process.env.VIENEU_HOME, exeName) : null,
    path.join(REPO_ROOT, "tts", "target", "release", exeName),
    path.join(REPO_ROOT, "tts", exeName),
    path.join(os.homedir(), ".vieneu", exeName),
    path.join(REPO_ROOT, "bin", exeName),
    path.join(os.homedir(), ".local", "bin", exeName),
  ].filter(Boolean);

  for (const c of candidates) {
    if (isExecutableFile(c)) return path.resolve(c);
  }

  // Fallback to PATH lookup
  const finder = process.platform === "win32" ? "where" : "which";
  const res = spawnSync(finder, [exeName], { encoding: "utf-8", windowsHide: true });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (first && isExecutableFile(first)) return first;
  }
  return null;
}

export function resolveVieNeuHome({ explicitHome = null, binPath = null } = {}) {
  const binDir = binPath ? path.dirname(path.resolve(binPath)) : null;
  const cargoWorkspaceDir =
    binDir && /[\\/]target[\\/](release|debug)$/i.test(binDir) ? path.resolve(binDir, "../..") : null;
  const candidates = [
    explicitHome,
    process.env.VIENEU_HOME,
    binDir,
    cargoWorkspaceDir,
    path.join(REPO_ROOT, "tts"),
    path.join(os.homedir(), ".vieneu"),
  ].filter(Boolean);

  for (const dir of candidates) {
    const abs = path.resolve(dir);
    if (
      fs.existsSync(path.join(abs, "models")) ||
      fs.existsSync(path.join(abs, "assets", "voices_v3_turbo.json")) ||
      fs.existsSync(path.join(abs, "voices_v3_turbo.json"))
    ) {
      return abs;
    }
  }
  return cargoWorkspaceDir || binDir || path.join(REPO_ROOT, "tts");
}

function resolveVoicesJsonPath(homeDir) {
  const candidates = [
    process.env.VIENEU_VOICES_JSON,
    homeDir ? path.join(homeDir, "assets", "voices_v3_turbo.json") : null,
    homeDir ? path.join(homeDir, "voices_v3_turbo.json") : null,
    path.join(REPO_ROOT, "tts", "assets", "voices_v3_turbo.json"),
    path.join(REPO_ROOT, "assets", "voices_v3_turbo.json"),
  ].filter(Boolean);

  for (const c of candidates) {
    if (fs.existsSync(c)) return path.resolve(c);
  }
  return null;
}

/**
 * Lists built-in VieNeu preset voices (33 voices from voices_v3_turbo.json) plus any saved cloned voices.
 */
export function listVieNeuVoices({ home = null, region = null, gender = null, style = null } = {}) {
  const resolvedHome = resolveVieNeuHome({ explicitHome: home });
  const voicesJson = resolveVoicesJsonPath(resolvedHome);
  const presets = [];

  if (voicesJson) {
    const raw = JSON.parse(fs.readFileSync(voicesJson, "utf-8").replace(/^\uFEFF/, ""));
    const defName = raw.default_voice || "Hải Đăng";
    for (const [name, info] of Object.entries(raw.presets || {})) {
      presets.push({
        id: vietnameseToSlug(name),
        name,
        gender: info.gender || "",
        region: info.region || "",
        style: info.style || "",
        description: info.description || "",
        featured: info.featured || null,
        isDefault: name === defName,
        source: "preset",
      });
    }
    presets.sort((a, b) => {
      const fa = a.featured ?? Number.MAX_SAFE_INTEGER;
      const fb = b.featured ?? Number.MAX_SAFE_INTEGER;
      return fa - fb || a.name.localeCompare(b.name, "vi");
    });
  }

  const cloned = [];
  const voicesDir = resolvedHome ? path.join(resolvedHome, "voices") : null;
  if (voicesDir && fs.existsSync(voicesDir)) {
    for (const ent of fs.readdirSync(voicesDir)) {
      if (!ent.endsWith(".json")) continue;
      try {
        const prof = JSON.parse(fs.readFileSync(path.join(voicesDir, ent), "utf-8"));
        const id = prof.id || ent.replace(/\.json$/i, "");
        cloned.push({
          id,
          name: prof.name || id,
          gender: "",
          region: "Custom",
          style: "cloned",
          description: "Saved cloned voice profile",
          featured: null,
          isDefault: false,
          source: "cloned",
        });
      } catch {
        // Ignore malformed custom voice files
      }
    }
  }

  let all = [...presets, ...cloned];
  if (region) {
    const q = vietnameseToSlug(region);
    all = all.filter((v) => vietnameseToSlug(v.region).includes(q));
  }
  if (gender) {
    const q = vietnameseToSlug(gender);
    const norm = q === "nam" || q === "male" ? "male" : q === "nu" || q === "female" ? "female" : q;
    all = all.filter((v) => vietnameseToSlug(v.gender) === norm);
  }
  if (style) {
    const q = vietnameseToSlug(style);
    all = all.filter((v) => vietnameseToSlug(v.style).includes(q));
  }
  return { home: resolvedHome, voicesJson, total: all.length, presets: presets.length, cloned: cloned.length, voices: all };
}

/**
 * Splits narration text into clean sentence/caption units (each <= maxChars, safe for `vieneu worker` 600-char limit).
 */
export function splitNarrationToScenes(text, { maxChars = 220 } = {}) {
  const cleaned = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const rawUnits = cleaned
    .split(/\n+/)
    .flatMap((para) =>
      para
        .trim()
        .split(/(?<=[.!?…。！？])\s+(?=\S)/)
        .map((s) => s.trim())
        .filter(Boolean)
    );

  const scenes = [];
  for (const unit of rawUnits) {
    if (unit.length <= maxChars) {
      scenes.push({ narration: unit });
      continue;
    }
    // Further split long sentences by clause delimiters or word boundaries
    const parts = unit.split(/(?<=[,;—–:])\s+/).filter(Boolean);
    let buf = "";
    for (const part of parts) {
      if (buf && buf.length + 1 + part.length > maxChars) {
        scenes.push({ narration: buf.trim() });
        buf = part;
      } else {
        buf = buf ? `${buf} ${part}` : part;
      }
    }
    if (buf.trim()) {
      // Hard wrap if still above worker's 580 char safety limit
      const words = buf.trim().split(/\s+/);
      let chunk = "";
      for (const w of words) {
        if (chunk && chunk.length + 1 + w.length > Math.min(maxChars, 560)) {
          scenes.push({ narration: chunk });
          chunk = w;
        } else {
          chunk = chunk ? `${chunk} ${w}` : w;
        }
      }
      if (chunk) scenes.push({ narration: chunk });
    }
  }
  return scenes;
}

export function normalizeScenesInput({ text = "", scenes = null, defaultVoice = "hai_dang", defaultGapSec = 0.22 } = {}) {
  let list = [];
  if (Array.isArray(scenes) && scenes.length > 0) {
    list = scenes
      .map((s) => {
        if (typeof s === "string") return { narration: s.trim() };
        const narration = String(s.narration ?? s.text ?? "").trim();
        return { ...s, narration };
      })
      .filter((s) => s.narration.length > 0);
  } else {
    list = splitNarrationToScenes(text);
  }
  return list.map((s) => ({
    narration: s.narration,
    voice: s.voice || defaultVoice,
    start: typeof s.start === "number" && Number.isFinite(s.start) ? s.start : null,
    end: typeof s.end === "number" && Number.isFinite(s.end) ? s.end : null,
    prosody: s.prosody,
    style: s.style,
    emotion: s.emotion,
    emotionStrength: s.emotionStrength ?? s.emotion_strength,
    emotionRef: s.emotionRef ?? s.emotion_ref,
    emotionRefWeight: s.emotionRefWeight ?? s.emotion_ref_weight,
    speed: s.speed,
    gapSec: s.gapSec ?? s.gap_sec ?? defaultGapSec,
    options: s.options,
  }));
}

function buildWorkerOptions({ speed, prosody, style, emotion, emotionStrength, emotionRef, emotionRefWeight, seed, denoise, useRefCodes, cloneCandidates } = {}) {
  const opts = {};
  if (speed !== undefined && speed !== null) opts.speed = Number(speed);
  if (prosody) opts.prosody = prosody;
  if (style) opts.style = style;
  if (emotion) opts.emotion = emotion;
  if (emotionStrength !== undefined && emotionStrength !== null) opts.emotionStrength = Number(emotionStrength);
  if (emotionRef) opts.emotionRef = emotionRef;
  if (emotionRefWeight !== undefined && emotionRefWeight !== null) opts.emotionRefWeight = emotionRefWeight;
  if (seed !== undefined && seed !== null) opts.seed = Number(seed);
  if (denoise !== undefined) opts.denoise = Boolean(denoise);
  if (useRefCodes !== undefined) opts.useRefCodes = Boolean(useRefCodes);
  if (cloneCandidates !== undefined && cloneCandidates !== null) opts.cloneCandidates = Number(cloneCandidates);
  return opts;
}

/**
 * Synthesizes all scenes using a single `vieneu worker` process (model loaded once).
 */
async function synthesizeWithVieNeuWorker({
  binPath,
  homeDir,
  model = "q8",
  backend = "auto",
  gpu = false,
  threads = 0,
  autoDownload = false,
  scenes,
  defaultVoice,
  referenceAudio = null,
  voiceProfile = null,
  synthOpts = {},
  workDir,
}) {
  const cliArgs = ["worker", "--model", model, "--backend", backend, "--idle-timeout", "0"];
  if (homeDir) cliArgs.push("--home", homeDir);
  if (gpu) cliArgs.push("--gpu");
  if (threads > 0) cliArgs.push("--threads", String(threads));
  if (autoDownload) cliArgs.push("--auto-download");

  // `vieneu worker` accepts up to 60 scenes per JSON request; batch cleanly if longer
  const BATCH_LIMIT = 60;
  const batches = [];
  for (let start = 0; start < scenes.length; start += BATCH_LIMIT) {
    const batchDir = path.join(workDir, `batch-${batches.length}`);
    fs.mkdirSync(batchDir, { recursive: true });
    const slice = scenes.slice(start, start + BATCH_LIMIT);
    const req = {
      id: `batch-${batches.length}`,
      directory: batchDir,
      voice: defaultVoice,
      scenes: slice.map((s) => {
        const entry = { narration: s.narration };
        if (s.voice) entry.voice = s.voice;
        if (s.prosody) entry.prosody = s.prosody;
        if (s.style) entry.style = s.style;
        if (s.emotion) entry.emotion = s.emotion;
        if (s.emotionStrength !== undefined) entry.emotionStrength = s.emotionStrength;
        if (s.emotionRef) entry.emotionRef = s.emotionRef;
        if (s.emotionRefWeight !== undefined) entry.emotionRefWeight = s.emotionRefWeight;
        const perSceneOpts = { ...(s.options || {}) };
        if (s.speed !== undefined) perSceneOpts.speed = Number(s.speed);
        if (Object.keys(perSceneOpts).length > 0) entry.options = perSceneOpts;
        return entry;
      }),
      options: synthOpts,
    };
    if (referenceAudio) req.referenceAudio = path.resolve(referenceAudio);
    if (voiceProfile) req.voiceProfile = path.resolve(voiceProfile);
    batches.push({ req, batchDir, start, count: slice.length });
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(binPath, cliArgs, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    let stderrBuf = "";
    let stdoutBuf = "";
    let loadedInfo = { backend: null, model: null, sampleRate: SR };
    let completedBatches = 0;
    const errors = [];

    proc.stderr.on("data", (d) => {
      stderrBuf += d.toString("utf-8");
    });

    const handleLine = (rawLine) => {
      const line = rawLine.trim();
      if (!line) return;
      let ev;
      try {
        ev = JSON.parse(line);
      } catch {
        return;
      }
      if (ev.event === "loaded") {
        loadedInfo = {
          backend: ev.backend || loadedInfo.backend,
          model: ev.model || loadedInfo.model,
          sampleRate: ev.sampleRate || SR,
        };
      } else if (ev.event === "complete") {
        completedBatches++;
      } else if (ev.event === "error") {
        errors.push(ev.message || "Unknown vieneu worker error");
      }
    };

    proc.stdout.on("data", (chunk) => {
      stdoutBuf += chunk.toString("utf-8");
      let nl;
      while ((nl = stdoutBuf.indexOf("\n")) >= 0) {
        const line = stdoutBuf.slice(0, nl);
        stdoutBuf = stdoutBuf.slice(nl + 1);
        handleLine(line);
      }
    });

    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => {
      if (stdoutBuf.trim()) handleLine(stdoutBuf);
      if (errors.length > 0) {
        reject(new Error(`vieneu worker error: ${errors.join("; ")}`));
        return;
      }
      if (code !== 0 || completedBatches < batches.length) {
        reject(
          new Error(
            `vieneu worker exited with code ${code} (completed ${completedBatches}/${batches.length} batches). ${stderrBuf.trim().slice(-600)}`
          )
        );
        return;
      }
      const wavPaths = [];
      for (const b of batches) {
        for (let i = 0; i < b.count; i++) {
          wavPaths.push(path.join(b.batchDir, `scene-${i}.wav`));
        }
      }
      resolve({ wavPaths, loadedInfo });
    });

    for (const b of batches) {
      proc.stdin.write(JSON.stringify(b.req) + "\n");
    }
    proc.stdin.end();
  });
}

/**
 * Optional HTTP synthesis via a running `vieneu serve` daemon (`POST /v1/audio/speech`).
 */
async function synthesizeWithVieNeuServer({ serverUrl, scenes, defaultVoice, synthOpts = {}, apiKey = null, workDir }) {
  const base = serverUrl.replace(/\/+$/, "");
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const wavPaths = [];
  let backend = "http";
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const body = {
      input: s.narration,
      voice: s.voice || defaultVoice,
      response_format: "wav",
      ...synthOpts,
    };
    if (s.prosody) body.prosody = s.prosody;
    if (s.style) body.style = s.style;
    if (s.emotion) body.emotion = s.emotion;
    if (s.emotionStrength !== undefined) body.emotion_strength = s.emotionStrength;
    if (s.speed !== undefined) body.speed = Number(s.speed);

    const res = await fetch(`${base}/v1/audio/speech`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`VieNeu HTTP server error (${res.status}): ${txt.slice(0, 300)}`);
    }
    backend = res.headers.get("x-backend") || backend;
    const outPath = path.join(workDir, `scene-${i}.wav`);
    fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
    wavPaths.push(outPath);
  }
  return { wavPaths, loadedInfo: { backend, model: "server", sampleRate: SR } };
}

/**
 * Stitches per-scene WAV files into a single 48kHz stereo WAV and returns exact cue timestamps.
 */
function stitchSceneWavs(wavPaths, scenes, outWav) {
  const segments = [];
  let cursorFrame = 0;

  for (let i = 0; i < wavPaths.length; i++) {
    const wavPath = wavPaths[i];
    let audio = readWavPcm(wavPath);
    if (!audio || audio.sampleRate !== SR) {
      audio = loadAudioStereo48k(wavPath);
    }
    const targetStart = scenes[i].start !== null && scenes[i].start !== undefined
      ? Math.max(0, Math.round(scenes[i].start * SR))
      : cursorFrame;
    const startFrame = Math.max(cursorFrame, targetStart);
    const endFrame = startFrame + audio.frames;
    const gapFrames = i < wavPaths.length - 1 ? Math.max(0, Math.round((scenes[i].gapSec ?? 0.22) * SR)) : 0;
    segments.push({ audio, startFrame, endFrame, scene: scenes[i] });
    cursorFrame = endFrame + gapFrames;
  }

  const totalFrames = Math.max(1, cursorFrame);
  const left = new Float64Array(totalFrames);
  const right = new Float64Array(totalFrames);
  const cues = [];

  for (const seg of segments) {
    left.set(seg.audio.left, seg.startFrame);
    right.set(seg.audio.right, seg.startFrame);
    const start = Number((seg.startFrame / SR).toFixed(3));
    const end = Number(Math.max(seg.endFrame / SR, start + 0.35).toFixed(3));
    cues.push({
      start,
      end,
      text: seg.scene.narration,
      voice: seg.scene.voice,
      words: [],
    });
  }

  writeWavStereo(outWav, { left, right }, SR);
  return { duration: Number((totalFrames / SR).toFixed(3)), cues };
}

/**
 * Pure-JS offline silent timing fallback (zero Python, zero FFmpeg).
 * Produces a valid 48kHz stereo WAV paced at natural Vietnamese WPM (~155 WPM) + aligned cues.
 */
function generateOfflineFallback(scenes, outWav) {
  const list = scenes.length > 0 ? scenes : [{ narration: "Explainer video", voice: "offline", gapSec: 0 }];
  let cursor = 0.08;
  const cues = [];

  for (let i = 0; i < list.length; i++) {
    const text = list[i].narration;
    const wordCount = Math.max(3, text.split(/\s+/).filter(Boolean).length);
    const segDur = Math.max(1.1, wordCount / 2.6);
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + segDur).toFixed(3));
    cues.push({ start, end, text, voice: list[i].voice, words: [] });
    cursor = end + (i < list.length - 1 ? list[i].gapSec ?? 0.22 : 0.12);
  }

  const duration = Number(Math.max(2.5, cursor).toFixed(3));
  const totalFrames = Math.max(1, Math.round(duration * SR));
  writeWavStereo(outWav, { left: new Float64Array(totalFrames), right: new Float64Array(totalFrames) }, SR);
  return { duration, cues };
}

export async function generateVoiceover({
  text = "",
  scenes = null,
  outWav,
  outJson = null,
  outSrt = null,
  lang = "vi",
  voice = null,
  model = process.env.VIENEU_MODEL || "q8",
  backend = process.env.VIENEU_BACKEND || "auto",
  speed = null,
  prosody = "auto",
  style = null,
  emotion = null,
  emotionStrength = null,
  emotionRef = null,
  emotionRefWeight = null,
  seed = null,
  referenceAudio = null,
  voiceProfile = null,
  gapSec = 0.22,
  gpu = false,
  threads = 0,
  autoDownload = false,
  vieneuBin = null,
  vieneuHome = null,
  serverUrl = process.env.VIENEU_SERVER_URL || null,
  apiKey = process.env.VIENEU_API_KEY || null,
  forceOffline = false,
  strict = false,
} = {}) {
  if (!outWav) throw new Error("generateVoiceover requires outWav");

  const resolvedVoice = voice || LANG_VOICE_PRESETS[lang] || "hai_dang";
  const normalizedScenes = normalizeScenesInput({
    text,
    scenes,
    defaultVoice: resolvedVoice,
    defaultGapSec: gapSec,
  });
  if (normalizedScenes.length === 0) {
    throw new Error("Provide non-empty narration via text, scriptFile, or scenes.");
  }

  const synthOpts = buildWorkerOptions({
    speed,
    prosody,
    style,
    emotion,
    emotionStrength,
    emotionRef,
    emotionRefWeight,
    seed,
  });

  let engineUsed = "vieneu-tts";
  let backendUsed = backend;
  let modelUsed = model;
  let duration = 0;
  let cues = [];
  let fallbackReason = null;

  if (forceOffline) {
    engineUsed = "offline-fallback";
    backendUsed = "silent-timing";
    ({ duration, cues } = generateOfflineFallback(normalizedScenes, outWav));
  } else {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-vieneu-"));
    try {
      let synthResult = null;
      if (serverUrl) {
        synthResult = await synthesizeWithVieNeuServer({
          serverUrl,
          scenes: normalizedScenes,
          defaultVoice: resolvedVoice,
          synthOpts,
          apiKey,
          workDir,
        });
      } else {
        const binPath = resolveVieNeuBinary(vieneuBin);
        if (!binPath) {
          throw new Error(
            "VieNeu-TTS-Rust binary (`vieneu`) not found. Run `npm run build:tts && npm run tts:download`, or install a prebuilt release into ~/.vieneu, or set VIENEU_BIN / VIENEU_SERVER_URL."
          );
        }
        const homeDir = resolveVieNeuHome({ explicitHome: vieneuHome, binPath });
        synthResult = await synthesizeWithVieNeuWorker({
          binPath,
          homeDir,
          model,
          backend,
          gpu,
          threads,
          autoDownload,
          scenes: normalizedScenes,
          defaultVoice: resolvedVoice,
          referenceAudio,
          voiceProfile,
          synthOpts,
          workDir,
        });
      }

      backendUsed = synthResult.loadedInfo.backend || backend;
      modelUsed = synthResult.loadedInfo.model || model;
      ({ duration, cues } = stitchSceneWavs(synthResult.wavPaths, normalizedScenes, outWav));
    } catch (err) {
      if (strict) throw err;
      fallbackReason = err.message;
      console.error(`[vieneu-tts] WARNING: Falling back to silent offline timing — ${fallbackReason}`);
      engineUsed = "offline-fallback";
      backendUsed = "silent-timing";
      ({ duration, cues } = generateOfflineFallback(normalizedScenes, outWav));
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }

  const payload = {
    engine: engineUsed,
    model: modelUsed,
    backend: backendUsed,
    voice: resolvedVoice,
    duration,
    cues,
    words: [],
    ...(fallbackReason ? { fallbackReason } : {}),
  };

  if (outJson) {
    const absJson = path.resolve(outJson);
    fs.mkdirSync(path.dirname(absJson), { recursive: true });
    fs.writeFileSync(absJson, JSON.stringify(payload, null, 2), "utf-8");
  }
  if (outSrt && cues.length > 0) {
    writeSrt(cues, outSrt);
  }
  return payload;
}

// ---------------------------------------------------------------------------
// Direct CLI Entrypoint
// ---------------------------------------------------------------------------

function printHelp() {
  console.log(`VieNeu-TTS-Rust Adapter for explainer-video (zero Python, 48kHz Vietnamese Neural TTS)

Usage:
  node core/audio/vieneu-tts.mjs --text "Xin chào!" --voice adam_bua --out-wav out/voice.wav --out-srt out/captions.srt
  node core/audio/vieneu-tts.mjs --script-file narration.txt --voice truc_ly --model q8 --out-wav out/voice.wav --out-json out/captions.json
  node core/audio/vieneu-tts.mjs --scenes-json scenes.json --out-wav out/voice.wav --out-srt out/captions.srt
  node core/audio/vieneu-tts.mjs --list-voices [--region Nam] [--gender nu]

Options:
  --text <string>           Inline Vietnamese narration text
  --script-file <path>      UTF-8 text file containing narration
  --scenes-json <path|json> JSON array of [{ narration, voice?, emotion?, prosody?, speed?, gapSec? }]
  --voice <name|slug|id>    Any of 33 VieNeu presets (e.g. adam_bua, hai_dang, truc_ly, thuy_dung) or cloned voice ID
  --lang <preset>           Shortcut preset: vi (hai_dang), vi-roast (adam_bua), vi-female (truc_ly), vi-south (thuy_dung), vi-central (quang_son)
  --model <q8|base|nano>    VieNeu model variant (default: q8, ~186 MB GGUF CPU-first)
  --backend <auto|candle|onnx> Inference backend (default: auto)
  --speed <0.5..2.0>        Pitch-preserving speech speed (default: 1.0)
  --prosody <auto|expressive|off> Contextual prosody mode (default: auto)
  --style <auto|tu_nhien|tin_tuc|doc_truyen> Neural reading style
  --emotion <name>          neutral | vui | buon | gian | gap_gap | ke_chuyen | thi_tham | kinh_di | trang_trong
  --emotion-strength <0..2> Emotion steering strength on v3-Turbo
  --ref-audio <path>        Zero-shot voice cloning reference audio (.wav/.mp3)
  --voice-profile <path>    Saved cloned voice profile (.json)
  --gap <sec>               Pause between sentences in seconds (default: 0.22)
  --seed <int>              Deterministic RNG seed
  --threads <N>             CPU thread count (0 = auto)
  --gpu                     Enable Metal/CUDA acceleration if available
  --auto-download           Auto-download missing VieNeu model from HuggingFace
  --vieneu-bin <path>       Explicit path to vieneu executable (or VIENEU_BIN env)
  --vieneu-home <dir>       Explicit VieNeu home directory (or VIENEU_HOME env)
  --server-url <url>        Use running \`vieneu serve\` HTTP API (or VIENEU_SERVER_URL env)
  --offline                 Force pure-JS offline silent timing fallback
  --strict                  Fail instead of falling back offline when vieneu is unavailable
  --list-voices             List available built-in + cloned VieNeu voices
  --download                Download VieNeu model (default: q8) via local vieneu binary
  --out-wav <path>          Output 48kHz stereo WAV path
  --out-json <path>         Optional aligned captions.json path
  --out-srt <path>          Optional SRT subtitle path`);
}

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
    printHelp();
    process.exit(0);
  }
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };

  if (args.includes("--download")) {
    const binPath = resolveVieNeuBinary(getOpt("--vieneu-bin"));
    if (!binPath) {
      console.error("[vieneu-tts] Binary `vieneu` not found. Build it first with `npm run build:tts` or install a prebuilt release into ~/.vieneu.");
      process.exit(1);
    }
    const homeDir = resolveVieNeuHome({ explicitHome: getOpt("--vieneu-home"), binPath });
    const model = getOpt("--model", process.env.VIENEU_MODEL || "q8");
    const dlArgs = ["download", "--home", homeDir, "--model", model];
    if (args.includes("--with-clone")) dlArgs.push("--with-clone");
    const res = spawnSync(binPath, dlArgs, { stdio: "inherit", windowsHide: true });
    process.exit(res.status ?? 1);
  }

  if (args.includes("--list-voices")) {
    const info = listVieNeuVoices({
      home: getOpt("--vieneu-home"),
      region: getOpt("--region"),
      gender: getOpt("--gender"),
      style: getOpt("--style"),
    });
    if (args.includes("--json")) {
      console.log(JSON.stringify(info, null, 2));
    } else {
      console.log(`\n  ◆ VieNeu-TTS Voice Library — ${info.total} voice(s) (${info.presets} presets, ${info.cloned} cloned)\n`);
      for (const v of info.voices) {
        const star = v.featured ? "★" : " ";
        console.log(`  ${star} ${v.id.padEnd(18)} ${v.name.padEnd(18)} [${v.region || "-"} · ${v.gender || "-"} · ${v.style || "-"}]`);
      }
      console.log("");
    }
    process.exit(0);
  }

  let text = getOpt("--text", "");
  const scriptFile = getOpt("--script-file");
  if (scriptFile) text = fs.readFileSync(path.resolve(scriptFile), "utf-8").trim();

  let scenes = null;
  const scenesArg = getOpt("--scenes-json");
  if (scenesArg) {
    const parsed = fs.existsSync(scenesArg) ? JSON.parse(fs.readFileSync(scenesArg, "utf-8")) : JSON.parse(scenesArg);
    scenes = Array.isArray(parsed) ? parsed : parsed.scenes || parsed.captions || [];
  }

  generateVoiceover({
    text,
    scenes,
    outWav: getOpt("--out-wav"),
    outJson: getOpt("--out-json"),
    outSrt: getOpt("--out-srt"),
    lang: getOpt("--lang", "vi"),
    voice: getOpt("--voice"),
    model: getOpt("--model", process.env.VIENEU_MODEL || "q8"),
    backend: getOpt("--backend", process.env.VIENEU_BACKEND || "auto"),
    speed: getOpt("--speed") !== null ? Number(getOpt("--speed")) : null,
    prosody: getOpt("--prosody", "auto"),
    style: getOpt("--style"),
    emotion: getOpt("--emotion"),
    emotionStrength: getOpt("--emotion-strength") !== null ? Number(getOpt("--emotion-strength")) : null,
    emotionRef: getOpt("--emotion-ref"),
    emotionRefWeight: getOpt("--emotion-ref-weight"),
    seed: getOpt("--seed") !== null ? Number(getOpt("--seed")) : null,
    referenceAudio: getOpt("--ref-audio"),
    voiceProfile: getOpt("--voice-profile"),
    gapSec: Number(getOpt("--gap", "0.22")),
    gpu: args.includes("--gpu"),
    threads: Number(getOpt("--threads", "0")),
    autoDownload: args.includes("--auto-download"),
    vieneuBin: getOpt("--vieneu-bin"),
    vieneuHome: getOpt("--vieneu-home"),
    serverUrl: getOpt("--server-url", process.env.VIENEU_SERVER_URL || null),
    forceOffline: args.includes("--offline"),
    strict: args.includes("--strict"),
  })
    .then((res) => {
      console.log(
        JSON.stringify({
          ok: true,
          engine: res.engine,
          model: res.model,
          voice: res.voice,
          duration: res.duration,
          cues: res.cues.length,
          ...(res.fallbackReason ? { fallbackReason: res.fallbackReason } : {}),
        })
      );
    })
    .catch((err) => {
      console.error(`[vieneu-tts] ${err.message}`);
      process.exit(1);
    });
}
