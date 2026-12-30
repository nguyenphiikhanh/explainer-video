#!/usr/bin/env node
/**
 * explainer-video · core/mcp/server.mjs
 * Zero-dependency MCP Server (JSON-RPC 2.0 over stdio) for Codex, Antigravity, Claude Code & Cursor.
 *
 * Exposes end-to-end pure-code video creation tools:
 * - list_explainer_styles: discover all installed animation styles & palettes
 * - get_style_spec: read STYLE.md + style.json + reference demo/index.html
 * - list_voices: list all 33 Vietnamese 3-region VieNeu-TTS voices (+ cloned voices)
 * - measure_tts_timing: measure exact millisecond cue timings in RAM (/dev/shm) without saving files
 * - validate_scene_html: run headless Playwright Readcheck QA completely in RAM
 * - submit_scene_html: submit finished HTML directly to Mini Studio RAM for zero-disk MP4 streaming
 * - open_explainer_studio: Antigravity MCP App side-pane UI (SEP-1865)
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { listVieNeuVoices, generateVoiceover } from "../audio/vieneu-tts.mjs";
import { runReadcheck } from "../render/readcheck.mjs";
import { createRamTempDir } from "../render/stream-film.mjs";

// Protect JSON-RPC stdout from accidental console.log calls in imported helpers
console.log = (...args) => console.error(...args);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const APP_URI = "ui://explainer-video/studio.html";
const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2024-11-05", "2025-03-26", "2025-06-18"]);

function loadStylesCatalog() {
  const stylesDir = path.join(REPO_ROOT, "styles");
  if (!fs.existsSync(stylesDir)) return [];
  const entries = fs.readdirSync(stylesDir, { withFileTypes: true });
  const styles = [];
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const jsonPath = path.join(stylesDir, ent.name, "style.json");
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
      styles.push(data);
    } catch {
      // ignore malformed draft
    }
  }
  styles.sort((a, b) => (a.order || 999) - (b.order || 999));
  return styles;
}

function loadAppHtml() {
  const htmlPath = process.env.EXPLAINER_STUDIO_HTML || path.join(__dirname, "studio-app.html");
  return fs.readFileSync(htmlPath, "utf-8");
}

const TOOLS = [
  {
    name: "list_explainer_styles",
    title: "List Explainer Video Styles",
    description:
      "List all available pure-code Canvas/Three.js video styles (Vietnamese & international), including palettes, default aspect ratio, and BGM.",
    inputSchema: {
      type: "object",
      properties: {
        station: { type: "string", description: "Optional station/category filter" },
        query: { type: "string", description: "Optional keyword search" },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "get_style_spec",
    title: "Get Explainer Style Specification & Reference Demo",
    description:
      "Read the complete STYLE.md director specification, style.json metadata, and reference demo/index.html template for a style slug (e.g. vn-story-shorts, vn-cakhia-shorts, vn-sarcastic-roast, vn-news-brief).",
    inputSchema: {
      type: "object",
      properties: {
        styleId: { type: "string", description: "Style folder slug, e.g., 'vn-story-shorts'" },
        includeDemo: {
          type: "boolean",
          description: "Whether to include the reference demo/index.html source code (default true)",
        },
      },
      required: ["styleId"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "list_voices",
    title: "List Vietnamese VieNeu-TTS Voices",
    description:
      "List all 33 built-in Vietnamese 3-region neural voices (North/Central/South) and any cloned voices from VieNeu-TTS-Rust.",
    inputSchema: {
      type: "object",
      properties: {
        region: { type: "string", description: "Optional filter: Bắc, Trung, or Nam" },
        gender: { type: "string", description: "Optional filter: male or female" },
        style: { type: "string", description: "Optional filter: tu_nhien, doc_truyen, or tin_tuc" },
      },
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "measure_tts_timing",
    title: "Measure Exact Vietnamese TTS Cue Timing (Zero-Disk)",
    description:
      "Run VieNeu-TTS-Rust in ephemeral RAM (/dev/shm) to measure exact start/end timestamps (in seconds) for each narration cue before writing scene animations. Saves zero files to disk.",
    inputSchema: {
      type: "object",
      properties: {
        voice: { type: "string", description: "VieNeu voice slug, e.g. 'tien_dat', 'hai_dang', 'thuc_doan'" },
        text: { type: "string", description: "Full narration text (auto-split into sentences if cues omitted)" },
        cues: {
          type: "array",
          description: "Ordered narration cues to synthesize and measure",
          items: {
            type: "object",
            properties: {
              text: { type: "string" },
              voice: { type: "string" },
              speed: { type: "number" },
              emotion: { type: "string" },
              gapSec: { type: "number" },
            },
            required: ["text"],
          },
        },
        speed: { type: "number", description: "Speech rate 0.7..1.5 (default 1.0)" },
        prosody: { type: "string", description: "auto | expressive | off (default auto)" },
        emotion: { type: "string", description: "Optional emotion preset (vui, buon, gian, ke_chuyen...)" },
        model: { type: "string", description: "VieNeu model variant (default q8)" },
      },
      required: ["voice"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "validate_scene_html",
    title: "Validate Scene HTML via In-Memory Readcheck QA",
    description:
      "Run headless Chromium Readcheck QA completely in RAM (no files written) to verify window.READY, window.seekTo(t), text clipping/overlap bounds, and visual motion variance.",
    inputSchema: {
      type: "object",
      properties: {
        html: { type: "string", description: "Complete self-contained HTML document for the video scene" },
        aspect: { type: "string", enum: ["9:16", "16:9"], description: "Target aspect ratio (default 9:16)" },
      },
      required: ["html"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "submit_scene_html",
    title: "Submit Final Scene HTML to Mini Studio for Streaming Render",
    description:
      "Submit the finished, validated HTML scene directly into Mini Studio server RAM so it immediately renders and streams MP4 straight to the client without saving files on disk.",
    inputSchema: {
      type: "object",
      properties: {
        html: { type: "string", description: "Complete self-contained HTML document ready for deterministic rendering" },
        title: { type: "string", description: "Short human-readable video title" },
        summary: { type: "string", description: "Brief summary of scenes and visual choreography" },
      },
      required: ["html"],
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ["model", "app"] } },
  },
  {
    name: "open_explainer_studio",
    title: "Open Explainer Studio",
    description:
      "Open the Explainer Video Studio interactive panel to browse styles, palettes, and start a video prompt.",
    inputSchema: {
      type: "object",
      properties: {
        station: { type: "string", description: "Optional category ID" },
        query: { type: "string", description: "Optional search keyword" },
        aspect: { type: "string", enum: ["16:9", "9:16"], description: "Preferred aspect ratio" },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI, visibility: ["model", "app"] },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Explainer Studio" },
          { type: "global", title: "Explainer Studio" },
        ],
      },
    },
  },
];

function filterStyles(styles, { station, query } = {}) {
  let res = styles;
  if (station && station !== "all") {
    res = res.filter((s) => String(s.station).toLowerCase().includes(String(station).toLowerCase()));
  }
  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    res = res.filter((s) =>
      [
        s.id,
        s.benchmarkChannel?.name,
        s.benchmarkChannel?.handle,
        s.titleEn,
        s.titleVi,
        s.titleZh,
        s.taglineEn,
        s.taglineVi,
        s.taglineZh,
        s.stationTitleEn,
        ...(s.bestForEn || []),
        ...(s.tech || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }
  return res;
}

function quickValidateHtmlContract(html) {
  const issues = [];
  const s = String(html || "");
  if (!/<html[\s>]/i.test(s) && !/<!doctype\s+html>/i.test(s)) {
    issues.push("HTML thiếu thẻ <!DOCTYPE html> hoặc <html>.");
  }
  if (!/EXPLAINER_META/.test(s)) {
    issues.push("Thiếu window.EXPLAINER_META (narration, captions, duration, bgm).");
  }
  if (!/seekTo/.test(s)) {
    issues.push("Thiếu hàm window.seekTo(t) để render từng khung hình.");
  }
  if (!/READY/.test(s)) {
    issues.push("Thiếu cờ window.READY = true sau khi khởi tạo.");
  }
  return issues;
}

async function handleRequest(msg) {
  const { id, method, params = {} } = msg;

  if (method === "initialize") {
    const requested = params.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requested) ? requested : "2024-11-05";
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion,
        capabilities: {
          tools: {},
          resources: {},
        },
        serverInfo: {
          name: "explainer-video-studio",
          version: "2.0.0",
        },
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "resources/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        resources: [
          {
            uri: APP_URI,
            name: "Explainer Video Studio",
            description: "Explore pure-code 2D/3D video styles with Vietnamese VieNeu-TTS.",
            mimeType: "text/html;profile=mcp-app",
            _meta: { ui: { prefersBorder: false } },
          },
        ],
      },
    };
  }

  if (method === "resources/read") {
    if (params.uri !== APP_URI) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: `Unknown resource URI: ${params.uri}` },
      };
    }
    return {
      jsonrpc: "2.0",
      id,
      result: {
        contents: [
          {
            uri: APP_URI,
            mimeType: "text/html;profile=mcp-app",
            text: loadAppHtml(),
            _meta: { ui: { prefersBorder: false } },
          },
        ],
      },
    };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }

  if (method === "tools/call") {
    const toolName = params.name;
    const args = params.arguments || {};

    try {
      if (toolName === "open_explainer_studio" || toolName === "list_explainer_styles") {
        const allStyles = loadStylesCatalog();
        const matched = filterStyles(allStyles, args);
        const stationsMap = new Map();
        for (const s of allStyles) {
          if (!stationsMap.has(s.station)) {
            stationsMap.set(s.station, { id: s.station, titleEn: s.stationTitleEn, titleZh: s.stationTitleZh });
          }
        }
        const summaryLines = matched.map(
          (s) =>
            `- \`${s.id}\` (${s.titleVi || s.titleEn}) [default=${s.defaultAspect || "16:9"}, bgm=${s.bgm || "editorial_pulse"}]: ${s.taglineVi || s.taglineEn || ""}`
        );
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: `Found ${matched.length} of ${allStyles.length} styles:\n${summaryLines.join("\n")}`,
              },
            ],
            structuredContent: {
              repoRoot: REPO_ROOT,
              selectedAspect: args.aspect || "9:16",
              initialStation: args.station || "all",
              initialQuery: args.query || "",
              stations: Array.from(stationsMap.values()),
              styles: matched,
              allStyles,
            },
          },
        };
      }

      if (toolName === "get_style_spec") {
        const slug = String(args.styleId || "").trim();
        const styleDir = path.join(REPO_ROOT, "styles", slug);
        const mdPath = path.join(styleDir, "STYLE.md");
        const jsonPath = path.join(styleDir, "style.json");
        const demoPath = path.join(styleDir, "demo", "index.html");
        if (!fs.existsSync(mdPath) || !fs.existsSync(jsonPath)) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: true,
              content: [{ type: "text", text: `Style '${slug}' not found in ${path.join(REPO_ROOT, "styles")}` }],
            },
          };
        }
        const meta = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
        const styleMd = fs.readFileSync(mdPath, "utf-8");
        const includeDemo = args.includeDemo !== false;
        const demoHtml = includeDemo && fs.existsSync(demoPath) ? fs.readFileSync(demoPath, "utf-8") : null;

        let textOut = `# Style: ${meta.titleVi || meta.titleEn} (${meta.id})\n`;
        textOut += `Default Aspect: ${meta.defaultAspect || "16:9"} | BGM: ${meta.bgm || "editorial_pulse"} | Palette: ${(meta.palette || []).join(", ")}\n\n`;
        textOut += `## STYLE.md\n${styleMd}\n`;
        if (demoHtml) {
          textOut += `\n## Reference demo/index.html\n\`\`\`html\n${demoHtml}\n\`\`\`\n`;
        }

        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: textOut }],
            structuredContent: { meta, styleMd, demoPath, hasDemo: Boolean(demoHtml) },
          },
        };
      }

      if (toolName === "list_voices") {
        const info = listVieNeuVoices({
          region: args.region || null,
          gender: args.gender || null,
          style: args.style || null,
        });
        const lines = info.voices.map(
          (v) => `- \`${v.id}\` (${v.name}) [${v.region || "-"} · ${v.gender || "-"} · ${v.style || "-"}]${v.featured ? " ★" : ""}`
        );
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: `VieNeu-TTS Voices (${info.total} total):\n${lines.join("\n")}`,
              },
            ],
            structuredContent: info,
          },
        };
      }

      if (toolName === "measure_tts_timing") {
        const voice = String(args.voice || "hai_dang").trim();
        const rawCues = Array.isArray(args.cues) && args.cues.length > 0 ? args.cues : null;
        const text = String(args.text || "").trim();
        if (!rawCues && !text) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: true,
              content: [{ type: "text", text: "Provide either `cues` (non-empty array) or `text`." }],
            },
          };
        }

        const tmpDir = createRamTempDir("explainer-mcp-tts-");
        try {
          const tmpWav = path.join(tmpDir, "measure.wav");
          const scenes = rawCues
            ? rawCues.map((c) => ({
                narration: String(c.text || c.narration || "").trim(),
                voice: c.voice || voice,
                ...(c.speed !== undefined ? { speed: Number(c.speed) } : {}),
                ...(c.emotion ? { emotion: c.emotion } : {}),
                ...(c.gapSec !== undefined ? { gapSec: Number(c.gapSec) } : {}),
              }))
            : null;

          const res = await generateVoiceover({
            text,
            scenes,
            lang: "vi",
            voice,
            model: args.model || process.env.VIENEU_MODEL || "q8",
            speed: args.speed !== undefined ? Number(args.speed) : null,
            prosody: args.prosody || "auto",
            emotion: args.emotion || null,
            outWav: tmpWav,
            strict: false,
          });

          const compactCues = (res.cues || []).map((c, idx) => ({
            index: idx,
            start: Number(Number(c.start).toFixed(2)),
            end: Number(Number(c.end).toFixed(2)),
            duration: Number((Number(c.end) - Number(c.start)).toFixed(2)),
            text: c.text,
          }));
          const summary = {
            voice: res.voice,
            engine: res.engine,
            model: res.model,
            totalDuration: Number(Number(res.duration || 0).toFixed(2)),
            recommendedVideoDuration: Number((Number(res.duration || 0) + 1.2).toFixed(2)),
            cues: compactCues,
          };
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
              structuredContent: summary,
            },
          };
        } finally {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      }

      if (toolName === "validate_scene_html") {
        const html = String(args.html || "");
        const aspect = args.aspect === "16:9" ? "16:9" : "9:16";
        const quickIssues = quickValidateHtmlContract(html);
        if (quickIssues.length > 0) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({ passed: false, aspect, issues: quickIssues }, null, 2),
                },
              ],
              structuredContent: { passed: false, aspect, issues: quickIssues },
            },
          };
        }
        const report = await runReadcheck({
          htmlContent: html,
          aspects: [aspect],
          samples: 5,
        });
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
            structuredContent: report,
          },
        };
      }

      if (toolName === "submit_scene_html") {
        const html = String(args.html || "").trim();
        const title = String(args.title || "").trim();
        const summary = String(args.summary || "").trim();
        const quickIssues = quickValidateHtmlContract(html);
        if (quickIssues.length > 0) {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              isError: true,
              content: [
                {
                  type: "text",
                  text: `Scene HTML chưa đạt chuẩn render:\n- ${quickIssues.join("\n- ")}`,
                },
              ],
            },
          };
        }

        const callbackUrl = process.env.STUDIO_CALLBACK_URL;
        const jobToken = process.env.STUDIO_JOB_TOKEN;
        if (callbackUrl && jobToken) {
          const resp = await fetch(callbackUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${jobToken}`,
            },
            body: JSON.stringify({ html, title, summary }),
          });
          if (!resp.ok) {
            const errBody = await resp.text().catch(() => "");
            return {
              jsonrpc: "2.0",
              id,
              result: {
                isError: true,
                content: [{ type: "text", text: `Mini Studio rejected scene (${resp.status}): ${errBody}` }],
              },
            };
          }
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [
                {
                  type: "text",
                  text: `Accepted scene HTML (${html.length} chars) into Mini Studio RAM. Streaming MP4 render will begin immediately (zero disk writes).`,
                },
              ],
              structuredContent: { ok: true, submitted: true, bytes: Buffer.byteLength(html, "utf-8"), title },
            },
          };
        }

        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [
              {
                type: "text",
                text: `Validated scene HTML (${html.length} chars). Note: STUDIO_CALLBACK_URL is not set in this standalone session.`,
              },
            ],
            structuredContent: { ok: true, submitted: false, bytes: Buffer.byteLength(html, "utf-8"), title },
          },
        };
      }

      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Tool '${toolName}' failed: ${err.message}` }],
        },
      };
    }
  }

  // Notifications have no id and expect no response
  if (id === undefined || id === null) return null;

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

// Serialized async request queue so JSON-RPC messages execute cleanly without dropping stdout writes
let queue = Promise.resolve();
const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  queue = queue.then(async () => {
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch (err) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: `Parse error: ${err.message}` },
        }) + "\n"
      );
      return;
    }
    try {
      const resp = await handleRequest(msg);
      if (resp) {
        process.stdout.write(JSON.stringify(resp) + "\n");
      }
    } catch (err) {
      if (msg.id !== undefined && msg.id !== null) {
        process.stdout.write(
          JSON.stringify({
            jsonrpc: "2.0",
            id: msg.id,
            error: { code: -32603, message: `Internal error: ${err.message}` },
          }) + "\n"
        );
      }
    }
  });
});
