#!/usr/bin/env node
/**
 * explainer-video · core/scripts/sync-docs-assets.mjs
 * Syncs all styles into docs/demos/, docs/runtime/, docs/cards/ (poster + animated WebP),
 * and styles/INDEX.md.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllStyles, groupByStation } from "./build-catalog.mjs";
import { launchHeadlessBrowser } from "../render/browser.mjs";
import { renderExplainer } from "../render/render-video.mjs";
import { isDirectCliRun } from "../render/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const DOCS_DIR = path.join(REPO_ROOT, "docs");

const HERO_POSTER_TIMES = {
  "vn-cakhia-3d": 9.8,
  "vn-cakhia-shorts": 9.9,
  "vn-story-shorts": 19.2,
  "vn-sarcastic-roast": 9.4,
  "vn-news-brief": 8.5,
  "fern-3d-crime-room": 10.5,
  "ai-risk-creature-fable": 10.2,
  "dayone-docu-essay": 11.0,
  "infographics-flat-motion": 9.5,
  "stick-qa-history": 17.6,
  "teded-editorial-cutout": 11.8,
};

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dest, ent.name);
    if (ent.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function patchPathsForDocsRuntime(content) {
  return content
    .replace(/(["'])\/node_modules\/three\/build\/three\.module\.js\1/g, "$1../vendor/three.module.js$1")
    .replace(/(["'])\/docs\/vendor\/three\.module\.js\1/g, "$1../vendor/three.module.js$1")
    .replace(/(["'])\/node_modules\/three\/examples\/jsm\//g, "$1../vendor/jsm/")
    .replace(/(["'])\/docs\/vendor\/jsm\//g, "$1../vendor/jsm/");
}

function patchPathsForDocsDemo(content) {
  return content
    .replace(/(["'])\/core\/runtime\//g, "$1../../runtime/")
    .replace(/(["'])\/node_modules\/three\/build\/three\.module\.js\1/g, "$1../../vendor/three.module.js$1")
    .replace(/(["'])\/docs\/vendor\/three\.module\.js\1/g, "$1../../vendor/three.module.js$1")
    .replace(/(["'])\/node_modules\/three\/examples\/jsm\//g, "$1../../vendor/jsm/")
    .replace(/(["'])\/docs\/vendor\/jsm\//g, "$1../../vendor/jsm/");
}

export async function syncDocsAssets({ captureCards = true, onlyIds = null } = {}) {
  const styles = loadAllStyles();
  const stations = groupByStation(styles);

  // 1. Sync core/runtime -> docs/runtime
  const rtDest = path.join(DOCS_DIR, "runtime");
  fs.rmSync(rtDest, { recursive: true, force: true });
  copyDirRecursive(path.join(REPO_ROOT, "core/runtime"), rtDest);
  for (const name of fs.readdirSync(rtDest)) {
    if (!name.endsWith(".js")) continue;
    const p = path.join(rtDest, name);
    fs.writeFileSync(p, patchPathsForDocsRuntime(fs.readFileSync(p, "utf-8")), "utf-8");
  }

  // 2. Sync all styles/*/demo/index.html -> docs/demos/<id>/index.html
  const demosDest = path.join(DOCS_DIR, "demos");
  fs.rmSync(demosDest, { recursive: true, force: true });
  fs.mkdirSync(demosDest, { recursive: true });
  for (const s of styles) {
    const srcHtml = path.join(REPO_ROOT, "styles", s.id, "demo/index.html");
    if (!fs.existsSync(srcHtml)) continue;
    const dstDir = path.join(demosDest, s.id);
    fs.mkdirSync(dstDir, { recursive: true });
    fs.writeFileSync(
      path.join(dstDir, "index.html"),
      patchPathsForDocsDemo(fs.readFileSync(srcHtml, "utf-8")),
      "utf-8"
    );
  }

  // 3. Write updated styles/INDEX.md
  const idxLines = [
    "# Danh mục Style (`styles/`)",
    "",
    "| Style ID | Tên | Tỷ lệ chính | BGM | Mô tả ngắn |",
    "| :--- | :--- | :---: | :--- | :--- |",
    ...styles.map((s) => {
      const primary = (s.supports && s.supports[0]) || "16:9";
      return `| \`${s.id}\` | [${s.titleEn}](${s.id}/STYLE.md) | \`${primary}\` | \`${s.bgm || "editorial_pulse"}\` | ${s.taglineEn} |`;
    }),
    "",
  ];
  fs.writeFileSync(path.join(REPO_ROOT, "styles/INDEX.md"), idxLines.join("\n"), "utf-8");

  // 4. Capture crisp WebP poster + compact animated WebP preview for every style!
  const cardReport = [];
  if (captureCards) {
    const cardsDir = path.join(DOCS_DIR, "cards");
    fs.mkdirSync(cardsDir, { recursive: true });
    const browser = await launchHeadlessBrowser();
    try {
      const targetStyles = onlyIds && onlyIds.length ? styles.filter((s) => onlyIds.includes(s.id)) : styles;
      for (const s of targetStyles) {
        const primaryAspect = (s.supports && s.supports[0]) === "9:16" ? "9:16" : "16:9";
        const isPort = primaryAspect === "9:16";
        const outPoster = path.join(cardsDir, `${s.id}.webp`);
        const outWebp = path.join(cardsDir, `${s.id}-anim.webp`);
        const posterTime = HERO_POSTER_TIMES[s.id] ?? Math.min((s.duration || 24) * 0.4, 9.5);
        await renderExplainer({
          target: s.id,
          aspect: primaryAspect,
          outPoster,
          posterTime,
          posterWidth: isPort ? 540 : 800,
          outWebp,
          webpFps: 10,
          webpWidth: isPort ? 360 : 540,
          webpDuration: 3.6,
          webpTrailer: true,
          browserInstance: browser,
        });
        cardReport.push({
          id: s.id,
          aspect: primaryAspect,
          posterKB: Math.round(fs.statSync(outPoster).size / 1024),
          animKB: Math.round(fs.statSync(outWebp).size / 1024),
        });
        console.error(`[sync-docs] Captured ${s.id} (${primaryAspect}): poster=${cardReport.at(-1).posterKB}KB, anim=${cardReport.at(-1).animKB}KB`);
      }
    } finally {
      await browser.close();
    }
  }

  console.log(JSON.stringify({ ok: true, styleCount: styles.length, cards: cardReport }, null, 2));
}

if (isDirectCliRun(import.meta.url)) {
  const onlyIdx = process.argv.indexOf("--only");
  const onlyIds = onlyIdx >= 0 && process.argv[onlyIdx + 1] ? process.argv[onlyIdx + 1].split(",").map((s) => s.trim()).filter(Boolean) : null;
  syncDocsAssets({ captureCards: !process.argv.includes("--no-cards"), onlyIds }).catch((err) => {
    console.error("sync-docs-assets failed:", err);
    process.exit(1);
  });
}
