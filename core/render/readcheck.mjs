#!/usr/bin/env node
/**
 * explainer-video · core/render/readcheck.mjs
 * Automated Visual QA Gate:
 * 1. Verifies text bounding boxes stay inside viewport bounds (no clipped edges) on BOTH 16:9 and 9:16.
 * 2. Detects accidental text-on-text overlap collisions.
 * 3. Verifies frame motion variance (catches blank/black renders and frozen slideshows).
 */

import { startStaticServer, REPO_ROOT, isDirectCliRun } from "./server.mjs";
import { launchHeadlessBrowser, resolveTargetUrl } from "./browser.mjs";

function overlapMetrics(a, b) {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  const iw = Math.max(0, ix1 - ix0);
  const ih = Math.max(0, iy1 - iy0);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
  const areaB = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
  return inter / Math.min(areaA, areaB);
}

export async function runReadcheck({
  target = null,
  htmlContent = null,
  aspects = ["16:9", "9:16"],
  samples = 8,
  browserInstance = null,
} = {}) {
  const useMemory = typeof htmlContent === "string" && htmlContent.trim().length > 0;
  const resolved = useMemory
    ? { urlPath: "/__ephemeral__/scene.html", extraMount: null, extraQuery: "" }
    : resolveTargetUrl(target, "", REPO_ROOT);
  const memoryRoutes = useMemory
    ? { "/__ephemeral__/scene.html": { contentType: "text/html; charset=utf-8", body: htmlContent } }
    : null;
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: resolved.extraMount, memoryRoutes });
  const ownBrowser = !browserInstance;
  const browser = browserInstance || (await launchHeadlessBrowser());

  const report = {
    target: useMemory ? "(in-memory)" : target,
    passed: true,
    aspects: {},
  };

  try {
    for (const aspect of aspects) {
      const baseW = aspect === "9:16" ? 1080 : 1920;
      const baseH = aspect === "9:16" ? 1920 : 1080;
      const context = await browser.newContext({ viewport: { width: baseW, height: baseH }, deviceScaleFactor: 0.5 });
      const page = await context.newPage();

      const pageErrors = [];
      page.on("pageerror", (e) => pageErrors.push(e.message));

      const extraQ = resolved.extraQuery ? `&${resolved.extraQuery}` : "";
      const url = `${srv.baseUrl}${resolved.urlPath}?aspect=${encodeURIComponent(aspect)}&capture=1${extraQ}`;
      await page.goto(url, { waitUntil: "networkidle", timeout: 25000 });
      await page.waitForFunction(() => window.READY === true && typeof window.__EXPLAINER_READCHECK__ === "function", null, {
        timeout: 12000,
      });

      const dur = await page.evaluate(() => window.DUR || 12);
      const issues = [];
      if (pageErrors.length) {
        issues.push(...pageErrors.map((m) => `JS pageerror: ${m}`));
      }

      const shotBase64 = [];

      for (let i = 0; i < samples; i++) {
        const t = Number((((i + 0.45) / samples) * dur).toFixed(2));
        const snap = await page.evaluate((sec) => window.__EXPLAINER_READCHECK__(sec), t);

        const edgePad = 14;
        for (const box of snap.texts) {
          if (box.alpha < 0.45) continue;
          if (box.x0 < edgePad || box.x1 > snap.width - edgePad || box.y0 < edgePad || box.y1 > snap.height - edgePad) {
            issues.push(
              `[t=${t}s ${aspect}] Text out of frame bounds: "${box.text.slice(0, 32)}" (${box.x0},${box.y0})-(${box.x1},${box.y1}) vs ${snap.width}x${snap.height}`
            );
          }
        }

        for (let a = 0; a < snap.texts.length; a++) {
          for (let b = a + 1; b < snap.texts.length; b++) {
            const ta = snap.texts[a];
            const tb = snap.texts[b];
            if (ta.alpha < 0.55 || tb.alpha < 0.55) continue;
            if (ta.role === "stamp" || tb.role === "stamp") continue;
            const ratio = overlapMetrics(ta, tb);
            if (ratio > 0.32) {
              issues.push(
                `[t=${t}s ${aspect}] Text collision (${Math.round(ratio * 100)}%): "${ta.text.slice(0, 24)}" overlaps "${tb.text.slice(0, 24)}"`
              );
            }
          }
        }

        if (i === 1 || i === Math.floor(samples / 2) || i === samples - 1) {
          const jpgBuf = await page.screenshot({ type: "jpeg", quality: 75 });
          shotBase64.push(jpgBuf.toString("base64"));
        }
      }

      // Check image luminance variance & motion delta directly in headless Chromium (zero Python/NumPy/Pillow)
      const visualStats = await checkImageMotionAndContrast(page, shotBase64);

      if (visualStats.minStd < 4.5) {
        issues.push(`[${aspect}] Blank or near-uniform frame detected (pixel std=${visualStats.minStd.toFixed(2)})`);
      }
      if (visualStats.maxDiff < 1.2) {
        issues.push(`[${aspect}] Frozen/static output detected across timeline (motion diff=${visualStats.maxDiff.toFixed(2)})`);
      }

      const aspectPassed = issues.length === 0;
      if (!aspectPassed) report.passed = false;

      report.aspects[aspect] = {
        passed: aspectPassed,
        duration: dur,
        minPixelStd: Number(visualStats.minStd.toFixed(2)),
        maxMotionDiff: Number(visualStats.maxDiff.toFixed(2)),
        issues,
      };

      await context.close();
    }

    return report;
  } finally {
    if (ownBrowser) await browser.close();
    await srv.close();
  }
}

