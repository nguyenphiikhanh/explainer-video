#!/usr/bin/env node
/**
 * explainer-video · core/render/stream-film.mjs
 * Zero-Disk Ephemeral Film Renderer:
 * - Serves generated HTML scenes directly from RAM (memoryRoutes, never writes scene files).
 * - Places transient TTS/mix audio work buffers in /dev/shm (RAM tmpfs on Linux) and deletes them in finally.
 * - Pipes headless Chromium frames into FFmpeg and streams Fragmented MP4 (fMP4) straight out of stdout
 *   into an in-memory Buffer (and optional onChunk callback), leaving 0 MP4/SRT files on disk.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { startStaticServer, REPO_ROOT } from "./server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./browser.mjs";
import { runReadcheck } from "./readcheck.mjs";
import { resolveFfmpegBin, getH264EncodeArgs } from "./ffmpeg.mjs";
import { generateVoiceover, writeSrt } from "../audio/vieneu-tts.mjs";
import { buildMasterMix } from "../audio/mix-master.mjs";

export function createRamTempDir(prefix = "explainer-stream-") {
  let baseDir = os.tmpdir();
  if (process.platform === "linux") {
    try {
      fs.accessSync("/dev/shm", fs.constants.W_OK | fs.constants.R_OK);
      baseDir = "/dev/shm";
    } catch {
      // fallback to os.tmpdir()
    }
  }
  return fs.mkdtempSync(path.join(baseDir, prefix));
}

function checkAborted(signal) {
  if (signal && signal.aborted) {
    const err = new Error("Tác vụ render đã bị huỷ.");
    err.name = "AbortError";
    throw err;
  }
}

export async function buildStreamingFilm({
  target = null,
  htmlContent = null,
  aspect = "9:16",
  fps = 30,
  scale = 1,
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
  onProgress = () => {},
  onChunk = null,
  signal = null,
} = {}) {
  const useMemory = typeof htmlContent === "string" && htmlContent.trim().length > 0;
  if (!useMemory && !target) {
    throw new Error("buildStreamingFilm requires either htmlContent or target.");
  }

  const normAspect = String(aspect || "9:16").replace("x", ":") === "9:16" ? "9:16" : "16:9";
  const baseW = normAspect === "9:16" ? 1080 : 1920;
  const baseH = normAspect === "9:16" ? 1920 : 1080;
  const viewW = Math.round(baseW * scale);
  const viewH = Math.round(baseH * scale);

  const resolved = useMemory
    ? { urlPath: "/__ephemeral__/scene.html", extraMount: null, extraQuery: "" }
    : resolveTargetUrl(target, "", REPO_ROOT);
  const memoryRoutes = useMemory
    ? { "/__ephemeral__/scene.html": { contentType: "text/html; charset=utf-8", body: htmlContent } }
    : null;

  const tmpWork = createRamTempDir("explainer-stream-");
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount, memoryRoutes });
  const browser = await launchHeadlessBrowser();

  try {
    checkAborted(signal);

    // 1. Optional Readcheck QA gate (in-memory)
    if (!skipQa) {
      onProgress({
        stage: "qa",
        percent: 8,
        detail: `Đang kiểm tra bố cục khung hình (${normAspect})...`,
      });
      const qa = await runReadcheck({
        target: useMemory ? null : target,
        htmlContent: useMemory ? htmlContent : null,
        aspects: [normAspect],
        samples: 5,
        browserInstance: browser,
      });
      if (!qa.passed) {
        const issues = (qa.aspects[normAspect] && qa.aspects[normAspect].issues) || [];
        onProgress({
          stage: "qa_warn",
          percent: 12,
          detail: `Cảnh báo bố cục (${issues.length} mục) — vẫn tiếp tục render: ${issues[0] || ""}`,
        });
      }
    }

    checkAborted(signal);

    // 2. Load scene in Chromium & extract metadata
    onProgress({
      stage: "inspect",
      percent: 15,
      detail: "Đang nạp kịch bản hoạt hoạ vào trình duyệt headless...",
    });

    const context = await browser.newContext({
      viewport: { width: baseW, height: baseH },
      deviceScaleFactor: scale,
    });
    const page = await context.newPage();
    const extraQ = resolved.extraQuery ? `&${resolved.extraQuery}` : "";
    const fullUrl = `${srv.baseUrl}${resolved.urlPath}?aspect=${encodeURIComponent(normAspect)}&capture=1${extraQ}`;
    await page.goto(fullUrl, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForFunction(() => window.READY === true && typeof window.seekTo === "function", null, {
      timeout: 15000,
    });

    const meta = await page.evaluate(() => ({
      ...(window.EXPLAINER_META || {}),
      duration: window.DUR || (window.EXPLAINER_META && window.EXPLAINER_META.duration) || 12,
      events: window.EV || (window.EXPLAINER_META && window.EXPLAINER_META.events) || [],
    }));

    checkAborted(signal);

    // 3. Vietnamese neural TTS + BGM/Foley mix in RAM tmpfs
    let voiceWav = null;
    let srtContent = "";
    let voiceInfo = null;
    let hasExplicitCueTiming = false;

    const hasVoiceSource =
      Boolean(meta.narration) ||
      (Array.isArray(meta.voiceScenes) && meta.voiceScenes.length > 0);

    if (withVoice && hasVoiceSource) {
      onProgress({
        stage: "tts",
        percent: 22,
        detail: `Đang tổng hợp giọng đọc VieNeu-TTS (${voice || meta.voice || "mặc định"})...`,
      });
      voiceWav = path.join(tmpWork, "voice.wav");
      const tmpSrt = path.join(tmpWork, "captions.srt");
      const rawSceneUnits =
        Array.isArray(meta.voiceScenes) && meta.voiceScenes.length > 0
          ? meta.voiceScenes
          : Array.isArray(meta.captions) &&
              meta.captions.length > 0 &&
              meta.captions.map((c) => c.text).join(" ").trim() === String(meta.narration || "").trim()
            ? meta.captions
            : null;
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
        outSrt: tmpSrt,
      });

      if (fs.existsSync(tmpSrt)) {
        srtContent = fs.readFileSync(tmpSrt, "utf-8");
      }
    }

    checkAborted(signal);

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
    if (syncedCues && voiceOffset > 0) {
      const shiftedSrtPath = path.join(tmpWork, "captions-synced.srt");
      writeSrt(syncedCues, shiftedSrtPath);
      srtContent = fs.readFileSync(shiftedSrtPath, "utf-8");
    }

    const applySyncedCuesToPage = async (targetPage) => {
      if (!syncedCues || syncedCues.length === 0) return;
      await targetPage.evaluate((cues) => {
        if (typeof window.__EXPLAINER_APPLY_SYNCED_CUES__ === "function") {
          window.__EXPLAINER_APPLY_SYNCED_CUES__(cues);
        } else {
          window.__EXPLAINER_SYNCED_CUES__ = cues;
          if (window.EXPLAINER_META) window.EXPLAINER_META.captions = cues;
        }
      }, syncedCues);
    };
    await applySyncedCuesToPage(page);

    let renderDuration = Number(meta.duration) || 12;
    onProgress({
      stage: "audio_mix",
      percent: 34,
      detail: `Đang trộn nhạc nền (${bgmOverride || meta.bgm || "editorial_pulse"}) & Foley SFX (-14 LUFS)...`,
    });

    const mixWav = path.join(tmpWork, "mix.wav");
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

    checkAborted(signal);

    // 4. Deterministic Frame Capture + fMP4 Streaming Encode directly to RAM Buffer
    const ffmpegBin = resolveFfmpegBin();
    const totalFrames = Math.max(1, Math.round(renderDuration * fps));
    const numWorkers = Math.max(1, Math.min(Number(workers) || 1, 6));
    const oddDims = viewW % 2 !== 0 || viewH % 2 !== 0;

    onProgress({
      stage: "render",
      percent: 38,
      frame: 0,
      totalFrames,
      detail: `Đang render ${totalFrames} khung hình (${normAspect} @ ${fps}fps, ${numWorkers} luồng)...`,
    });

    let mp4Buffer;

    if (numWorkers > 1 && totalFrames >= numWorkers * 60) {
      // Multi-worker parallel segment encode inside RAM tmpfs (/dev/shm), then concat+mux directly to stdout pipe
      const baseLen = Math.floor(totalFrames / numWorkers);
      const extra = totalFrames % numWorkers;
      const ranges = [];
      let cursor = 0;
      for (let w = 0; w < numWorkers; w++) {
        const len = baseLen + (w < extra ? 1 : 0);
        ranges.push({
          idx: w,
          startF: cursor,
          endF: cursor + len,
          path: path.join(tmpWork, `seg_${w}.mp4`),
        });
        cursor += len;
      }

      let completedFrames = 0;
      const encodeWorkerSeg = async (segPage, seg) => {
        const ffArgs = [
          "-y",
          "-f", "image2pipe",
          "-vcodec", "mjpeg",
          "-framerate", String(fps),
          "-i", "pipe:0",
          ...(oddDims ? ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2"] : []),
          ...getH264EncodeArgs(ffmpegBin, { ffThreads: 2 }),
          "-movflags", "+faststart",
          seg.path,
        ];
        await new Promise((resolve, reject) => {
          const ff = spawn(ffmpegBin, ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
          let errLog = "";
          const onAbort = () => ff.kill("SIGKILL");
          if (signal) signal.addEventListener("abort", onAbort, { once: true });
          ff.stderr.on("data", (d) => (errLog += d.toString()));
          ff.on("error", reject);
          ff.on("close", (code) => {
            if (signal) signal.removeEventListener("abort", onAbort);
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg segment ${seg.idx} exited with code ${code}: ${errLog.slice(-400)}`));
          });

          (async () => {
            try {
              for (let f = seg.startF; f < seg.endF; f++) {
                checkAborted(signal);
                await segPage.evaluate((sec) => window.seekTo(sec), f / fps);
                const buf = await segPage.screenshot({ type: "jpeg", quality: 92 });
                if (!ff.stdin.write(buf)) {
                  await new Promise((r) => ff.stdin.once("drain", r));
                }
                completedFrames++;
                if (completedFrames % Math.max(5, Math.floor(fps / 2)) === 0 || completedFrames === totalFrames) {
                  const pct = Math.min(92, 38 + Math.round((completedFrames / totalFrames) * 54));
                  onProgress({
                    stage: "render",
                    percent: pct,
                    frame: completedFrames,
                    totalFrames,
                    detail: `Đang render ${completedFrames}/${totalFrames} khung hình (${Math.round((completedFrames / totalFrames) * 100)}%)...`,
                  });
                }
              }
              ff.stdin.end();
            } catch (err) {
              ff.kill("SIGKILL");
              reject(err);
            }
          })();
        });
      };

      await Promise.all(
        ranges.map(async (seg) => {
          if (seg.idx === 0) {
            await encodeWorkerSeg(page, seg);
            return;
          }
          const wBrowser = await launchHeadlessBrowser();
          try {
            const wCtx = await wBrowser.newContext({
              viewport: { width: baseW, height: baseH },
              deviceScaleFactor: scale,
            });
            const wPage = await wCtx.newPage();
            await wPage.goto(fullUrl, { waitUntil: "networkidle", timeout: 30000 });
            await wPage.waitForFunction(
              () => window.READY === true && typeof window.seekTo === "function",
              null,
              { timeout: 15000 }
            );
            await applySyncedCuesToPage(wPage);
            await encodeWorkerSeg(wPage, seg);
            await wCtx.close();
          } finally {
            await wBrowser.close();
          }
        })
      );

      checkAborted(signal);
      onProgress({
        stage: "mux",
        percent: 94,
        detail: "Đang đóng gói chuẩn MP4 (+faststart) trong RAM để stream...",
      });

      const concatFile = path.join(tmpWork, "concat.txt");
      fs.writeFileSync(
        concatFile,
        ranges.map((r) => `file '${r.path.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n") + "\n",
        "utf-8"
      );

      const ramOutMp4 = path.join(tmpWork, "out.mp4");
      const muxArgs = [
        "-y",
        "-f", "concat",
        "-safe", "0",
        "-i", concatFile,
        "-i", mixWav,
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
        ramOutMp4,
      ];
      await runFfmpegToFile(ffmpegBin, muxArgs, { signal });
      mp4Buffer = fs.readFileSync(ramOutMp4);
      if (onChunk) onChunk(mp4Buffer);
    } else {
      // Single-worker 1-pass encode into RAM tmpfs (/dev/shm) with +faststart (exact duration & instant seek on all players)
      const ramOutMp4 = path.join(tmpWork, "out.mp4");
      const ffArgs = [
        "-y",
        "-f", "image2pipe",
        "-vcodec", "mjpeg",
        "-framerate", String(fps),
        "-i", "pipe:0",
        "-i", mixWav,
        ...(oddDims ? ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2"] : []),
        ...getH264EncodeArgs(ffmpegBin, { ffThreads: 0 }),
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
        ramOutMp4,
      ];

      await new Promise((resolve, reject) => {
        const ff = spawn(ffmpegBin, ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
        let errLog = "";
        const onAbort = () => ff.kill("SIGKILL");
        if (signal) signal.addEventListener("abort", onAbort, { once: true });

        ff.stderr.on("data", (d) => (errLog += d.toString()));
        ff.on("error", reject);
        ff.on("close", (code) => {
          if (signal) signal.removeEventListener("abort", onAbort);
          if (code === 0) resolve();
          else reject(new Error(`FFmpeg stream exited with code ${code}: ${errLog.slice(-500)}`));
        });

        (async () => {
          try {
            for (let f = 0; f < totalFrames; f++) {
              checkAborted(signal);
              await page.evaluate((sec) => window.seekTo(sec), f / fps);
              const buf = await page.screenshot({ type: "jpeg", quality: 92 });
              if (!ff.stdin.write(buf)) {
                await new Promise((r) => ff.stdin.once("drain", r));
              }
              if ((f + 1) % Math.max(5, Math.floor(fps / 2)) === 0 || f + 1 === totalFrames) {
                const pct = Math.min(96, 38 + Math.round(((f + 1) / totalFrames) * 58));
                onProgress({
                  stage: "render",
                  percent: pct,
                  frame: f + 1,
                  totalFrames,
                  detail: `Đang render & đóng gói ${f + 1}/${totalFrames} khung hình (${Math.round(((f + 1) / totalFrames) * 100)}%)...`,
                });
              }
            }
            ff.stdin.end();
          } catch (err) {
            ff.kill("SIGKILL");
            reject(err);
          }
        })();
      });

      mp4Buffer = fs.readFileSync(ramOutMp4);
      if (onChunk) onChunk(mp4Buffer);
    }

    await context.close();

    onProgress({
      stage: "ready",
      percent: 100,
      detail: `Sẵn sàng phát trực tiếp (${(mp4Buffer.length / (1024 * 1024)).toFixed(2)} MB · không lưu file trên server)`,
    });

    return {
      ok: true,
      id: meta.id || "studio-video",
      title: meta.title || "",
      duration: Number(renderDuration.toFixed(2)),
      aspect: normAspect,
      fps,
      voice: (voiceInfo && voiceInfo.voice) || voice || meta.voice || null,
      ttsEngine: (voiceInfo && voiceInfo.engine) || null,
      mp4Buffer,
      sizeBytes: mp4Buffer.length,
      srtContent,
    };
  } finally {
    await browser.close().catch(() => {});
    await srv.close().catch(() => {});
    try {
      fs.rmSync(tmpWork, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 });
    } catch {
      // ignore transient cleanup lock
    }
  }
}

function runFfmpegToFile(ffmpegBin, args, { signal = null } = {}) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegBin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let errLog = "";
    const onAbort = () => ff.kill("SIGKILL");
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    ff.stderr.on("data", (d) => (errLog += d.toString()));
    ff.on("error", reject);
    ff.on("close", (code) => {
      if (signal) signal.removeEventListener("abort", onAbort);
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg mux exited with code ${code}: ${errLog.slice(-500)}`));
    });
  });
}
