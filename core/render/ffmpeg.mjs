/**
 * explainer-video · core/render/ffmpeg.mjs
 * Cross-platform FFmpeg binary discovery & H.264 / WebP encoder capability detection.
 * Automatically discovers FFmpeg on PATH, FFMPEG_PATH env, or common Windows/macOS install locations
 * (including Krita's bundled FFmpeg) and gracefully selects libx264 -> libopenh264 -> h264_mf.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

let _cachedBin = undefined;
let _cachedCaps = null;

function isRunnableFfmpeg(binPath) {
  try {
    const res = spawnSync(binPath, ["-version"], {
      stdio: "ignore",
      windowsHide: true,
      timeout: 4000,
    });
    return !res.error && res.status === 0;
  } catch {
    return false;
  }
}

export function findFfmpegExecutable() {
  if (_cachedBin !== undefined) return _cachedBin;

  const envCandidates = [process.env.FFMPEG_PATH, process.env.FFMPEG_BIN].filter(Boolean);
  for (const c of envCandidates) {
    if (fs.existsSync(c) && isRunnableFfmpeg(c)) {
      _cachedBin = path.resolve(c);
      return _cachedBin;
    }
  }

  if (isRunnableFfmpeg("ffmpeg")) {
    _cachedBin = "ffmpeg";
    return _cachedBin;
  }

  const candidates = [];
  const platform = os.platform();

  if (platform === "win32") {
    const pf = process.env["PROGRAMFILES"] || "C:\\Program Files";
    const pf86 = process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)";
    const local = process.env["LOCALAPPDATA"] || "";
    const home = os.homedir();
    candidates.push(
      "C:\\ffmpeg\\bin\\ffmpeg.exe",
      path.join(pf, "ffmpeg\\bin\\ffmpeg.exe"),
      path.join(pf86, "ffmpeg\\bin\\ffmpeg.exe"),
      path.join(local, "Microsoft\\WinGet\\Links\\ffmpeg.exe"),
      path.join(home, "scoop\\shims\\ffmpeg.exe"),
      "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe",
      path.join(pf, "Krita (x64)\\bin\\ffmpeg.exe"),
      path.join(pf, "ImageMagick\\ffmpeg.exe")
    );
  } else if (platform === "darwin") {
    candidates.push("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg");
  } else {
    candidates.push("/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/snap/bin/ffmpeg");
  }

  for (const c of candidates) {
    if (c && fs.existsSync(c) && isRunnableFfmpeg(c)) {
      _cachedBin = path.resolve(c);
      return _cachedBin;
    }
  }

  _cachedBin = null;
  return null;
}

export function resolveFfmpegBin() {
  const bin = findFfmpegExecutable();
  if (!bin) {
    throw new Error(
      "FFmpeg executable not found on PATH or standard install locations. Install FFmpeg or set FFMPEG_PATH=/path/to/ffmpeg."
    );
  }
  return bin;
}

export function detectFfmpegCapabilities(bin = resolveFfmpegBin()) {
  if (_cachedCaps && _cachedCaps.bin === bin) return _cachedCaps;

  const res = spawnSync(bin, ["-hide_banner", "-encoders"], {
    encoding: "utf-8",
    windowsHide: true,
    timeout: 6000,
  });
  const out = `${res.stdout || ""}\n${res.stderr || ""}`;
  _cachedCaps = {
    bin,
    hasLibx264: /\blibx264\b/.test(out),
    hasOpenH264: /\blibopenh264\b/.test(out),
    hasH264Mf: /\bh264_mf\b/.test(out),
    hasLibwebp: /\blibwebp\b/.test(out),
    hasLibwebpAnim: /\blibwebp_anim\b/.test(out),
  };
  return _cachedCaps;
}

export function getH264EncodeArgs(bin = resolveFfmpegBin(), { ffThreads = 0 } = {}) {
  const caps = detectFfmpegCapabilities(bin);
  if (caps.hasLibx264) {
    const preset = process.env.FFMPEG_PRESET || "fast";
    const crf = process.env.FFMPEG_CRF || "18";
    const args = [
      "-c:v", "libx264",
      "-preset", preset,
      "-crf", crf,
      "-pix_fmt", "yuv420p",
      "-video_track_timescale", "60000",
    ];
    if (ffThreads > 0) args.push("-threads", String(ffThreads));
    return args;
  }
  if (caps.hasOpenH264) {
    return [
      "-c:v", "libopenh264",
      "-b:v", "8M",
      "-maxrate", "10M",
      "-bufsize", "16M",
      "-g", "60",
      "-pix_fmt", "yuv420p",
      "-video_track_timescale", "60000",
    ];
  }
  if (caps.hasH264Mf) {
    return [
      "-c:v", "h264_mf",
      "-b:v", "8M",
      "-pix_fmt", "yuv420p",
      "-video_track_timescale", "60000",
    ];
  }
  throw new Error(`FFmpeg at ${bin} has no H.264 encoder (need libx264, libopenh264, or h264_mf).`);
}
