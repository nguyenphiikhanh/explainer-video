#!/usr/bin/env node
/**
 * explainer-video · core/build-film.mjs
 * One-Command End-to-End Film Pipeline (Zero Python):
 * 1. Runs dual-aspect (or target-aspect) Readcheck QA on the HTML scene.
 * 2. Extracts window.EXPLAINER_META (duration, narration, captions, events, bgm, voice).
 * 3. Generates Vietnamese neural TTS via VieNeu-TTS-Rust + aligned .srt captions
 *    and mixes procedural Foley SFX + sidechain-ducked BGM to -14 LUFS WAV in pure Node.js.
 * 4. Renders deterministic H.264 MP4 + optional animated WebP + static poster.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startStaticServer, REPO_ROOT, isDirectCliRun } from "./render/server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./render/browser.mjs";
import { runReadcheck } from "./render/readcheck.mjs";
import { renderExplainer } from "./render/render-video.mjs";
import { generateVoiceover, writeSrt } from "./audio/vieneu-tts.mjs";
import { buildMasterMix } from "./audio/mix-master.mjs";

export async function buildCompleteFilm({
  target,
  aspect = "16:9",
  fps = 30,
  outMp4,
  outWebp = null,
  outPoster = null,
  withVoice = true,
  voice = null,
  ttsModel = process.env.VIENEU_MODEL || "q8",
  speed = null,
  prosody = "auto",
  emotion = null,
  emotionStrength = null,
  offlineTts = false,
  gpu = false,
  bgmOverride = null,
  workers = 1,
  skipQa = false,
} = {}) {
  const browser = await launchHeadlessBrowser();
  try {
    if (!skipQa) {
      const qa = await runReadcheck({ target, aspects: [aspect], samples: 6, browserInstance: browser });
      if (!qa.passed) {
        throw new Error(`Readcheck QA failed for ${target} (${aspect}):\n` + JSON.stringify(qa.aspects[aspect].issues, null, 2));
      }
    }

    // Inspect scene metadata
    const resolved = resolveTargetUrl(target, "", REPO_ROOT);
    const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount });
    let meta;
    try {
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      const page = await ctx.newPage();
      const extraQ = resolved.extraQuery ? `&${resolved.extraQuery}` : "";
      await page.goto(`${srv.baseUrl}${resolved.urlPath}?aspect=${encodeURIComponent(aspect)}&capture=1${extraQ}`, {
        waitUntil: "networkidle",
      });
      await page.waitForFunction(() => window.READY === true, null, { timeout: 12000 });
      meta = await page.evaluate(() => ({
        ...(window.EXPLAINER_META || {}),
        duration: window.DUR || (window.EXPLAINER_META && window.EXPLAINER_META.duration) || 12,
        events: window.EV || (window.EXPLAINER_META && window.EXPLAINER_META.events) || [],
      }));
      await ctx.close();
    } finally {
      await srv.close();
    }

    const tmpWork = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-film-"));
    let mixWav = null;
    let voiceInfo = null;
    try {
      let voiceWav = null;
      let hasExplicitCueTiming = false;
      const hasVoiceSource =
        Boolean(meta.narration) ||
        (Array.isArray(meta.voiceScenes) && meta.voiceScenes.length > 0);

      if (withVoice && hasVoiceSource) {
        voiceWav = path.join(tmpWork, "voice.wav");
        const outSrt = outMp4 ? outMp4.replace(/\.mp4$/i, ".srt") : path.join(tmpWork, "captions.srt");
        const rawSceneUnits =
          Array.isArray(meta.voiceScenes) && meta.voiceScenes.length > 0
            ? meta.voiceScenes
            : Array.isArray(meta.captions) &&
                meta.captions.length > 0 &&
                meta.captions.map((c) => c.text).join(" ").trim() === String(meta.narration || "").trim()
              ? meta.captions
              : null;
        // If caller explicitly passed --voice, let it override per-cue default demo voices
        const sceneUnits =
          rawSceneUnits && voice ? rawSceneUnits.map((s) => ({ ...s, voice })) : rawSceneUnits;

        hasExplicitCueTiming = Boolean(
          sceneUnits && sceneUnits.some((s) => typeof s.start === "number" && Number.isFinite(s.start))
        );

        voiceInfo = await generateVoiceover({
          text: meta.narration || "",
          scenes: sceneUnits,
          lang: meta.lang || "vi",
          voice: voice || meta.voice || null,
          model: ttsModel || meta.ttsModel || "q8",
          speed: speed ?? meta.speed ?? null,
          prosody: prosody || meta.prosody || "auto",
          emotion: emotion || meta.emotion || null,
          emotionStrength: emotionStrength ?? meta.emotionStrength ?? null,
          gpu,
          forceOffline: offlineTts,
          strict: !offlineTts,
          outWav: voiceWav,
          outSrt,
        });
      }

      const voiceOffset = hasExplicitCueTiming ? 0.0 : 0.25;
      const syncedCues =
        voiceInfo && Array.isArray(voiceInfo.cues) && voiceInfo.cues.length > 0
          ? voiceInfo.cues.map((c) => ({
              ...c,
              start: Number((Number(c.start || 0) + voiceOffset).toFixed(3)),
              end: Number((Number(c.end || 0) + voiceOffset).toFixed(3)),
              words: Array.isArray(c.words)
                ? c.words.map((w) => ({
                    ...w,
                    start: Number((Number(w.start || 0) + voiceOffset).toFixed(3)),
                    end: Number((Number(w.end || 0) + voiceOffset).toFixed(3)),
                  }))
                : [],
            }))
          : null;
      if (syncedCues && voiceOffset > 0 && outMp4) {
        writeSrt(syncedCues, outMp4.replace(/\.mp4$/i, ".srt"));
      }

      let renderDuration = Number(meta.duration);
      if (outMp4) {
        mixWav = path.join(tmpWork, "mix.wav");
        const mixInfo = buildMasterMix({
          duration: renderDuration,
          bgmStyle: bgmOverride || meta.bgm || "editorial_pulse",
          events: meta.events || [],
          voicePath: voiceWav && fs.existsSync(voiceWav) ? voiceWav : null,
          voiceOffset,
          outWav: mixWav,
        });
        if (mixInfo.duration > renderDuration) {
          renderDuration = mixInfo.duration;
        }
      }

      await renderExplainer({
        target,
        aspect,
        fps,
        duration: renderDuration,
        outMp4,
        outWebp,
        outPoster,
        audioPath: mixWav,
        syncedCues,
        workers,
        browserInstance: browser,
      });

      return {
        ok: true,
        id: meta.id,
        duration: renderDuration,
        aspect,
        outMp4,
        outWebp,
        outPoster,
        ...(voiceInfo ? { ttsEngine: voiceInfo.engine, voice: voiceInfo.voice } : {}),
      };
    } finally {
      fs.rmSync(tmpWork, { recursive: true, force: true });
    }
  } finally {
    await browser.close();
  }
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help")) {
    console.log(`Usage: node core/build-film.mjs <style-or-html> --out <film.mp4> [options]
Options:
  --aspect <16:9|9:16>      Target aspect ratio (default: 16:9)
  --fps <number>            Frame rate (default: 30)
  --workers <1..6>          Parallel headless render workers (default: 1)
  --no-voice                Skip TTS voiceover synthesis
  --voice <name|slug|id>    VieNeu voice (e.g. adam_bua, hai_dang, truc_ly, thuy_dung, or cloned ID)
  --tts-model <q8|base|nano> VieNeu model variant (default: q8)
  --speed <0.5..2.0>        Speech rate preserving pitch
  --prosody <auto|expressive|off> Contextual prosody mode (default: auto)
  --emotion <name>          Optional emotion preset (vui, buon, gian, ke_chuyen, kinh_di...)
  --offline-tts             Force offline silent timing track
  --gpu                     Enable Metal/CUDA for VieNeu-TTS
  --bgm <style|none>        Override procedural BGM bed
  --skip-qa                 Skip Readcheck QA gate
  --webp <preview.webp>     Optional animated WebP preview
  --poster <poster.webp>    Optional static WebP poster`);
    process.exit(0);
  }
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length && !args[i + 1].startsWith("--") ? args[i + 1] : d;
  };
  buildCompleteFilm({
    target: args[0],
    aspect: getOpt("--aspect", "16:9"),
    fps: Number(getOpt("--fps", "30")),
    outMp4: getOpt("--out"),
    outWebp: getOpt("--webp"),
    outPoster: getOpt("--poster"),
    withVoice: !args.includes("--no-voice"),
    voice: getOpt("--voice"),
    ttsModel: getOpt("--tts-model", process.env.VIENEU_MODEL || "q8"),
    speed: getOpt("--speed") !== null ? Number(getOpt("--speed")) : null,
    prosody: getOpt("--prosody", "auto"),
    emotion: getOpt("--emotion"),
    offlineTts: args.includes("--offline-tts"),
    gpu: args.includes("--gpu"),
    bgmOverride: getOpt("--bgm"),
    workers: Number(getOpt("--workers", "1")),
    skipQa: args.includes("--skip-qa"),
  })
    .then((r) => console.log(JSON.stringify(r)))
    .catch((e) => {
      console.error("Build failed:", e.message);
      process.exit(1);
    });
}
