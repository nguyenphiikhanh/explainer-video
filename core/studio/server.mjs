#!/usr/bin/env node
/**
 * explainer-video · core/studio/server.mjs
 * Standalone Web Mini Studio Backend (Hướng B) with Codex CLI + MCP Server + Zero-Disk MP4 Streaming.
 *
 * Flow:
 * 1. Serves Mini Studio Web UI + style WebP previews + 33 voice MP3 auditions.
 * 2. Accepts POST /api/jobs { voice, style, aspect, fps, speed, workers, content, mode, codexModel }.
 * 3. In "codex" mode: spawns `codex exec --ephemeral --sandbox read-only --json` wired directly to
 *    `core/mcp/server.mjs` via inline `-c mcp_servers.explainer_video_studio...` config.
 *    Codex reads STYLE.md/demo, measures VieNeu-TTS timings, runs Readcheck QA in RAM, and submits
 *    the finished HTML straight into this server's RAM via POST /internal/jobs/:id/scene.
 * 4. Runs `buildStreamingFilm` (zero-disk fMP4 pipe from FFmpeg stdout into RAM Buffer).
 * 5. Streams MP4 straight to the browser via GET /api/jobs/:id/stream.mp4?consume=1 and immediately
 *    purges the RAM buffer on finish (0 bytes left on server disk or RAM).
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { listVieNeuVoices } from "../audio/vieneu-tts.mjs";
import { buildStreamingFilm } from "../render/stream-film.mjs";
import { REPO_ROOT, isDirectCliRun } from "../render/server.mjs";
import {
  claimKeyOnce,
  verifySessionToken,
  logoutSessionToken,
  listAccessKeys,
  resolveKeysFilePath,
} from "./keys.mjs";

const SESSION_COOKIE = "studio_session";
const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days on the bound browser

function parseCookies(req) {
  const out = {};
  const header = String(req.headers.cookie || "");
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function getClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || "";
}

function buildSessionCookieHeader(req, token, maxAgeSec = SESSION_MAX_AGE_SEC) {
  const isHttps =
    String(req.headers["x-forwarded-proto"] || "").toLowerCase() === "https" ||
    Boolean(req.socket && req.socket.encrypted);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const MCP_SERVER_PATH = path.join(REPO_ROOT, "core", "mcp", "server.mjs");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
};

const jobs = new Map();
const activeJobs = new Set();
const pendingQueue = [];
const statusClients = new Set();
const MAX_CONCURRENT_JOBS = Math.max(1, Number(process.env.STUDIO_MAX_CONCURRENT || 1));
const MAX_QUEUE_SIZE = Math.max(1, Number(process.env.STUDIO_MAX_QUEUE || 10));
const MAX_BODY_BYTES = 16 * 1024 * 1024; // 16 MB for HTML scene callbacks
const JOB_TTL_MS = 3 * 60 * 1000; // Purge unconsumed RAM video after 3 min
const MAX_JOB_AGE_MS = 20 * 60 * 1000;
let lastStatusBroadcastMs = 0;

function detectCodexCli() {
  const res = spawnSync("codex", ["--version"], { encoding: "utf-8", timeout: 4000, windowsHide: true });
  if (!res.error && res.status === 0) {
    return { available: true, version: (res.stdout || "").trim() || "codex" };
  }
  return { available: false, version: null };
}

function loadStylesCatalog() {
  const stylesDir = path.join(REPO_ROOT, "styles");
  if (!fs.existsSync(stylesDir)) return [];
  const styles = [];
  for (const ent of fs.readdirSync(stylesDir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const jsonPath = path.join(stylesDir, ent.name, "style.json");
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
      const staticCard = path.join(REPO_ROOT, "docs", "cards", `${data.id}.webp`);
      const animCard = path.join(REPO_ROOT, "docs", "cards", `${data.id}-anim.webp`);
      styles.push({
        id: data.id,
        order: data.order || 999,
        title: data.titleVi || data.titleEn || data.id,
        titleEn: data.titleEn || data.id,
        tagline: data.taglineVi || data.taglineEn || "",
        defaultAspect: data.defaultAspect || "16:9",
        bgm: data.bgm || "editorial_pulse",
        palette: Array.isArray(data.palette) ? data.palette : [],
        cardStatic: fs.existsSync(staticCard) ? `/cards/${data.id}.webp` : null,
        cardAnim: fs.existsSync(animCard) ? `/cards/${data.id}-anim.webp` : null,
      });
    } catch {
      // ignore invalid draft
    }
  }
  styles.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return styles;
}

function loadVoicesCatalog() {
  const info = listVieNeuVoices();
  return info.voices.map((v) => {
    const sampleMp3 = path.join(REPO_ROOT, "docs", "audio", "voices", `${v.id}.mp3`);
    return {
      ...v,
      previewAudio: fs.existsSync(sampleMp3) ? `/audio/voices/${v.id}.mp3` : null,
    };
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": String(Buffer.byteLength(body)),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload exceeds limit."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf-8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err.message}`));
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(req, res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const rangeHeader = req.headers.range;

  if (rangeHeader && totalSize > 0) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(Number(m[2]), totalSize - 1) : totalSize - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < totalSize) {
        res.writeHead(206, {
          "Content-Type": mime,
          "Content-Range": `bytes ${start}-${end}/${totalSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
          "Cache-Control": "no-store",
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": String(totalSize),
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(filePath).pipe(res);
}

function emitJobEvent(job, eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  if (eventName === "log") {
    job.logs.push(data);
    if (job.logs.length > 200) job.logs.shift();
  }
  for (const client of job.clients) {
    try {
      client.write(payload);
    } catch {
      job.clients.delete(client);
    }
  }
}

function pushLog(job, text, level = "info") {
  emitJobEvent(job, "log", { ts: new Date().toISOString(), level, text });
}

function getSystemStatusSnapshot() {
  return {
    busy: activeJobs.size > 0,
    maxConcurrent: MAX_CONCURRENT_JOBS,
    maxQueue: MAX_QUEUE_SIZE,
    activeCount: activeJobs.size,
    waitingCount: pendingQueue.length,
    activeJobs: Array.from(activeJobs).map((j) => ({
      id: j.id.slice(0, 8),
      style: j.params.style,
      voice: j.params.voice,
      aspect: j.params.aspect,
      stage: (j.progress && j.progress.stage) || "running",
      percent: (j.progress && j.progress.percent) || 0,
      detail: (j.progress && j.progress.detail) || "Đang xử lý...",
      startedAt: j.startedAt || j.createdAt,
    })),
  };
}

function broadcastSystemStatus({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastStatusBroadcastMs < 750) return;
  lastStatusBroadcastMs = now;
  const snapshot = getSystemStatusSnapshot();
  const frame = `event: status\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of statusClients) {
    try {
      res.write(frame);
    } catch {
      statusClients.delete(res);
    }
  }
  if (pendingQueue.length > 0) {
    notifyQueuedJobs(snapshot);
  }
}

function notifyQueuedJobs(snapshot = getSystemStatusSnapshot()) {
  const lead = snapshot.activeJobs[0] || null;
  const activeHint = lead ? ` (${lead.style} · ${lead.percent}%)` : "";
  for (let i = 0; i < pendingQueue.length; i++) {
    const qJob = pendingQueue[i];
    const position = i + 1;
    qJob.queuePosition = position;
    const detail = `Hệ thống đang render video khác${activeHint} — yêu cầu của bạn đang chờ ở vị trí #${position}/${pendingQueue.length}, vui lòng đợi...`;
    qJob.progress = { stage: "queued", percent: 0, detail, queuePosition: position };
    emitJobEvent(qJob, "queued", {
      position,
      waitingCount: pendingQueue.length,
      activeCount: snapshot.activeCount,
      activeSummary: lead,
      detail,
    });
  }
}

function pushProgress(job, payload) {
  const prevStage = job.progress && job.progress.stage;
  job.progress = payload;
  emitJobEvent(job, "progress", payload);
  if (activeJobs.has(job)) {
    broadcastSystemStatus({ force: prevStage !== payload.stage });
  }
}

function extractHtmlFromText(text) {
  const s = String(text || "");
  const fenced = /```html\s*([\s\S]*?)```/i.exec(s);
  if (fenced && fenced[1] && /<html[\s>]|<!doctype\s+html>/i.test(fenced[1])) {
    return fenced[1].trim();
  }
  const rawIdx = s.search(/<!doctype\s+html>|<html[\s>]/i);
  if (rawIdx >= 0) {
    const endIdx = s.toLowerCase().lastIndexOf("</html>");
    if (endIdx > rawIdx) {
      return s.slice(rawIdx, endIdx + 7).trim();
    }
  }
  return null;
}

function buildCodexPrompt({ voice, style, aspect, fps, speed, content }) {
  return [
    `Sử dụng giọng đọc ${voice} và style ${style} để tạo video với nội dung:`,
    content,
    "",
    "---",
    "HƯỚNG DẪN KỸ THUẬT CHO CODEX (BẮT BUỘC DÙNG MCP `explainer_video_studio`, KHÔNG GHI FILE RA ĐĨA):",
    `1. Tỷ lệ mục tiêu: ${aspect} · FPS: ${fps} · Giọng đọc: ${voice} · Tốc độ đọc: ${speed}x.`,
    `2. Gọi MCP tool \`get_style_spec\` với \`{ "styleId": "${style}", "includeDemo": true }\` để nắm rõ bảng màu, layout, thư viện \`/core/runtime/...\`, \`window.EXPLAINER_META\`, \`window.seekTo(t)\`, \`window.READY = true\`, và \`window.__EXPLAINER_READCHECK__\`.`,
    `3. Chia nội dung tiếng Việt thành các câu phụ đề ngắn gọn, tự nhiên rồi gọi MCP tool \`measure_tts_timing\` với \`{ "voice": "${voice}", "speed": ${speed}, "cues": [...] }\` để lấy thời gian bắt đầu/kết thúc chính xác từng câu.`,
    "4. Tự viết hoàn chỉnh một tệp HTML duy nhất (<!DOCTYPE html>...) bám sát đặc trưng mỹ thuật và thư viện của demo mẫu (ví dụ `/core/runtime/story-kit.js`, `/core/runtime/satire-kit.js`, `/core/runtime/cinema.js`, `/core/runtime/motion.js`), vẽ nhiều cảnh sinh động có nhân vật tương tác, đạo cụ/sự vật cụ thể theo đúng câu chuyện, phụ đề đồng bộ mượt mà, `window.EXPLAINER_META` (`id`, `title`, `lang: \"vi\"`, `voice`, `speed`, `bgm`, `duration`, `narration`, `captions` có `start`/`end`, `events` Foley SFX) và `window.seekTo(t)` thuần xác định.",
    `5. Gọi MCP tool \`validate_scene_html\` với \`{ "html": "...", "aspect": "${aspect}" }\` để kiểm tra Readcheck QA trong RAM; nếu có lỗi tràn chữ/chồng chữ/JS thì sửa ngay.`,
    "6. Cuối cùng, gọi MCP tool `submit_scene_html` với `{ \"html\": \"...\", \"title\": \"...\", \"summary\": \"...\" }` để nộp thẳng mã HTML vào RAM của Mini Studio để render & stream MP4 trực tiếp cho người dùng (không tạo file trên máy).",
  ].join("\n");
}

function tomlString(v) {
  return JSON.stringify(String(v));
}

function runCodexWithMcp(job, baseUrl) {
  return new Promise((resolve, reject) => {
    const { voice, style, aspect, fps, speed, content, codexModel } = job.params;
    const prompt = buildCodexPrompt({ voice, style, aspect, fps, speed, content });
    const callbackUrl = `${baseUrl}/internal/jobs/${job.id}/scene`;

    const args = [
      "exec",
      "--ignore-user-config",
      "--ephemeral",
      "--sandbox",
      "read-only",
      "--json",
      "-C",
      REPO_ROOT,
      "-c",
      `mcp_servers.explainer_video_studio.command=${tomlString(process.execPath)}`,
      "-c",
      `mcp_servers.explainer_video_studio.args=[${tomlString(MCP_SERVER_PATH)}]`,
      "-c",
      `mcp_servers.explainer_video_studio.env.STUDIO_CALLBACK_URL=${tomlString(callbackUrl)}`,
      "-c",
      `mcp_servers.explainer_video_studio.env.STUDIO_JOB_TOKEN=${tomlString(job.token)}`,
    ];

    if (codexModel && codexModel.trim()) {
      args.push("-m", codexModel.trim());
    }

    pushLog(job, `Khởi chạy Codex CLI (--ephemeral --sandbox read-only) kết nối MCP explainer_video_studio...`, "mcp");
    pushProgress(job, {
      stage: "codex",
      percent: 5,
      detail: "Codex đang khởi động và kết nối MCP Server...",
    });

    const child = spawn("codex", args, {
      cwd: REPO_ROOT,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env },
    });
    job.childProc = child;

    const onAbort = () => {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
    };
    job.abortController.signal.addEventListener("abort", onAbort, { once: true });

    let stdoutBuf = "";
    let stderrBuf = "";
    let lastAgentMessage = "";
    let turnError = null;
    let mcpStepCount = 0;

    child.stdout.on("data", (chunk) => {
      stdoutBuf += chunk.toString("utf-8");
      let nl;
      while ((nl = stdoutBuf.indexOf("\n")) >= 0) {
        const line = stdoutBuf.slice(0, nl).trim();
        stdoutBuf = stdoutBuf.slice(nl + 1);
        if (!line) continue;
        let ev;
        try {
          ev = JSON.parse(line);
        } catch {
          pushLog(job, line, "muted");
          continue;
        }

        if (ev.type === "thread.started") {
          pushLog(job, `Codex phiên tạm (ephemeral) đã sẵn sàng · thread ${ev.thread_id}`, "muted");
        } else if (ev.type === "item.started" && ev.item) {
          if (ev.item.type === "mcp_tool_call") {
            mcpStepCount++;
            const toolName = ev.item.tool || "mcp_tool";
            pushLog(job, `→ MCP gọi tool: ${toolName}`, "mcp");
            const pct = Math.min(28, 7 + mcpStepCount * 4);
            pushProgress(job, {
              stage: "codex",
              percent: pct,
              detail: `Codex đang gọi MCP tool: ${toolName}...`,
            });
          }
        } else if (ev.type === "item.completed" && ev.item) {
          if (ev.item.type === "mcp_tool_call") {
            const toolName = ev.item.tool || "mcp_tool";
            if (ev.item.error) {
              pushLog(job, `✕ MCP ${toolName} lỗi: ${ev.item.error.message || JSON.stringify(ev.item.error)}`, "err");
            } else {
              pushLog(job, `✓ MCP ${toolName} hoàn tất`, "ok");
            }
          } else if (ev.item.type === "agent_message" && ev.item.text) {
            lastAgentMessage = ev.item.text;
            const preview = ev.item.text.replace(/\s+/g, " ").slice(0, 140);
            pushLog(job, `Codex: ${preview}${ev.item.text.length > 140 ? "..." : ""}`, "info");
          } else if (ev.item.type === "error" && ev.item.message) {
            pushLog(job, `Codex cảnh báo: ${ev.item.message}`, "warn");
          }
        } else if (ev.type === "turn.failed" && ev.error) {
          turnError = ev.error.message || JSON.stringify(ev.error);
          pushLog(job, `Codex lỗi: ${turnError}`, "err");
        } else if (ev.type === "error" && ev.message) {
          turnError = ev.message;
          pushLog(job, `Codex lỗi: ${ev.message}`, "err");
        }
      }
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString("utf-8").trim();
      if (!text) return;
      stderrBuf += text + "\n";
      for (const l of text.split(/\r?\n/).slice(0, 4)) {
        if (l.trim()) pushLog(job, `[stderr] ${l.trim()}`, "muted");
      }
    });

    child.on("error", (err) => {
      job.abortController.signal.removeEventListener("abort", onAbort);
      job.childProc = null;
      reject(new Error(`Không thể chạy lệnh 'codex': ${err.message}`));
    });

    child.on("close", (code) => {
      job.abortController.signal.removeEventListener("abort", onAbort);
      job.childProc = null;

      if (job.abortController.signal.aborted) {
        const err = new Error("Tác vụ đã bị huỷ.");
        err.name = "AbortError";
        reject(err);
        return;
      }

      if (job.sceneHtml) {
        resolve({ html: job.sceneHtml, source: "mcp:submit_scene_html" });
        return;
      }

      const fallbackHtml = extractHtmlFromText(lastAgentMessage);
      if (fallbackHtml) {
        job.sceneHtml = fallbackHtml;
        pushLog(job, "Đã trích xuất mã HTML cảnh từ phản hồi cuối của Codex (fallback).", "ok");
        resolve({ html: fallbackHtml, source: "codex:message_fallback" });
        return;
      }

      const reason = turnError || stderrBuf.trim().slice(-400) || `Codex kết thúc với mã ${code} nhưng chưa nộp mã HTML cảnh.`;
      reject(new Error(reason));
    });

    // Write prompt to stdin cleanly (avoids CLI arg length limits for long Vietnamese stories)
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

async function executeJob(job, baseUrl) {
  try {
    const { mode, voice, style, aspect, fps, speed, workers } = job.params;
    let renderInput = { target: null, htmlContent: null };

    if (mode === "demo-stream") {
      pushLog(job, `Chế độ Test Stream nhanh: dùng cảnh mẫu của style '${style}' + giọng '${voice}'`, "mcp");
      renderInput.target = style;
    } else {
      const codexOut = await runCodexWithMcp(job, baseUrl);
      renderInput.htmlContent = codexOut.html;
      pushLog(job, `Đã nhận mã HTML cảnh (${codexOut.html.length} ký tự) từ ${codexOut.source} vào RAM.`, "ok");
    }

    if (job.abortController.signal.aborted) throw Object.assign(new Error("Đã huỷ"), { name: "AbortError" });

    // Scale renderer progress into 30% -> 99% when coming from Codex, or 5% -> 99% in demo mode
    const basePct = mode === "demo-stream" ? 5 : 30;
    const spanPct = 98 - basePct;

    const result = await buildStreamingFilm({
      target: renderInput.target,
      htmlContent: renderInput.htmlContent,
      aspect,
      fps,
      voice,
      speed,
      workers,
      skipQa: mode === "demo-stream",
      signal: job.abortController.signal,
      onProgress: (p) => {
        const mappedPct = Math.min(99, basePct + Math.round(((p.percent || 0) / 100) * spanPct));
        pushProgress(job, {
          stage: p.stage,
          percent: mappedPct,
          detail: p.detail,
        });
        if (p.stage === "tts" || p.stage === "audio_mix" || p.stage === "qa" || p.stage === "qa_warn" || p.stage === "mux") {
          pushLog(job, p.detail, p.stage === "qa_warn" ? "warn" : "info");
        }
      },
    });

    job.mp4Buffer = result.mp4Buffer;
    job.srtContent = result.srtContent || "";
    job.meta = {
      id: result.id,
      title: job.sceneTitle || result.title || `${style}-${voice}`,
      summary: job.sceneSummary || "",
      duration: result.duration,
      aspect: result.aspect,
      fps: result.fps,
      voice: result.voice,
      style,
      sizeBytes: result.sizeBytes,
      hasSrt: Boolean(job.srtContent),
      hasHtml: Boolean(job.sceneHtml),
    };
    job.status = "ready";
    job.expiresAt = Date.now() + JOB_TTL_MS;

    pushLog(
      job,
      `✓ Render fMP4 xong trong RAM (${(result.sizeBytes / (1024 * 1024)).toFixed(2)} MB · ${result.duration}s) — bắt đầu stream về client!`,
      "ok"
    );
    pushProgress(job, {
      stage: "stream",
      percent: 100,
      detail: "Đang stream MP4 trực tiếp về trình duyệt và giải phóng RAM server...",
    });
    emitJobEvent(job, "ready", {
      jobId: job.id,
      streamUrl: `/api/jobs/${job.id}/stream.mp4?consume=1`,
      rangeUrl: `/api/jobs/${job.id}/stream.mp4`,
      srtUrl: job.srtContent ? `/api/jobs/${job.id}/subtitles.srt` : null,
      htmlUrl: job.sceneHtml ? `/api/jobs/${job.id}/scene.html` : null,
      meta: job.meta,
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      job.status = "cancelled";
      pushLog(job, "Tác vụ đã được huỷ và giải phóng tài nguyên.", "warn");
      emitJobEvent(job, "cancelled", { message: "Tác vụ đã bị huỷ." });
    } else {
      job.status = "error";
      const message = err && err.message ? err.message : String(err);
      pushLog(job, `✕ Lỗi: ${message}`, "err");
      emitJobEvent(job, "failed", { message });
    }
    purgeJobBuffers(job);
    job.expiresAt = Date.now() + 30_000;
  } finally {
    activeJobs.delete(job);
    broadcastSystemStatus({ force: true });
    drainQueue(baseUrl);
  }
}

function enqueueOrStartJob(job, baseUrl) {
  if (activeJobs.size < MAX_CONCURRENT_JOBS) {
    job.status = "running";
    job.queuePosition = 0;
    job.startedAt = Date.now();
    activeJobs.add(job);
    broadcastSystemStatus({ force: true });
    setImmediate(() => executeJob(job, baseUrl));
    return { queued: false, position: 0 };
  }

  job.status = "queued";
  pendingQueue.push(job);
  const position = pendingQueue.length;
  job.queuePosition = position;
  const snapshot = getSystemStatusSnapshot();
  const lead = snapshot.activeJobs[0] || null;
  const activeHint = lead ? ` (${lead.style} · ${lead.percent}%)` : "";
  const waitMsg = `Hệ thống đang render video khác${activeHint} — yêu cầu của bạn đã vào hàng đợi vị trí #${position}, sẽ tự động chạy ngay khi xong.`;
  job.progress = { stage: "queued", percent: 0, detail: waitMsg, queuePosition: position };
  pushLog(job, `⏳ ${waitMsg}`, "warn");
  broadcastSystemStatus({ force: true });
  return { queued: true, position };
}

function drainQueue(baseUrl) {
  while (activeJobs.size < MAX_CONCURRENT_JOBS && pendingQueue.length > 0) {
    const nextJob = pendingQueue.shift();
    if (!nextJob || nextJob.abortController.signal.aborted || nextJob.status === "cancelled") {
      continue;
    }
    nextJob.status = "running";
    nextJob.queuePosition = 0;
    nextJob.startedAt = Date.now();
    activeJobs.add(nextJob);
    pushLog(nextJob, "▶ Đến lượt xử lý! Đang bắt đầu tạo video ngay...", "ok");
    emitJobEvent(nextJob, "dequeued", { message: "Đến lượt xử lý!" });
    broadcastSystemStatus({ force: true });
    setImmediate(() => executeJob(nextJob, baseUrl));
  }
}

function purgeJobBuffers(job) {
  job.mp4Buffer = null;
}

function startReaper(keysFile = null) {
  const timer = setInterval(() => {
    const now = Date.now();
    // Kick any open SSE clients whose access key was deleted/revoked by admin
    for (const res of statusClients) {
      if (res._studioSessionToken && !verifySessionToken(res._studioSessionToken, { touch: false, keysFile })) {
        try {
          res.write(`event: auth_revoked\ndata: ${JSON.stringify({ message: "Access Key đã bị thu hồi hoặc hết hạn." })}\n\n`);
          res.end();
        } catch {}
        statusClients.delete(res);
      }
    }
    for (const [id, job] of jobs.entries()) {
      for (const c of job.clients) {
        if (c._studioSessionToken && !verifySessionToken(c._studioSessionToken, { touch: false, keysFile })) {
          try {
            c.write(`event: auth_revoked\ndata: ${JSON.stringify({ message: "Access Key đã bị thu hồi hoặc hết hạn." })}\n\n`);
            c.end();
          } catch {}
          job.clients.delete(c);
        }
      }
      const expired = job.expiresAt && now > job.expiresAt;
      const tooOld = now - job.createdAt > MAX_JOB_AGE_MS;
      if (expired || tooOld) {
        if (job.mp4Buffer) {
          purgeJobBuffers(job);
          emitJobEvent(job, "consumed", { serverBytes: 0, reason: "ttl_expired" });
        }
        job.sceneHtml = null;
        job.srtContent = null;
        for (const c of job.clients) {
          try {
            c.end();
          } catch {
            // ignore
          }
        }
        job.clients.clear();
        jobs.delete(id);
      }
    }
  }, 5_000);
  timer.unref();
  return timer;
}

export function startStudioServer({
  port = Number(process.env.STUDIO_PORT || 4177),
  host = "127.0.0.1",
  keysFile = null,
} = {}) {
  const reaperTimer = startReaper(keysFile);

  let actualBaseUrl = `http://${host}:${port}`;

  const server = http.createServer(async (req, res) => {
    try {
      const parsed = new URL(req.url || "/", actualBaseUrl);
      const pathname = decodeURIComponent(parsed.pathname);
      const method = (req.method || "GET").toUpperCase();

      // ==================== PUBLIC / AUTH / INTERNAL ROUTES ====================

      // 0a. Lightweight healthcheck
      if (method === "GET" && pathname === "/healthz") {
        const snap = getSystemStatusSnapshot();
        sendJson(res, 200, { ok: true, busy: snap.busy, activeCount: snap.activeCount, waitingCount: snap.waitingCount });
        return;
      }

      // 0b. Auth status, single-use key login, and logout
      if (method === "GET" && pathname === "/api/auth/me") {
        const token = parseCookies(req)[SESSION_COOKIE];
        const keyInfo = verifySessionToken(token, { keysFile });
        if (!keyInfo) {
          sendJson(res, 200, { authenticated: false });
          return;
        }
        sendJson(res, 200, {
          authenticated: true,
          key: {
            id: keyInfo.id,
            prefix: keyInfo.prefix,
            label: keyInfo.label,
            role: keyInfo.role,
            isAdmin: keyInfo.isAdmin,
            claimedAt: keyInfo.claimedAt,
            expiresAt: keyInfo.expiresAt,
          },
        });
        return;
      }

      if (method === "POST" && pathname === "/api/auth/login") {
        const body = await readJsonBody(req);
        const result = claimKeyOnce(body.key, {
          ip: getClientIp(req),
          userAgent: String(req.headers["user-agent"] || ""),
          keysFile,
        });
        if (!result.ok) {
          sendJson(res, result.status || 401, { ok: false, code: result.code, error: result.error });
          return;
        }
        const payload = JSON.stringify({
          ok: true,
          authenticated: true,
          key: {
            id: result.keyInfo.id,
            prefix: result.keyInfo.prefix,
            label: result.keyInfo.label,
            role: result.keyInfo.role,
            isAdmin: result.keyInfo.isAdmin,
            claimedAt: result.keyInfo.claimedAt,
            expiresAt: result.keyInfo.expiresAt,
          },
        });
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": String(Buffer.byteLength(payload)),
          "Cache-Control": "no-store",
          "Set-Cookie": buildSessionCookieHeader(req, result.sessionToken),
        });
        res.end(payload);
        return;
      }

      if (method === "POST" && pathname === "/api/auth/logout") {
        const token = parseCookies(req)[SESSION_COOKIE];
        if (token) {
          logoutSessionToken(token, { keysFile });
        }
        const payload = JSON.stringify({ ok: true, authenticated: false });
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": String(Buffer.byteLength(payload)),
          "Cache-Control": "no-store",
          "Set-Cookie": buildSessionCookieHeader(req, "", 0),
        });
        res.end(payload);
        return;
      }

      // 0c. Internal MCP Callback (authenticated by per-job random Bearer token)
      const internalMatch = /^\/internal\/jobs\/([^/]+)\/scene$/.exec(pathname);
      if (method === "POST" && internalMatch) {
        const job = jobs.get(internalMatch[1]);
        if (!job) {
          sendJson(res, 404, { error: "Job not found or expired." });
          return;
        }
        const auth = String(req.headers.authorization || "");
        if (auth !== `Bearer ${job.token}`) {
          sendJson(res, 403, { error: "Invalid job token." });
          return;
        }
        const body = await readJsonBody(req);
        if (!body.html || typeof body.html !== "string") {
          sendJson(res, 400, { error: "Missing html string." });
          return;
        }
        job.sceneHtml = body.html;
        job.sceneTitle = String(body.title || "").trim();
        job.sceneSummary = String(body.summary || "").trim();
        pushLog(
          job,
          `✓ MCP submit_scene_html đã nạp cảnh vào RAM (${body.html.length} ký tự${job.sceneTitle ? ` · "${job.sceneTitle}"` : ""}).`,
          "ok"
        );
        sendJson(res, 200, { ok: true, bytes: Buffer.byteLength(body.html, "utf-8") });
        return;
      }

      // 0d. Public UI shell assets (so login screen renders before auth)
      if (method === "GET") {
        if (pathname === "/logo.svg") {
          serveStaticFile(req, res, path.join(REPO_ROOT, "docs", "logo.svg"));
          return;
        }
        if (pathname === "/" || pathname === "/index.html" || pathname === "/styles.css" || pathname === "/app.js") {
          const relPublic = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
          serveStaticFile(req, res, path.resolve(PUBLIC_DIR, relPublic));
          return;
        }
      }

      // ==================== AUTHENTICATION GATE ====================
      const sessionToken = parseCookies(req)[SESSION_COOKIE];
      const authSession = verifySessionToken(sessionToken, { keysFile });
      if (!authSession) {
        sendJson(res, 401, {
          error: "Phiên đăng nhập không hợp lệ hoặc Access Key đã bị thu hồi. Vui lòng đăng nhập lại.",
          code: "UNAUTHORIZED",
        });
        return;
      }

      // ==================== PROTECTED STUDIO ROUTES ====================

      if (method === "GET" && pathname === "/api/status") {
        sendJson(res, 200, getSystemStatusSnapshot());
        return;
      }

      if (method === "GET" && pathname === "/api/status/events") {
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res._studioSessionToken = sessionToken;
        res.write(`event: status\ndata: ${JSON.stringify(getSystemStatusSnapshot())}\n\n`);
        statusClients.add(res);
        req.on("close", () => statusClients.delete(res));
        return;
      }

      // 1. Catalog API
      if (method === "GET" && pathname === "/api/catalog") {
        const codex = detectCodexCli();
        const styles = loadStylesCatalog();
        const voices = loadVoicesCatalog();
        const isAdmin = Boolean(authSession.isAdmin);
        sendJson(res, 200, {
          codex,
          mcpServerPath: MCP_SERVER_PATH,
          codexMcpAddCommand: `codex mcp add explainer_video_studio -- node ${MCP_SERVER_PATH}`,
          limits: {
            isAdmin,
            maxFps: isAdmin ? 60 : 30,
            maxWorkers: isAdmin ? 4 : 2,
          },
          status: getSystemStatusSnapshot(),
          styles,
          voices,
        });
        return;
      }

      // 2. Create Ephemeral Render Job (automatically queues if another render is active)
      if (method === "POST" && pathname === "/api/jobs") {
        const body = await readJsonBody(req);
        const isAdmin = Boolean(authSession.isAdmin);
        const mode = body.mode === "demo-stream" ? "demo-stream" : "codex";
        const voice = String(body.voice || "tien_dat").trim();
        const style = String(body.style || "vn-story-shorts").trim();
        const aspect = body.aspect === "16:9" ? "16:9" : "9:16";
        const requestedFps = Number(body.fps) || 30;
        const requestedWorkers = Number(body.workers) || 1;
        const speed = Math.max(0.7, Math.min(1.5, Number(body.speed) || 1.0));
        const content = String(body.content || "").trim();
        const codexModel = String(body.codexModel || "").trim();

        if (!isAdmin && (requestedFps > 30 || requestedWorkers > 2)) {
          sendJson(res, 403, {
            error: "Tùy chọn 60 FPS và render 4 luồng chỉ dành cho Access Key Admin.",
            code: "ADMIN_ONLY_OPTION",
          });
          return;
        }

        const fps = Math.max(15, Math.min(isAdmin ? 60 : 30, requestedFps));
        const workers = Math.max(1, Math.min(isAdmin ? 4 : 2, requestedWorkers));

        if (mode === "codex" && !content) {
          sendJson(res, 400, { error: "Vui lòng nhập nội dung kịch bản trước khi gọi Codex." });
          return;
        }
        if (activeJobs.size >= MAX_CONCURRENT_JOBS && pendingQueue.length >= MAX_QUEUE_SIZE) {
          sendJson(res, 429, {
            error: `Hàng đợi đã đầy (${pendingQueue.length} video đang chờ). Vui lòng đợi tiến trình hiện tại hoàn tất rồi thử lại.`,
            status: getSystemStatusSnapshot(),
          });
          return;
        }

        const id = crypto.randomUUID();
        const token = crypto.randomBytes(24).toString("hex");
        const job = {
          id,
          token,
          ownerKeyId: authSession.id,
          status: "queued",
          queuePosition: 0,
          params: { mode, voice, style, aspect, fps, speed, workers, content, codexModel },
          progress: { stage: "init", percent: 2, detail: "Đang khởi tạo tác vụ..." },
          logs: [],
          clients: new Set(),
          sceneHtml: null,
          sceneTitle: "",
          sceneSummary: "",
          srtContent: "",
          mp4Buffer: null,
          meta: null,
          abortController: new AbortController(),
          childProc: null,
          createdAt: Date.now(),
          startedAt: null,
          expiresAt: null,
        };
        jobs.set(id, job);

        const { queued, position } = enqueueOrStartJob(job, actualBaseUrl);

        sendJson(res, 202, {
          ok: true,
          jobId: id,
          status: job.status,
          queued,
          queuePosition: position,
          systemStatus: getSystemStatusSnapshot(),
          eventsUrl: `/api/jobs/${id}/events`,
          streamUrl: `/api/jobs/${id}/stream.mp4?consume=1`,
        });
        return;
      }

      // 4. Job SSE Live Stream
      const sseMatch = /^\/api\/jobs\/([^/]+)\/events$/.exec(pathname);
      if (method === "GET" && sseMatch) {
        const job = jobs.get(sseMatch[1]);
        if (!job) {
          sendJson(res, 404, { error: "Job not found." });
          return;
        }
        if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
          sendJson(res, 403, { error: "Không có quyền truy cập tiến trình của người dùng khác." });
          return;
        }
        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        });
        res._studioSessionToken = sessionToken;
        res.write(`event: progress\ndata: ${JSON.stringify(job.progress)}\n\n`);
        for (const l of job.logs) {
          res.write(`event: log\ndata: ${JSON.stringify(l)}\n\n`);
        }
        if (job.status === "queued") {
          const snap = getSystemStatusSnapshot();
          res.write(
            `event: queued\ndata: ${JSON.stringify({
              position: job.queuePosition || 1,
              waitingCount: pendingQueue.length,
              activeCount: snap.activeCount,
              activeSummary: snap.activeJobs[0] || null,
              detail: job.progress.detail,
            })}\n\n`
          );
        }
        if (job.status === "ready") {
          res.write(
            `event: ready\ndata: ${JSON.stringify({
              jobId: job.id,
              streamUrl: `/api/jobs/${job.id}/stream.mp4?consume=1`,
              rangeUrl: `/api/jobs/${job.id}/stream.mp4`,
              srtUrl: job.srtContent ? `/api/jobs/${job.id}/subtitles.srt` : null,
              htmlUrl: job.sceneHtml ? `/api/jobs/${job.id}/scene.html` : null,
              meta: job.meta,
            })}\n\n`
          );
        }
        job.clients.add(res);
        req.on("close", () => job.clients.delete(res));
        return;
      }

      // 5. Ephemeral Zero-Disk MP4 Stream (HTTP 206 Range + ?consume=1 immediate RAM purge!)
      const streamMatch = /^\/api\/jobs\/([^/]+)\/stream\.mp4$/.exec(pathname);
      if (method === "GET" && streamMatch) {
        const job = jobs.get(streamMatch[1]);
        if (!job || !job.mp4Buffer) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Video stream đã được tiêu thụ hoặc đã hết hạn khỏi RAM server.");
          return;
        }
        if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
          sendJson(res, 403, { error: "Không có quyền xem video của phiên khác." });
          return;
        }

        const buf = job.mp4Buffer;
        const totalSize = buf.length;
        const consume = parsed.searchParams.get("consume") === "1";
        const rangeHeader = req.headers.range;

        if (rangeHeader && !consume) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
          if (m) {
            const start = m[1] ? Number(m[1]) : 0;
            const end = m[2] ? Math.min(Number(m[2]), totalSize - 1) : totalSize - 1;
            if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < totalSize) {
              res.writeHead(206, {
                "Content-Type": "video/mp4",
                "Content-Range": `bytes ${start}-${end}/${totalSize}`,
                "Accept-Ranges": "bytes",
                "Content-Length": String(end - start + 1),
                "Cache-Control": "no-store",
                "X-Server-Storage": "ephemeral-ram-only",
              });
              res.end(buf.subarray(start, end + 1));
              return;
            }
          }
        }

        res.writeHead(200, {
          "Content-Type": "video/mp4",
          "Content-Length": String(totalSize),
          "Accept-Ranges": "bytes",
          "Cache-Control": "no-store",
          "X-Server-Storage": consume ? "ephemeral-ram-purged-after-stream" : "ephemeral-ram-only",
        });

        if (consume) {
          res.on("finish", () => {
            purgeJobBuffers(job);
            job.status = "consumed";
            pushLog(job, "✓ Đã stream xong MP4 về trình duyệt và giải phóng 100% RAM trên server (0 B còn lại).", "ok");
            emitJobEvent(job, "consumed", { serverBytes: 0, reason: "consumed_by_client" });
          });
        }

        // Stream in 256 KB chunks so the client receives progressive download ticks
        const CHUNK = 256 * 1024;
        let offset = 0;
        const pump = () => {
          while (offset < totalSize) {
            const slice = buf.subarray(offset, Math.min(offset + CHUNK, totalSize));
            offset += slice.length;
            if (!res.write(slice)) {
              res.once("drain", pump);
              return;
            }
          }
          res.end();
        };
        pump();
        return;
      }

      // 6. Optional in-RAM SRT & Scene HTML inspect (also purged on TTL)
      const srtMatch = /^\/api\/jobs\/([^/]+)\/subtitles\.srt$/.exec(pathname);
      if (method === "GET" && srtMatch) {
        const job = jobs.get(srtMatch[1]);
        if (!job || !job.srtContent) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
          sendJson(res, 403, { error: "Forbidden." });
          return;
        }
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end(job.srtContent);
        return;
      }

      const htmlMatch = /^\/api\/jobs\/([^/]+)\/scene\.html$/.exec(pathname);
      if (method === "GET" && htmlMatch) {
        const job = jobs.get(htmlMatch[1]);
        if (!job || !job.sceneHtml) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
          sendJson(res, 403, { error: "Forbidden." });
          return;
        }
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end(job.sceneHtml);
        return;
      }

      // 7. Cancel or Delete Job
      const cancelMatch = /^\/api\/jobs\/([^/]+)\/cancel$/.exec(pathname);
      if (method === "POST" && cancelMatch) {
        const job = jobs.get(cancelMatch[1]);
        if (!job) {
          sendJson(res, 404, { error: "Job not found." });
          return;
        }
        if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
          sendJson(res, 403, { error: "Không thể huỷ tiến trình của phiên khác." });
          return;
        }
        const qIdx = pendingQueue.indexOf(job);
        job.abortController.abort();
        if (qIdx >= 0) {
          pendingQueue.splice(qIdx, 1);
          job.status = "cancelled";
          job.queuePosition = 0;
          pushLog(job, "Đã huỷ yêu cầu khi đang chờ trong hàng đợi.", "warn");
          emitJobEvent(job, "cancelled", { message: "Đã huỷ yêu cầu trong hàng đợi." });
          job.expiresAt = Date.now() + 30_000;
          broadcastSystemStatus({ force: true });
        } else if (job.childProc) {
          try {
            job.childProc.kill("SIGKILL");
          } catch {
            // ignore
          }
        }
        purgeJobBuffers(job);
        sendJson(res, 200, { ok: true, cancelled: true });
        return;
      }

      const delMatch = /^\/api\/jobs\/([^/]+)$/.exec(pathname);
      if (method === "DELETE" && delMatch) {
        const job = jobs.get(delMatch[1]);
        if (job) {
          if (job.ownerKeyId && job.ownerKeyId !== authSession.id) {
            sendJson(res, 403, { error: "Forbidden." });
            return;
          }
          const qIdx = pendingQueue.indexOf(job);
          if (qIdx >= 0) pendingQueue.splice(qIdx, 1);
          job.abortController.abort();
          purgeJobBuffers(job);
          job.sceneHtml = null;
          job.srtContent = null;
          jobs.delete(delMatch[1]);
          broadcastSystemStatus({ force: true });
        }
        sendJson(res, 200, { ok: true, deleted: true });
        return;
      }

      // 8. Static Assets: docs/cards/, docs/audio/voices/, docs/logo.svg, and core/studio/public/
      if (pathname === "/logo.svg") {
        serveStaticFile(req, res, path.join(REPO_ROOT, "docs", "logo.svg"));
        return;
      }
      if (pathname.startsWith("/cards/")) {
        const target = path.resolve(REPO_ROOT, "docs", pathname.slice(1));
        if (target.startsWith(path.resolve(REPO_ROOT, "docs", "cards"))) {
          serveStaticFile(req, res, target);
          return;
        }
      }
      if (pathname.startsWith("/audio/voices/")) {
        const target = path.resolve(REPO_ROOT, "docs", pathname.slice(1));
        if (target.startsWith(path.resolve(REPO_ROOT, "docs", "audio", "voices"))) {
          serveStaticFile(req, res, target);
          return;
        }
      }

      const relPublic = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const pubTarget = path.resolve(PUBLIC_DIR, relPublic);
      if (!pubTarget.startsWith(path.resolve(PUBLIC_DIR))) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      serveStaticFile(req, res, pubTarget);
    } catch (err) {
      sendJson(res, 500, { error: err && err.message ? err.message : String(err) });
    }
  });

  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      actualBaseUrl = `http://${host}:${actualPort}`;
      resolve({
        server,
        port: actualPort,
        baseUrl: actualBaseUrl,
        close: () => {
          clearInterval(reaperTimer);
          for (const res of statusClients) {
            try {
              res.end();
            } catch {}
          }
          statusClients.clear();
          for (const job of jobs.values()) {
            job.abortController.abort();
            if (job.childProc) {
              try {
                job.childProc.kill("SIGKILL");
              } catch {}
            }
            for (const c of job.clients) {
              try {
                c.end();
              } catch {}
            }
          }
          activeJobs.clear();
          pendingQueue.length = 0;
          jobs.clear();
          if (typeof server.closeAllConnections === "function") {
            server.closeAllConnections();
          }
          return new Promise((r) => server.close(() => r()));
        },
      });
    });
  });
}

if (isDirectCliRun(import.meta.url) || process.env.STUDIO_AUTOSTART === "1") {
  const args = process.argv.slice(2);
  const getOpt = (f, d = null) => {
    const i = args.indexOf(f);
    return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
  };
  const port = Number(getOpt("--port", process.env.STUDIO_PORT || "4177"));
  const host = getOpt("--host", process.env.STUDIO_HOST || "127.0.0.1");

  startStudioServer({ port, host }).then(({ baseUrl, close }) => {
    const codex = detectCodexCli();
    const keysInfo = listAccessKeys();
    console.log(`\n  🎬 Explainer Mini Studio (Codex + MCP · Zero-Disk MP4 Stream)`);
    console.log(`  ➜ Mở trình duyệt : ${baseUrl}`);
    console.log(`  ➜ Codex CLI      : ${codex.available ? codex.version : "Chưa tìm thấy lệnh 'codex' trong PATH"}`);
    console.log(`  ➜ MCP Server     : ${MCP_SERVER_PATH}`);
    console.log(`  ➜ Hàng đợi       : Tối đa ${MAX_CONCURRENT_JOBS} tiến trình chạy đồng thời (chờ tối đa ${MAX_QUEUE_SIZE})`);
    console.log(`  ➜ Bảo mật Key    : Bắt buộc đăng nhập 1 lần/key (${keysInfo.count} key hoạt động tại ${resolveKeysFilePath()})`);
    if (keysInfo.count === 0) {
      console.log(`  ⚠ Chưa có Access Key! Tạo key đầu tiên bằng: npm run studio:key:create -- --label "Admin"`);
    }
    console.log(`  ➜ Lưu trữ MP4    : Không lưu trên server (RAM stream & tự xoá ngay khi phát)\n`);

    const shutdown = () => {
      close().finally(() => process.exit(0));
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  });
}
