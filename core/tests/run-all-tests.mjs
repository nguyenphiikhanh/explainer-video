#!/usr/bin/env node
/**
 * explainer-video · tests/run-all-tests.mjs
 * Comprehensive Automated Verification Suite:
 * 1. Core deterministic math, springs & PRNG unit tests.
 * 2. Full style schema, determinism guard (zero Math.random / Date.now), and file completeness checks.
 * 3. MCP Server (`mcp/server.mjs`) JSON-RPC stdio protocol & SEP-1865 `ui://` resource checks.
 * 4. Plugin manifests validation (`.antigravity-plugin/plugin.json`, `plugin.json`, `.claude-plugin`, `.cursor-plugin`).
 * 5. Procedural audio SFX, offline Vietnamese TTS fallback, and -14 LUFS loudness mixer tests.
 * 6. Dual-aspect (`16:9` & `9:16`) headless browser Readcheck QA across all styles!
 * 7. Gallery & README broken-link / missing-asset verification.
 * 8. Repo-to-video CLI, custom payload and launch trailer verification.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import vm from "node:vm";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { clamp, lerp, spring, createRng, noise2D, Easing } from "../runtime/motion.js";
import { launchHeadlessBrowser } from "../render/browser.mjs";
import { isDirectCliRun, startStaticServer } from "../render/server.mjs";
import { runReadcheck } from "../render/readcheck.mjs";
import { loadAllStyles } from "../scripts/build-catalog.mjs";
import { LOCALES, SITE_PACKS, README_PACKS } from "../scripts/i18n-packs.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

let passedCount = 0;
function pass(label) {
  passedCount++;
  console.log(`  ✓ ${label}`);
}

async function testCoreMotion() {
  console.log("\n[1/8] Core Motion & Determinism Unit Tests");
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(lerp(10, 20, 0.5), 15);
  assert.ok(Math.abs(spring(4.0) - 1.0) < 0.002, "Spring should settle to 1.0");
  assert.equal(spring(0), 0);
  assert.equal(Easing.easeOutExpo(1), 1);

  const r1 = createRng("explainer-seed");
  const r2 = createRng("explainer-seed");
  for (let i = 0; i < 20; i++) {
    assert.equal(r1(), r2(), "Seeded PRNG must be 100% deterministic");
  }
  assert.equal(noise2D(1.23, 4.56, 99), noise2D(1.23, 4.56, 99), "noise2D must be deterministic");
  pass("Analytical springs, easings, Mulberry32 PRNG, and 2D gradient noise are deterministic");
}

async function testStylesCatalogAndDeterminism() {
  console.log("\n[2/8] Styles Catalog Schema & Static Determinism Audit");
  const styles = loadAllStyles();
  assert.equal(styles.length, 1, `Expected 1 style (vn-sarcastic-roast), found ${styles.length}`);
  assert.equal(styles[0].id, "vn-sarcastic-roast");
  const benchmarks = styles.filter((s) => s.benchmarkChannel);
  assert.equal(benchmarks.length, 0, "Expected 0 external YouTube benchmarks");

  const seenIds = new Set();
  const handles = new Set();
  const stations = new Set();
  for (const s of styles) {
    assert.ok(s.id && !seenIds.has(s.id), `Duplicate or missing style id: ${s.id}`);
    seenIds.add(s.id);
    stations.add(s.station);
    assert.ok(s.titleEn && s.titleZh, `Missing bilingual titles in ${s.id}`);
    assert.ok(Array.isArray(s.palette) && s.palette.length >= 3, `Palette too short in ${s.id}`);
    assert.deepEqual(s.supports, ["16:9", "9:16"], `Style ${s.id} must declare 16:9 and 9:16 support`);
    if (s.benchmarkChannel) {
      const { name, handle, url, referenceVideo } = s.benchmarkChannel;
      assert.ok(name && /^@[^@\s]+$/.test(handle), `Invalid channel attribution for ${s.id}`);
      handles.add(handle.toLowerCase());
      assert.equal(url, `https://www.youtube.com/${handle}`, `Invalid channel URL for ${s.id}`);
      if (referenceVideo) assert.match(referenceVideo, /^https:\/\/www\.youtube\.com\//);
    }

    const styleMd = path.join(REPO_ROOT, "styles", s.id, "STYLE.md");
    const demoHtml = path.join(REPO_ROOT, "styles", s.id, "demo/index.html");
    assert.ok(fs.existsSync(styleMd), `Missing STYLE.md for ${s.id}`);
    assert.ok(fs.existsSync(demoHtml), `Missing demo/index.html for ${s.id}`);

    const htmlSrc = fs.readFileSync(demoHtml, "utf-8");
    assert.ok(!/Math\.random\s*\(/.test(htmlSrc), `Forbidden Math.random() found in ${s.id}/demo/index.html`);
    assert.ok(!/Date\.now\s*\(/.test(htmlSrc), `Forbidden Date.now() found in ${s.id}/demo/index.html`);
  }
  assert.equal(handles.size, 0, "Expected 0 external YouTube channel handles");
  assert.equal(stations.size, 1, `Expected 1 scenario station, found ${stations.size}`);
  pass(`Verified ${styles.length} styles across ${stations.size} stations (zero Math.random/Date.now violations)`);
  return styles;
}

async function testMcpServer() {
  console.log("\n[3/8] Antigravity MCP Server & Studio UI Resource Handshake");
  const proc = spawn("node", [path.join(REPO_ROOT, "core/mcp/server.mjs")], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const rl = readline.createInterface({ input: proc.stdout });
  const sendAndRecv = (payload) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP timeout for ${payload.method}`)), 5000);
      rl.once("line", (line) => {
        clearTimeout(timer);
        resolve(JSON.parse(line));
      });
      proc.stdin.write(JSON.stringify(payload) + "\n");
    });

  try {
    const init = await sendAndRecv({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    assert.ok(init.result.capabilities.tools && init.result.capabilities.resources);

    const resList = await sendAndRecv({ jsonrpc: "2.0", id: 2, method: "resources/list", params: {} });
    assert.equal(resList.result.resources[0].uri, "ui://explainer-video/studio.html");
    assert.equal(resList.result.resources[0].mimeType, "text/html;profile=mcp-app");

    const resRead = await sendAndRecv({
      jsonrpc: "2.0",
      id: 3,
      method: "resources/read",
      params: { uri: "ui://explainer-video/studio.html" },
    });
    assert.ok(resRead.result.contents[0].text.includes("Explainer Video Studio"));

    const toolCall = await sendAndRecv({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "open_explainer_studio", arguments: {} },
    });
    assert.equal(toolCall.result.structuredContent.allStyles.length, 1);
    assert.equal(toolCall.result.structuredContent.stations.length, 1);

    const specCall = await sendAndRecv({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "get_style_spec", arguments: { styleId: "vn-sarcastic-roast" } },
    });
    assert.ok(specCall.result.structuredContent.styleMd.includes("Báo Cà Khịa"));
    pass("MCP Server initialize, ui:// resource, open_explainer_studio, and get_style_spec passed");
  } finally {
    rl.close();
    proc.kill();
  }
}

async function testPluginManifests() {
  console.log("\n[4/8] Antigravity, Claude Code & Cursor Plugin Manifest Checks");
  const allowedTopFields = new Set([
    "name",
    "description",
    "logo",
    "suggestedPrompts",
    "displayName",
    "version",
    "author",
    "homepage",
    "repository",
    "disabled",
  ]);

  for (const rel of ["plugin.json"]) {
    const abs = path.join(REPO_ROOT, rel);
    const data = JSON.parse(fs.readFileSync(abs, "utf-8"));
    for (const k of Object.keys(data)) {
      assert.ok(allowedTopFields.has(k), `Invalid top-level field '${k}' in ${rel}`);
    }
    assert.equal(data.suggestedPrompts.length, 3, `${rel} should have 3 suggestedPrompts`);
    const logoAbs = path.resolve(path.dirname(abs), data.logo);
    assert.ok(fs.existsSync(logoAbs), `Missing logo referenced by ${rel}: ${logoAbs}`);
  }

  assert.ok(fs.existsSync(path.join(REPO_ROOT, ".claude-plugin/plugin.json")));
  assert.ok(fs.existsSync(path.join(REPO_ROOT, ".cursor-plugin/plugin.json")));
  const skillMdPath = path.join(REPO_ROOT, "skills/explainer-video/SKILL.md");
  const skillSize = fs.statSync(skillMdPath).size;
  assert.ok(skillSize < 24000, `SKILL.md must stay under 24,000 bytes (got ${skillSize})`);
  const skillSrc = fs.readFileSync(skillMdPath, "utf-8");
  assert.ok(
    skillSrc.includes("https://renoise.ai/?utm_medium=github&utm_source=explainer-video-chen-202612"),
    "SKILL.md must include full unshortened Renoise sponsor recommendation URL"
  );
  assert.ok(
    skillSrc.includes("https://openspeaker.ai/?r=403259&s=explainer"),
    "SKILL.md must include full OpenSpeaker exclusive TTS partner URL"
  );
  const osTtsMod = await import("../audio/openspeaker-tts.mjs");
  assert.equal(osTtsMod.OPENSPEAKER_SIGNUP_URL, "https://openspeaker.ai/?r=403259&s=explainer");
  assert.equal(osTtsMod.normalizeOpenSpeakerVoiceId("nPczCjzI2devNBz1zQrb", "elevenlabs"), "elevenlabs_nPczCjzI2devNBz1zQrb");
  const parsedCues = osTtsMod.parseSrtToCues("1\n00:00:00,100 --> 00:00:01,850\nPure code explainers.\n");
  assert.equal(parsedCues.length, 1);
  assert.equal(parsedCues[0].text, "Pure code explainers.");
  const osHelpOut = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/audio/openspeaker-tts.mjs"), "--help"], {
    encoding: "utf-8",
  });
  assert.ok(osHelpOut.includes("https://openspeaker.ai/?r=403259&s=explainer"));
  pass("All plugin manifests, logo paths, and SKILL.md token budget limits passed");
}

async function testAudioPipeline() {
  console.log("\n[5/8] Pure-Node.js Procedural Foley, VieNeu-TTS Adapter & -14 LUFS Mixer Checks");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "explainer-audio-test-"));
  try {
    // 1. Verify all 14 procedural Foley SFX + 6 BGM beds via pure-Node.js DSP
    const synthMod = await import("../audio/synth-audio.mjs");
    for (const sfxName of synthMod.SFX_NAMES) {
      const clip = synthMod.synthSfx(sfxName);
      assert.ok(clip.frames > 1000, `SFX ${sfxName} should have audio frames`);
      assert.ok(clip.left.every(Number.isFinite) && clip.right.every(Number.isFinite), `SFX ${sfxName} must be finite`);
    }
    for (const bgmName of synthMod.BGM_STYLES) {
      const bed = synthMod.synthBgm(bgmName, 2.0);
      assert.equal(bed.frames, 2 * synthMod.SR);
      assert.ok(bed.left.every(Number.isFinite) && bed.right.every(Number.isFinite), `BGM ${bgmName} must be finite`);
    }

    const sfxWav = path.join(tmp, "stamp.wav");
    execFileSync(process.execPath, [path.join(REPO_ROOT, "core/audio/synth-audio.mjs"), "--sfx", "stamp", "--out", sfxWav], {
      stdio: "pipe",
    });
    assert.ok(fs.statSync(sfxWav).size > 4000);

    // 2. Verify VieNeu voice catalog discovery (when sibling VieNeu-TTS-Rust assets are present)
    const voicesOut = execFileSync(
      process.execPath,
      [path.join(REPO_ROOT, "core/audio/vieneu-tts.mjs"), "--list-voices", "--json"],
      { encoding: "utf-8" }
    );
    const voicesInfo = JSON.parse(voicesOut);
    if (voicesInfo.voicesJson) {
      assert.ok(voicesInfo.presets >= 33, `Expected >= 33 VieNeu preset voices, got ${voicesInfo.presets}`);
      assert.ok(voicesInfo.voices.some((v) => v.id === "adam_bua"), "Expected adam_bua preset voice");
      assert.ok(voicesInfo.voices.some((v) => v.id === "hai_dang"), "Expected hai_dang preset voice");
    }

    // 3. Verify offline silent timing fallback + SRT + captions.json (zero Python/FFmpeg)
    const voWav = path.join(tmp, "vo.wav");
    const srtPath = path.join(tmp, "new-folder", "vo.srt");
    const jsonPath = path.join(tmp, "vo.json");
    execFileSync(
      process.execPath,
      [
        path.join(REPO_ROOT, "core/audio/vieneu-tts.mjs"),
        "--offline",
        "--lang",
        "vi-roast",
        "--text",
        "Nghe đồn học bảy ngày là tự do tài chính. Chỉ cần đóng tiền.",
        "--out-wav",
        voWav,
        "--out-srt",
        srtPath,
        "--out-json",
        jsonPath,
      ],
      { stdio: "pipe" }
    );
    assert.ok(fs.existsSync(srtPath) && fs.statSync(voWav).size > 4000);
    const voMeta = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
    assert.equal(voMeta.voice, "adam_bua");
    assert.equal(voMeta.cues.length, 2, "Expected 2 sentence cues");

    // 4. Verify VieNeu JSON-lines `worker` protocol + multi-speaker WAV stitching & exact alignment
    const mockWorker = path.join(tmp, "mock-vieneu.mjs");
    fs.writeFileSync(
      mockWorker,
      `#!${process.execPath}
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
function writeMonoWav(p, durSec, freq) {
  const sr = 48000, n = Math.round(durSec * sr), dataSize = n * 2;
  const b = Buffer.allocUnsafe(44 + dataSize);
  b.write("RIFF", 0); b.writeUInt32LE(36 + dataSize, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / sr) * 14000), 44 + i * 2);
  fs.writeFileSync(p, b);
}
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  process.stdout.write(JSON.stringify({ event: "loaded", id: req.id, backend: "candle-cpu-q8", model: "q8", sampleRate: 48000 }) + "\\n");
  req.scenes.forEach((sc, idx) => {
    const dur = idx === 0 ? 1.2 : 1.5;
    writeMonoWav(path.join(req.directory, "scene-" + idx + ".wav"), dur, idx === 0 ? 220 : 330);
    process.stdout.write(JSON.stringify({ event: "scene", id: req.id, index: idx, seconds: dur }) + "\\n");
  });
  process.stdout.write(JSON.stringify({ event: "complete", id: req.id }) + "\\n");
});
`,
      { mode: 0o755 }
    );
    const workerWav = path.join(tmp, "worker-vo.wav");
    const workerJson = path.join(tmp, "worker-vo.json");
    const workerSrt = path.join(tmp, "worker-vo.srt");
    const { generateVoiceover } = await import("../audio/vieneu-tts.mjs");
    const wRes = await generateVoiceover({
      scenes: [
        { narration: "Vào cửa 0 đồng, ra cửa âm ví.", voice: "adam_bua", gapSec: 0.2 },
        { narration: "Phễu càng sâu, Thầy càng thương.", voice: "truc_ly" },
      ],
      vieneuBin: mockWorker,
      strict: true,
      outWav: workerWav,
      outJson: workerJson,
      outSrt: workerSrt,
    });
    assert.equal(wRes.engine, "vieneu-tts");
    assert.equal(wRes.cues.length, 2);
    assert.equal(wRes.cues[0].voice, "adam_bua");
    assert.equal(wRes.cues[1].voice, "truc_ly");
    assert.equal(wRes.cues[0].start, 0);
    assert.equal(wRes.cues[0].end, 1.2);
    assert.equal(wRes.cues[1].start, 1.4);
    assert.equal(wRes.cues[1].end, 2.9);
    assert.ok(fs.existsSync(workerSrt) && fs.statSync(workerWav).size > 400000);

    // 5. Verify pure-Node.js mixer + sidechain ducking + FFmpeg -14 LUFS mastering
    const mixWav = path.join(tmp, "mix.wav");
    execFileSync(
      process.execPath,
      [
        path.join(REPO_ROOT, "core/audio/mix-master.mjs"),
        "--duration",
        "5.0",
        "--bgm",
        "bento_warm",
        "--voice",
        workerWav,
        "--events-json",
        '[{"t":0.3,"sfx":"whoosh"},{"t":2.0,"sfx":"pop"}]',
        "--out",
        mixWav,
      ],
      { stdio: "pipe" }
    );
    assert.ok(fs.statSync(mixWav).size > 100000);
    pass("Pure-Node.js Foley/BGM synth, VieNeu-TTS worker + multi-speaker alignment, and -14 LUFS mixer passed");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function testAllStylesReadcheck(styles) {
  console.log(`\n[6/8] Dual-Aspect (16:9 & 9:16) Headless Readcheck QA Across All ${styles.length} Styles`);
  const browser = await launchHeadlessBrowser();
  const failures = [];
  try {
    // build-film.mjs reads bgm and narration from EXPLAINER_META
    const srv = await startStaticServer();
    try {
      const page = await browser.newPage();
      await page.goto(`${srv.baseUrl}/core/runtime/stage.js`);
      const meta = await page.evaluate(async () => {
        const { ExplainerStage } = await import("/core/runtime/stage.js");
        new ExplainerStage({ bgm: "bento_warm", narration: "Optional narration script." });
        return window.EXPLAINER_META;
      });
      await page.close();
      assert.equal(meta.bgm, "bento_warm", "ExplainerStage must keep the bgm option");
      assert.equal(meta.narration, "Optional narration script.", "ExplainerStage must keep the narration option");
    } finally {
      await srv.close();
    }

    const batchSize = 4;
    for (let i = 0; i < styles.length; i += batchSize) {
      const batch = styles.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map((s) => runReadcheck({ target: s.id, aspects: ["16:9", "9:16"], samples: 6, browserInstance: browser }))
      );
      for (const rep of results) {
        if (!rep.passed) {
          failures.push(rep);
          console.error(`  ✗ FAIL: ${rep.target}`, JSON.stringify(rep.aspects));
        }
      }
      console.log(`  ... verified ${Math.min(i + batchSize, styles.length)} / ${styles.length} styles`);
    }
  } finally {
    await browser.close();
  }
  assert.equal(failures.length, 0, `${failures.length} style(s) failed dual-aspect readcheck`);
  pass(`All ${styles.length} styles passed 16:9 & 9:16 boundary, collision, and motion QA`);
}

async function testDocsAndReadmes(styles) {
  console.log("\n[7/8] English-Only Gallery, SEO Assets & README Integrity Checks");
  const styleIds = new Set(styles.map((s) => s.id));
  assert.equal(LOCALES.length, 1);
  assert.equal(LOCALES[0].code, "en");
  assert.ok(!fs.existsSync(path.join(REPO_ROOT, "docs/i18n")), "docs/i18n should be removed in English-only mode");
  for (const { code } of LOCALES) {
    const site = SITE_PACKS[code];
    assert.ok(site.h1 && site.pill && README_PACKS[code].studioLead, `Missing copy in ${code}`);
    for (const id of Object.keys(site.showcase)) {
      assert.ok(id === "trailer" || styleIds.has(id), `Missing showcase style in ${code}: ${id}`);
    }
  }
  const readmeFiles = [
    "README.md",
  ];
  const requiredDocs = [
    ...readmeFiles,
    "styles/INDEX.md",
    "skills/explainer-video/references/style-catalog.md",
    "docs/index.html",
    "docs/styles-data.js",
    ...styles.map((s) => `docs/demos/${s.id}/index.html`),
    "docs/og-cover.png",
    "docs/readme/trailer-hero.webp",
    "docs/sitemap.xml",
    "docs/robots.txt",
    "docs/trailer/launch-trailer-16x9.mp4",
    "docs/vendor/jsm/geometries/RoundedBoxGeometry.js",
    "docs/vendor/jsm/environments/RoomEnvironment.js",
  ];
  for (const docFile of requiredDocs) {
    const abs = path.join(REPO_ROOT, docFile);
    assert.ok(fs.existsSync(abs) && fs.statSync(abs).size > 20, `Missing required documentation/Pages file: ${docFile}`);
  }

  for (const demoDir of fs.readdirSync(path.join(REPO_ROOT, "docs/demos"))) {
    const demoHtmlPath = path.join(REPO_ROOT, "docs/demos", demoDir, "index.html");
    if (!fs.existsSync(demoHtmlPath)) continue;
    const demoSrc = fs.readFileSync(demoHtmlPath, "utf-8");
    assert.ok(!demoSrc.includes("/node_modules/"), `Unrewritten /node_modules/ import in docs/demos/${demoDir}/index.html`);
    assert.ok(!demoSrc.includes("/core/runtime/"), `Unrewritten /core/runtime/ import in docs/demos/${demoDir}/index.html`);
    for (const line of demoSrc.split("\n")) {
      if (/^\s*import\s+/.test(line) && line.includes("from")) {
        const m = line.match(/from\s+(["'])([^"']+)([`"'])/);
        assert.ok(m && m[1] === m[3], `Mismatched import quotes in docs/demos/${demoDir}/index.html: ${line.trim()}`);
      }
    }
  }

  for (const readmeName of readmeFiles) {
    const content = fs.readFileSync(path.join(REPO_ROOT, readmeName), "utf-8");
    assert.ok(!content.includes("#gh-dark-mode-only"), `${readmeName} must use <picture> instead of HTML #gh-dark-mode-only`);
    assert.ok(content.includes("npx skills add doorlessai/explainer-video"), `${readmeName} must include skills.sh install command`);
    assert.ok(!content.includes("npx github:doorlessai/explainer-video"), `${readmeName} must not display retired npx repo-to-video block`);
    assert.ok(content.includes('id="sponsor-renoise"'), `${readmeName} must include Renoise sponsor anchor`);
    assert.ok(content.includes('id="sponsor-openspeaker"'), `${readmeName} must include OpenSpeaker sponsor anchor`);
    assert.ok(
      content.indexOf('id="sponsor-renoise"') < content.indexOf('id="sponsor-openspeaker"'),
      `${readmeName} must place OpenSpeaker #2 right below Renoise #1`
    );
    assert.equal(
      (content.match(/https:\/\/renoise\.ai\/\?utm_medium=github&amp;utm_source=explainer-video-chen-202612/g) || []).length,
      2,
      `${readmeName} must link both Renoise logo and CTA to full explainer-video UTM URL`
    );
    assert.equal(
      (content.match(/https:\/\/openspeaker\.ai\/\?r=403259&amp;s=explainer/g) || []).length,
      2,
      `${readmeName} must link both OpenSpeaker logo and CTA to full explainer-video referral+source URL`
    );
    assert.ok(!content.includes("compare.renoise.ai"), `${readmeName} must keep single tracked Renoise CTA without competing compare link`);
    const zh = readmeName.endsWith("README.zh-CN.md");
    const cells = new Map();
    for (const [, cell] of content.matchAll(/<td [^>]*>([\s\S]*?)<\/td>/g)) {
      const id = cell.match(/styles\/([a-z0-9-]+)\/STYLE\.md/)?.[1];
      if (id) cells.set(id, cell);
    }
    assert.equal(cells.size, styles.length, `Incomplete catalog in ${readmeName}`);
    for (const { id, benchmarkChannel: channel } of styles) {
      const cell = cells.get(id);
      assert.ok(cell, `Missing ${id} in ${readmeName}`);
      if (!channel) continue;
      const link = `<a href="${channel.url}">${channel.handle}</a>`;
      const subs = channel.subscribersDisplay;
      const credit = zh
        ? `视觉对标 ${link}${subs ? `（${subs} 订阅）` : ""}`
        : `Inspired by ${link}${subs ? ` (${subs})` : ""}`;
      assert.ok(cell.includes(credit), `Missing benchmark credit for ${id} in ${readmeName}`);
    }
    const srcMatches = [...content.matchAll(/(?:src|srcset)="([^"#]+)(?:#[^"]*)?"/g)];
    assert.ok(srcMatches.length >= 6, `Expected visual assets in ${readmeName}`);
    for (const m of srcMatches) {
      const rel = m[1];
      if (rel.startsWith("https://doorlessai.github.io/explainer-video/")) {
        const docsRel = rel.slice("https://doorlessai.github.io/explainer-video/".length);
        const absDocsAsset = path.join(REPO_ROOT, "docs", docsRel);
        assert.ok(fs.existsSync(absDocsAsset) && fs.statSync(absDocsAsset).size > 500, `Missing Pages asset for ${readmeName}: ${docsRel}`);
        continue;
      }
      if (/^https?:\/\//.test(rel)) continue;
      const absAsset = path.resolve(path.dirname(path.join(REPO_ROOT, readmeName)), rel);
      assert.ok(fs.existsSync(absAsset) && fs.statSync(absAsset).size > 500, `Missing or empty asset in ${readmeName}: ${rel}`);
    }
  }

  const trailerWebpSize = fs.statSync(path.join(REPO_ROOT, "docs/readme/trailer-hero.webp")).size;
  assert.ok(trailerWebpSize > 500_000 && trailerWebpSize < 5_000_000, `trailer-hero.webp must stay under 5MB Camo limit (got ${trailerWebpSize})`);
  const galleryHtml = fs.readFileSync(path.join(REPO_ROOT, "docs/index.html"), "utf-8");
  assert.match(galleryHtml, /<title>[^<]*Explainer Video/);
  assert.ok(galleryHtml.includes("npx skills add doorlessai/explainer-video"), "docs/index.html must feature skills.sh CLI install");
  assert.ok(!galleryHtml.includes("npx github:doorlessai/explainer-video"), "docs/index.html must not feature retired npx repo-to-video input");
  const inlineScripts = [...galleryHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(inlineScripts.length >= 1, "Expected inline script in docs/index.html");
  for (const sm of inlineScripts) {
    new vm.Script(sm[1], { filename: "docs/index.html" });
  }
  pass("English-only README, docs/index.html, OG assets, and docs/ JS verified");
}

async function testRepoCliAndTrailer() {
  console.log("\n[8/8] CLI & Single-Style Readcheck Verification");
  const listOut = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/cli.mjs"), "list"], { encoding: "utf-8" });
  assert.ok(listOut.includes("1 Deterministic Template(s)"), "CLI list should report 1 template");
  assert.ok(listOut.includes("vn-sarcastic-roast"), "CLI list should include vn-sarcastic-roast");
  const voicesOut = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/cli.mjs"), "voices"], { encoding: "utf-8" });
  assert.ok(voicesOut.includes("VieNeu-TTS Voice Library"), "CLI voices should display VieNeu voice catalog");
  assert.ok(isDirectCliRun(import.meta.url), "Cross-platform isDirectCliRun guard must match active script");
  const buildHelp = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/build-film.mjs"), "--help"], { encoding: "utf-8" });
  assert.ok(buildHelp.includes("Usage: node core/build-film.mjs"), "build-film.mjs CLI entrypoint must execute");
  const renderHelp = execFileSync(process.execPath, [path.join(REPO_ROOT, "core/render/render-video.mjs"), "--help"], { encoding: "utf-8" });
  assert.ok(renderHelp.includes("Usage: node core/render/render-video.mjs"), "render-video.mjs CLI entrypoint must execute");

  const qa = await runReadcheck({ target: "vn-sarcastic-roast", aspects: ["16:9", "9:16"], samples: 6 });
  assert.ok(qa.passed, "vn-sarcastic-roast must pass dual-aspect readcheck");
  pass("CLI, vn-sarcastic-roast dual-aspect QA, and entrypoints verified");
}

async function main() {
  await testCoreMotion();
  const styles = await testStylesCatalogAndDeterminism();
  await testMcpServer();
  await testPluginManifests();
  await testAudioPipeline();
  await testAllStylesReadcheck(styles);
  await testDocsAndReadmes(styles);
  await testRepoCliAndTrailer();
  console.log(`\n🎉 ALL ${passedCount}/8 TEST SUITES PASSED CLEANLY!`);
}

main().catch((err) => {
  console.error("\n❌ TEST SUITE FAILED:", err);
  process.exit(1);
});
