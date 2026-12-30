#!/usr/bin/env node
/**
 * explainer-video · core/render/render-video.mjs
 * Deterministic frame-by-frame headless renderer -> H.264 MP4, Animated WebP preview, and WebP poster.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { startStaticServer, REPO_ROOT, isDirectCliRun } from "./server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./browser.mjs";
import { resolveFfmpegBin, detectFfmpegCapabilities, getH264EncodeArgs } from "./ffmpeg.mjs";

export async function renderExplainer({
  target,
  aspect = "16:9",
  fps = 30,
  duration = null,
  startTime = 0,
  scale = 1,
  outMp4 = null,
  outWebp = null,
  webpFps = 15,
  webpWidth = 640,
  webpDuration = 5.0,
  webpTrailer = false,
  outPoster = null,
  posterTime = null,
  posterWidth = 960,
  audioPath = null,
  syncedCues = null,
  workers = 1,
  browserInstance = null,
} = {}) {
  const resolved = resolveTargetUrl(target, "", REPO_ROOT);
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount });
  const ownBrowser = !browserInstance;
  const browser = browserInstance || (await launchHeadlessBrowser());

  const normAspect = aspect.replace("x", ":") === "9:16" ? "9:16" : "16:9";
  const baseW = normAspect === "9:16" ? 1080 : 1920;
  const baseH = normAspect === "9:16" ? 1920 : 1080;
  const viewW = Math.round(baseW * scale);
  const viewH = Math.round(baseH * scale);

  try {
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

    const applySyncedCuesToPage = async (targetPage) => {
      if (!Array.isArray(syncedCues) || syncedCues.length === 0) return;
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

    const pageMeta = await page.evaluate(() => ({
      duration: window.DUR || (window.EXPLAINER_META && window.EXPLAINER_META.duration) || 12,
      id: (window.EXPLAINER_META && window.EXPLAINER_META.id) || "explainer",
      title: (window.EXPLAINER_META && window.EXPLAINER_META.title) || "",
    }));

    const totalDur = duration !== null ? Number(duration) : Number(pageMeta.duration) - startTime;

    // 1. Capture Poster if requested
    if (outPoster) {
      fs.mkdirSync(path.dirname(path.resolve(outPoster)), { recursive: true });
      const pTime = posterTime !== null ? Number(posterTime) : Math.min(pageMeta.duration * 0.42, 4.2);
      await page.evaluate((t) => window.seekTo(t), pTime);
      const pngBuf = await page.screenshot({ type: "png" });
      const absPoster = path.resolve(outPoster);
      if (absPoster.toLowerCase().endsWith(".png")) {
        fs.writeFileSync(absPoster, pngBuf);
      } else {
        const ffmpegBin = resolveFfmpegBin();
        const caps = detectFfmpegCapabilities(ffmpegBin);
        if (caps.hasLibwebp) {
          const tmpPng = path.join(os.tmpdir(), `poster-${Date.now()}-${Math.random().toString(36).slice(2)}.png`);
          fs.writeFileSync(tmpPng, pngBuf);
          convertPngToWebp(tmpPng, absPoster, posterWidth, ffmpegBin);
          fs.unlinkSync(tmpPng);
        } else {
          // Browser-native Google libwebp fallback when FFmpeg lacks libwebp encoder
          const webpB64 = await page.evaluate(
            async ({ pngB64, maxW }) => {
              const img = new Image();
              img.src = `data:image/png;base64,${pngB64}`;
              await img.decode();
              const outW = maxW > 0 && img.naturalWidth > maxW ? Math.round(maxW) : img.naturalWidth;
              const outH = Math.round((img.naturalHeight * outW) / Math.max(1, img.naturalWidth));
              const c = document.createElement("canvas");
              c.width = outW;
              c.height = outH;
              c.getContext("2d").drawImage(img, 0, 0, outW, outH);
              return c.toDataURL("image/webp", 0.9).split(",")[1];
            },
            { pngB64: pngBuf.toString("base64"), maxW: posterWidth }
          );
          fs.writeFileSync(absPoster, Buffer.from(webpB64, "base64"));
        }
      }
    }

    // 2. Capture Animated WebP preview if requested
    if (outWebp) {
      fs.mkdirSync(path.dirname(path.resolve(outWebp)), { recursive: true });
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-webp-"));
      if (webpTrailer && pageMeta.duration >= 14) {
        // Multi-Act Highlight Trailer: sample 3 distinct shots (16%, 50%, 82% of film) so cards show full multi-shot variety!
        const d = pageMeta.duration;
        const shotDur = webpDuration / 3;
        const anchors = [Math.max(0.8, d * 0.14), d * 0.46, Math.min(d - shotDur - 0.3, d * 0.78)];
        const framesPerShot = Math.max(6, Math.round(shotDur * webpFps));
        let frameIdx = 0;
        for (const anchor of anchors) {
          for (let s = 0; s < framesPerShot; s++) {
            const t = clampTime(anchor + s / webpFps, 0, d - 0.05);
            await page.evaluate((sec) => window.seekTo(sec), t);
            const jpg = await page.screenshot({ type: "jpeg", quality: 88 });
            fs.writeFileSync(path.join(tmpDir, `f_${String(frameIdx++).padStart(4, "0")}.jpg`), jpg);
          }
        }
      } else {
        const clipDur = Math.min(webpDuration, pageMeta.duration - startTime);
        const frameCount = Math.max(8, Math.round(clipDur * webpFps));
        for (let i = 0; i < frameCount; i++) {
          const t = startTime + i / webpFps;
          await page.evaluate((sec) => window.seekTo(sec), t);
          const jpg = await page.screenshot({ type: "jpeg", quality: 88 });
          fs.writeFileSync(path.join(tmpDir, `f_${String(i).padStart(4, "0")}.jpg`), jpg);
        }
      }
      assembleAnimatedWebp(tmpDir, path.resolve(outWebp), webpFps, webpWidth);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // 3. Render Full H.264 MP4 Video if requested
    if (outMp4) {
      const ffmpegBin = resolveFfmpegBin();
      const absOut = path.resolve(outMp4);
      fs.mkdirSync(path.dirname(absOut), { recursive: true });
      const totalFrames = Math.max(1, Math.round(totalDur * fps));
      const numWorkers = Math.max(1, Math.min(Number(workers) || 1, 6));

      const encodeSegment = async (segPage, segStartFrame, segEndFrame, segOutPath, ffThreads = 0) => {
        const ffArgs = [
          "-y",
          "-f",
          "image2pipe",
          "-vcodec",
          "mjpeg",
          "-framerate",
          String(fps),
          "-i",
          "-",
        ];
        if (viewW % 2 !== 0 || viewH % 2 !== 0) {
          ffArgs.push("-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2");
        }
        ffArgs.push(...getH264EncodeArgs(ffmpegBin, { ffThreads }));
        ffArgs.push("-movflags", "+faststart", segOutPath);

        await new Promise((resolve, reject) => {
          const ff = spawn(ffmpegBin, ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
          let errLog = "";
          ff.stderr.on("data", (d) => (errLog += d.toString()));
          ff.on("error", reject);
          ff.on("close", (code) => {
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg exited with code ${code}: ${errLog.slice(-500)}`));
          });

          (async () => {
            try {
              for (let f = segStartFrame; f < segEndFrame; f++) {
                const t = startTime + f / fps;
                await segPage.evaluate((sec) => window.seekTo(sec), t);
                const buf = await segPage.screenshot({ type: "jpeg", quality: 92 });
                if (!ff.stdin.write(buf)) {
                  await new Promise((r) => ff.stdin.once("drain", r));
                }
              }
              ff.stdin.end();
            } catch (e) {
              ff.kill("SIGKILL");
              reject(e);
            }
          })();
        });
      };

      if (numWorkers > 1 && totalFrames >= numWorkers * 60) {
        const segDir = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-seg-"));
        try {
          const baseLen = Math.floor(totalFrames / numWorkers);
          const extra = totalFrames % numWorkers;
          const ranges = [];
          let cursor = 0;
          for (let w = 0; w < numWorkers; w++) {
            const len = baseLen + (w < extra ? 1 : 0);
            ranges.push({ idx: w, startF: cursor, endF: cursor + len, path: path.join(segDir, `seg_${w}.mp4`) });
            cursor += len;
          }

          await Promise.all(
            ranges.map(async (seg) => {
              if (seg.idx === 0) {
                await encodeSegment(page, seg.startF, seg.endF, seg.path, 2);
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
                await encodeSegment(wPage, seg.startF, seg.endF, seg.path, 2);
                await wCtx.close();
              } finally {
                await wBrowser.close();
              }
            })
          );

          const concatFile = path.join(segDir, "concat.txt");
          fs.writeFileSync(
            concatFile,
            ranges.map((r) => `file '${r.path.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n") + "\n",
            "utf-8"
          );

          if (audioPath && fs.existsSync(audioPath)) {
            execFileSync(
              ffmpegBin,
              [
                "-y",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                concatFile,
                "-i",
                path.resolve(audioPath),
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-shortest",
                "-movflags",
                "+faststart",
                absOut,
              ],
              { stdio: "ignore" }
            );
          } else {
            execFileSync(
              ffmpegBin,
              ["-y", "-f", "concat", "-safe", "0", "-i", concatFile, "-c:v", "copy", "-movflags", "+faststart", absOut],
              { stdio: "ignore" }
            );
          }
        } finally {
          try {
            fs.rmSync(segDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
          } catch {
            // ignore transient lock on Windows temp cleanup
          }
        }
      } else {
        const tmpSilent = audioPath ? `${absOut}.silent.mp4` : absOut;
        await encodeSegment(page, 0, totalFrames, tmpSilent, 0);

        if (audioPath && fs.existsSync(audioPath)) {
          execFileSync(ffmpegBin, [
            "-y",
            "-i",
            tmpSilent,
            "-i",
            path.resolve(audioPath),
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            absOut,
          ], { stdio: "ignore" });
          fs.unlinkSync(tmpSilent);
        }
      }
    }

    await context.close();
    return { meta: pageMeta, aspect: normAspect, outMp4, outWebp, outPoster };
  } finally {
    if (ownBrowser) await browser.close();
    await srv.close();
  }
}

function clampTime(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function convertPngToWebp(inPng, outWebp, targetWidth, ffmpegBin = resolveFfmpegBin()) {
  const vf = targetWidth > 0 ? ["-vf", `scale=${Math.round(targetWidth)}:-1:flags=lanczos`] : [];
  execFileSync(
    ffmpegBin,
    ["-y", "-i", inPng, ...vf, "-c:v", "libwebp", "-quality", "88", "-compression_level", "4", outWebp],
    { stdio: "ignore" }
  );
}

function assembleAnimatedWebp(framesDir, outWebp, fps, targetWidth, ffmpegBin = resolveFfmpegBin()) {
  const vf = targetWidth > 0 ? ["-vf", `scale=${Math.round(targetWidth)}:-1:flags=lanczos`] : [];
  execFileSync(
    ffmpegBin,
    [
      "-y",
      "-framerate",
      String(fps),
      "-i",
      path.join(framesDir, "f_%04d.jpg"),
      ...vf,
      "-c:v",
      "libwebp_anim",
      "-loop",
      "0",
      "-quality",
      "78",
      "-compression_level",
      "3",
      outWebp,
    ],
    { stdio: "ignore" }
  );
}

// CLI entrypoint
if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--help") || args.includes("-h")) {
    console.log(`Usage: node core/render/render-video.mjs <style-or-html> [options]
Options:
  --aspect <16:9|9:16>    Canvas aspect ratio (default: 16:9)
  --fps <number>          Video frame rate (default: 30)
  --duration <sec>        Override render duration in seconds
  --scale <number>        Viewport scale factor (default: 1)
  --out <path.mp4>        Output MP4 file path
  --webp <path.webp>      Output looping animated WebP preview path
  --webp-width <px>       Animated WebP width (default: 640)
  --webp-dur <sec>        Animated WebP duration (default: 5.0)
  --poster <path.webp>    Output static WebP poster path
  --poster-time <sec>     Timestamp for poster frame
  --audio <path.wav>      Optional audio track to mux into MP4
  --workers <1..6>        Parallel headless render workers (default: 1)`);
    process.exit(0);
  }

  const getOpt = (flag, def = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : def;
  };

  const target = args[0];
  const outMp4 = getOpt("--out");
  const outWebp = getOpt("--webp");
  const outPoster = getOpt("--poster");

  renderExplainer({
    target,
    aspect: getOpt("--aspect", "16:9"),
    fps: Number(getOpt("--fps", "30")),
    duration: getOpt("--duration") ? Number(getOpt("--duration")) : null,
    scale: Number(getOpt("--scale", "1")),
    outMp4,
    outWebp,
    webpWidth: Number(getOpt("--webp-width", "640")),
    webpDuration: Number(getOpt("--webp-dur", "5.0")),
    outPoster,
    posterTime: getOpt("--poster-time") ? Number(getOpt("--poster-time")) : null,
    audioPath: getOpt("--audio"),
    workers: Number(getOpt("--workers", "1")),
  })
    .then((res) => {
      console.log(JSON.stringify({ ok: true, id: res.meta.id, aspect: res.aspect, outMp4, outWebp, outPoster }));
    })
    .catch((err) => {
      console.error("Render failed:", err.message);
      process.exit(1);
    });
}
