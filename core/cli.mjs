#!/usr/bin/env node
/**
 * explainer-video · bin/cli.mjs
 * Unified Developer CLI & Instant Repo-to-3D-Video Generator (`npx explainer-video ...`)
 *
 * Examples:
 *   npx explainer-video vercel/ai
 *   npx explainer-video https://github.com/anthropics/claude-code --style github-3d-skyline
 *   npx explainer-video . --aspect both --voice
 *   npx explainer-video list
 *   npx explainer-video render blackhole-glsl --out out/blackhole.mp4
 *   npx explainer-video studio
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { REPO_ROOT, startStaticServer } from "./render/server.mjs";
import { loadAllStyles, groupByStation } from "./scripts/build-catalog.mjs";
import { resolveRepoOrUrlPayload, encodePayloadBase64Url } from "./repo-ingest.mjs";
import { listVieNeuVoices } from "./audio/vieneu-tts.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const STYLE_ALIASES = {
  satire: "vn-sarcastic-roast",
  roast: "vn-sarcastic-roast",
  vn: "vn-sarcastic-roast",
};

const LAUNCH_COMPATIBLE_STYLES = new Set([
  "vn-sarcastic-roast",
]);

function printHelp() {
  const styles = loadAllStyles();
  const { version } = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf-8"));
  console.log(`
  ◆ explainer-video v${version} — 100+ YouTube 3D & animation styles + developer 3D launches in pure code

  INSTANT REPO / URL TO 3D LAUNCH VIDEO:
    npx explainer-video <owner/repo>                    Turn any GitHub repo into a 3D launch MP4
    npx explainer-video https://github.com/owner/repo   Full GitHub URL -> 1080p MP4 (-14 LUFS audio)
    npx explainer-video .                               Turn your current local repo into a launch MP4
    npx explainer-video <repo> --style skyline          Choose: macbook (default) | skyline | cli
    npx explainer-video <repo> --aspect both            Export both 16:9 (X/YouTube) & 9:16 (Reels/Shorts)
    npx explainer-video <repo> --voice                  Add neural TTS voiceover + .srt subtitles

  STUDIO & ENGINE COMMANDS:
    npx explainer-video list                            List all ${styles.length} deterministic templates (${groupByStation(styles).length} categories)
    npx explainer-video voices [--region Nam]           List all 33 built-in VieNeu Vietnamese voices & saved clones
    npx explainer-video render <style-id> --out a.mp4   Render any of the ${styles.length} templates or custom HTML
    npx explainer-video studio [--port 4173]            Launch local interactive gallery & live stage
    npx explainer-video trailer                         Render the 24s 128-BPM flagship sizzle trailer

  OPTIONS:
    --style <id>       Template: vn-sarcastic-roast (default)
    --aspect <ratio>   16:9 (default) | 9:16 | both
    --out <file.mp4>   Output MP4 file path (default: ./out/<name>-launch.mp4)
    --webp <file.webp> Optional looping animated WebP preview
    --fps <number>     Frame rate (default: 30)
    --duration <sec>   Override clip duration in seconds
    --voice [name]     Synthesize VieNeu-TTS voiceover + .srt (optional voice slug e.g. adam_bua, truc_ly)
    --tts-model <id>   VieNeu model variant: q8 (default) | base | nano
    --speed <0.5..2>   Pitch-preserving speech speed
    --prosody <mode>   auto (default) | expressive | off
    --emotion <name>   Optional emotion preset (vui, buon, gian, ke_chuyen, kinh_di...)
    --offline-tts      Use silent WPM timing fallback without VieNeu binary
    --silent           Skip -14 LUFS BGM & Foley audio mastering
`);
}

function getOpt(args, flag, def = null) {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length && !args[idx + 1].startsWith("--") ? args[idx + 1] : def;
}

function sanitizeSlug(str) {
  return String(str || "launch")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "launch";
}

async function runList() {
  const styles = loadAllStyles();
  const groups = groupByStation(styles);
  console.log(`\n  ◆ Explainer Video Catalog — ${styles.length} Deterministic Template(s) across ${groups.length} Category`);
  console.log("    Vietnamese Biting Satire & Roast in pure code (vi-VN TTS + 16:9 / 9:16)\n");
  for (const g of groups) {
    console.log(`  [${g.id.slice(0, 2)}] ${g.titleEn} (${g.styles.length})`);
    for (const s of g.styles) {
      console.log(`       • ${s.id.padEnd(26)} ${s.titleEn}  [${(s.tech || []).join(", ")}]`);
    }
    console.log("");
  }
}

async function runStudio(args) {
  const port = Number(getOpt(args, "--port", "4173"));
  const srv = await startStaticServer({ rootDir: process.cwd(), port });
  const docsExists = fs.existsSync(path.join(REPO_ROOT, "docs/index.html"));
  if (path.resolve(process.cwd()) !== path.resolve(REPO_ROOT) && docsExists) {
    await srv.close();
    const repoSrv = await startStaticServer({ rootDir: REPO_ROOT, port });
    console.log(`\n  ◆ Explainer Video Studio live at: ${repoSrv.baseUrl}/docs/index.html\n  Press Ctrl+C to stop.\n`);
    return;
  }
  console.log(`\n  ◆ Explainer Video Studio live at: ${srv.baseUrl}/docs/index.html\n  Press Ctrl+C to stop.\n`);
}

async function renderTargetWithOptions(
  targetSpec,
  { aspect, fps, duration, outMp4, outWebp, withVoice, voice, ttsModel, speed, prosody, emotion, offlineTts, silent }
) {
  if (!silent && !duration) {
    const { buildCompleteFilm } = await import("./build-film.mjs");
    return buildCompleteFilm({
      target: targetSpec,
      aspect,
      fps,
      outMp4,
      outWebp,
      withVoice,
      voice,
      ttsModel,
      speed,
      prosody,
      emotion,
      offlineTts,
      skipQa: false,
    });
  }
  const { renderExplainer } = await import("./render/render-video.mjs");
  return renderExplainer({
    target: targetSpec,
    aspect,
    fps,
    duration,
    outMp4,
    outWebp,
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args[0] === "--help" || args[0] === "-h" || args[0] === "help") {
    printHelp();
    return;
  }

  const sub = args[0];

  if (sub === "list" || sub === "ls") {
    await runList();
    return;
  }

  if (sub === "voices") {
    const rest = args.slice(1);
    const info = listVieNeuVoices({
      region: getOpt(rest, "--region"),
      gender: getOpt(rest, "--gender"),
      style: getOpt(rest, "--style"),
    });
    if (rest.includes("--json")) {
      console.log(JSON.stringify(info, null, 2));
    } else {
      console.log(`\n  ◆ VieNeu-TTS Voice Library — ${info.total} voice(s) (${info.presets} presets, ${info.cloned} cloned)\n`);
      for (const v of info.voices) {
        const star = v.featured ? "★" : " ";
        console.log(`  ${star} ${v.id.padEnd(18)} ${v.name.padEnd(18)} [${v.region || "-"} · ${v.gender || "-"} · ${v.style || "-"}]`);
      }
      console.log("");
    }
    return;
  }

  if (sub === "studio" || sub === "serve" || sub === "preview") {
    await runStudio(args.slice(1));
    return;
  }

  if (sub === "trailer") {
    const trailerScript = path.join(REPO_ROOT, "core/scripts/build-launch-trailer.mjs");
    const res = spawnSync(process.execPath, [trailerScript, ...args.slice(1)], { stdio: "inherit" });
    process.exit(res.status ?? 0);
  }

  const fps = Number(getOpt(args, "--fps", "30"));
  const durationOpt = getOpt(args, "--duration");
  const duration = durationOpt ? Number(durationOpt) : null;
  const aspectArg = getOpt(args, "--aspect", "16:9");
  const outArg = getOpt(args, "--out", null);
  const webpArg = getOpt(args, "--webp", null);
  const withVoice = args.includes("--voice") || args.includes("--with-voice");
  const voice = getOpt(args, "--voice") || getOpt(args, "--with-voice") || null;
  const ttsModel = getOpt(args, "--tts-model", process.env.VIENEU_MODEL || "q8");
  const speedOpt = getOpt(args, "--speed");
  const speed = speedOpt !== null ? Number(speedOpt) : null;
  const prosody = getOpt(args, "--prosody", "auto");
  const emotion = getOpt(args, "--emotion");
  const offlineTts = args.includes("--offline-tts");
  const silent = args.includes("--silent") || args.includes("--no-audio");
  const renderOpts = { fps, duration, outWebp: webpArg, withVoice, voice, ttsModel, speed, prosody, emotion, offlineTts, silent };

  // Explicit `render <style-or-html>` subcommand
  if (sub === "render") {
    const target = args[1];
    if (!target) {
      console.error("Usage: npx explainer-video render <style-id-or-html> [--out out/video.mp4]");
      process.exit(1);
    }
    const aspects = aspectArg === "both" ? ["16:9", "9:16"] : [aspectArg];
    for (const asp of aspects) {
      const suf = asp === "9:16" ? "9x16" : "16x9";
      const outMp4 =
        aspects.length > 1 && outArg
          ? outArg.replace(/\.mp4$/i, `-${suf}.mp4`)
          : outArg || path.resolve(process.cwd(), "out", `${sanitizeSlug(target)}-${suf}.mp4`);
      console.log(`  ◆ Rendering ${target} (${asp}) -> ${outMp4}`);
      await renderTargetWithOptions(target, { ...renderOpts, aspect: asp, outMp4 });
      console.log(`  ✓ Saved ${outMp4}`);
    }
    return;
  }

  // Check if `sub` is a built-in style ID (when no repo slash/URL)
  const directStylePath = path.join(REPO_ROOT, "styles", sub, "demo", "index.html");
  if (fs.existsSync(directStylePath) && !sub.includes("/") && sub !== ".") {
    const aspects = aspectArg === "both" ? ["16:9", "9:16"] : [aspectArg];
    for (const asp of aspects) {
      const suf = asp === "9:16" ? "9x16" : "16x9";
      const outMp4 =
        aspects.length > 1 && outArg
          ? outArg.replace(/\.mp4$/i, `-${suf}.mp4`)
          : outArg || path.resolve(process.cwd(), "out", `${sub}-${suf}.mp4`);
      console.log(`  ◆ Rendering template ${sub} (${asp}) -> ${outMp4}`);
      await renderTargetWithOptions(sub, { ...renderOpts, aspect: asp, outMp4 });
      console.log(`  ✓ Saved ${outMp4}`);
    }
    return;
  }

  // Instant Repo / Directory / URL -> Personalized 3D Launch Video!
  const rawStyle = getOpt(args, "--style", "vn-sarcastic-roast");
  const chosenStyle = STYLE_ALIASES[rawStyle] || rawStyle;
  const templateId = LAUNCH_COMPATIBLE_STYLES.has(chosenStyle) ? chosenStyle : "vn-sarcastic-roast";

  const payload = await resolveRepoOrUrlPayload(sub);
  if (!payload) {
    console.error(`Could not resolve repository, URL, or template: "${sub}". Run "npx explainer-video --help" for usage.`);
    process.exit(1);
  }

  const encoded = encodePayloadBase64Url(payload);
  const targetWithPayload = `${templateId}?payload=${encoded}`;
  const aspects = aspectArg === "both" ? ["16:9", "9:16"] : [aspectArg];

  console.log(`\n  ◆ explainer-video v4.0.0 — Instant Repo-to-Film Compiler`);
  console.log(`    Repository  ${payload.fullName}${payload.stars ? ` (★ ${payload.stars.toLocaleString("en-US")})` : ""} · ${payload.language} · ${payload.license}`);
  console.log(`    Tagline     ${payload.tagline}`);
  console.log(`    Template    ${templateId}`);
  console.log(`    Audio       ${silent ? "Silent MP4" : withVoice ? "Neural TTS + Foley + -14 LUFS Master" : "Studio Score + Foley SFX (-14 LUFS)"}`);

  for (const asp of aspects) {
    const suf = asp === "9:16" ? "9x16" : "16x9";
    const defaultName = aspects.length > 1 ? `${sanitizeSlug(payload.name)}-launch-${suf}.mp4` : `${sanitizeSlug(payload.name)}-launch.mp4`;
    const outMp4 =
      aspects.length > 1 && outArg
        ? outArg.replace(/\.mp4$/i, `-${suf}.mp4`)
        : outArg || path.resolve(process.cwd(), "out", defaultName);

    console.log(`    Rendering   ${asp} -> ${outMp4} ...`);
    await renderTargetWithOptions(targetWithPayload, {
      ...renderOpts,
      aspect: asp,
      outMp4,
    });
    console.log(`  ✓ Ship-ready MP4 saved: ${outMp4}\n`);
  }
}

main().catch((err) => {
  console.error("explainer-video error:", err.message || err);
  process.exit(1);
});