async function checkImageMotionAndContrast(page, shotsBase64) {
  return page.evaluate(async (encodedFrames) => {
    const lumaArrays = [];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    for (const b64 of encodedFrames) {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${b64}`;
      await img.decode();
      if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const n = canvas.width * canvas.height;
      const gray = new Float32Array(n);
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      }
      lumaArrays.push(gray);
    }

    if (lumaArrays.length === 0) return { minStd: 0.0, maxDiff: 0.0 };

    let minStd = Infinity;
    for (const arr of lumaArrays) {
      let sum = 0;
      for (let i = 0; i < arr.length; i++) sum += arr[i];
      const mean = sum / arr.length;
      let sq = 0;
      for (let i = 0; i < arr.length; i++) {
        const d = arr[i] - mean;
        sq += d * d;
      }
      const std = Math.sqrt(sq / arr.length);
      if (std < minStd) minStd = std;
    }

    let maxDiff = lumaArrays.length > 1 ? 0.0 : 10.0;
    for (let k = 0; k < lumaArrays.length - 1; k++) {
      const a = lumaArrays[k];
      const b = lumaArrays[k + 1];
      const len = Math.min(a.length, b.length);
      let diffSum = 0;
      for (let i = 0; i < len; i++) diffSum += Math.abs(b[i] - a[i]);
      const meanDiff = diffSum / Math.max(1, len);
      if (meanDiff > maxDiff) maxDiff = meanDiff;
    }

    return { minStd, maxDiff };
  }, shotsBase64);
}

if (isDirectCliRun(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node core/render/readcheck.mjs <style-or-html> [--aspect 16:9|9:16|both]");
    process.exit(1);
  }
  const target = args[0];
  const aspectIdx = args.indexOf("--aspect");
  const aspectOpt = aspectIdx >= 0 ? args[aspectIdx + 1] : "both";
  const aspects = aspectOpt === "both" ? ["16:9", "9:16"] : [aspectOpt];

  runReadcheck({ target, aspects })
    .then((rep) => {
      console.log(JSON.stringify(rep, null, 2));
      if (!rep.passed) process.exit(1);
    })
    .catch((err) => {
      console.error("Readcheck error:", err.message);
      process.exit(1);
    });
}
