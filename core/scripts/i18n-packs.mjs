// explainer-video · scripts/i18n-packs.mjs
// English-only localization pack for the Live 60fps Gallery (`docs/index.html`)
// and the root `README.md`.

export const LOCALES = [
  { code: "en", label: "🇺🇸 EN", nativeName: "English", htmlLang: "en" },
];

export const SITE_PACKS = {
  en: {
    pill: "MIT Open Source · Vietnamese Biting Satire · $0 API cost",
    h1: "Create <em>Vietnamese biting satire &amp; roast videos</em> in pure code.",
    desc: "Deterministic HiDPI Canvas template (vn-sarcastic-roast) with native 16:9 & 9:16 framing, offline 48kHz VieNeu-TTS-Rust voices, pure-Node.js Foley/BGM mixing, and -14 LUFS mastering at $0 AI video cost.",
    tabAgent: "AI Agent Install",
    tabCli: "skills.sh CLI",
    agentCmd: "Install https://github.com/doorlessai/explainer-video and read skills/explainer-video/SKILL.md",
    search: "Search styles",
    categories: "Collections",
    featuredNav: "✦ Featured Style",
    allNav: "All Styles",
    featuredTitle: "✦ Vietnamese Biting Satire & Roast",
    featuredSub: "Editorial caricature cast, red marker slashes, and spring-slammed rubber stamps — click to preview at 60fps.",
    allTitle: "All Styles",
    allSub: "Click the card to preview live in 16:9 or 9:16 and copy its prompt.",
    countSuffix: "style",
    liveBadge: "60fps Live",
    copyPrompt: "Copy prompt",
    copied: "Copied",
    inspect: "Expand",
    trailerPill: "▶ 40s Trailer",
    soundOn: "Sound On",
    soundOff: "Muted",
    stations: {
      "02-viral-shorts": "Viral Shorts & Satire",
    },
    showcase: {
      trailer: "▶ 40s Trailer",
      "vn-sarcastic-roast": "VN Biting Satire",
    },
  },
};

export const README_PACKS = {
  en: {
    studioLead: "Lightweight, zero-Python Vietnamese biting satire & roast video studio in pure Canvas code — $0 AI video cost.",
    workflowLine: "💬 **One prompt** → 🎨 **Vietnamese Biting Satire (`vn-sarcastic-roast`)** → 🎙️ **VieNeu-TTS-Rust (48 kHz, 33 voices)** → 🎬 **1080p MP4 (-14 LUFS)**",
    studioSub: "Deterministic HiDPI `Canvas` studio powered by **`vn-sarcastic-roast`** — zero Python, zero NumPy/SciPy/Pillow, zero Three.js (`node_modules` ~14 MB). Renders crisp **`16:9`** and **`9:16`** 1080p MP4s locally using **Node.js**, **Headless Chromium**, **FFmpeg**, pure-Node.js procedural BGM/Foley DSP, and **VieNeu-TTS-Rust** offline Vietnamese voices.",
    watchWithSound: "▶ Preview vn-sarcastic-roast Live ↗",
    nav: ["Preview Style Live ↗", "Overview", "Usage", "Quick Start", "Style", "FAQ"],
    guideNav: "Architecture",
    overviewHeading: "## Project Overview & Architecture",
    overviewBody: `\`explainer-video\` compiles deterministic HTML5 Canvas scenes into broadcast-ready **1080p H.264 MP4** videos, animated WebP previews, and synced \`.srt\` subtitles — completely locally with **zero Python runtime** and **$0 AI video/TTS API bills**.

### Lightweight Stack
| Layer | Implementation | Footprint / Notes |
| :--- | :--- | :--- |
| **Scene & Visual QA** | Pure HTML5 2D Canvas + [readcheck.mjs](core/render/readcheck.mjs) | Runs directly inside headless Chromium (\`playwright-core\`, ~14 MB \`node_modules\`). Checks edge clipping, text collisions, and frame motion directly on canvas pixels. |
| **Vietnamese Neural TTS** | [vieneu-tts.mjs](core/audio/vieneu-tts.mjs) → **VieNeu-TTS-Rust** (\`vieneu worker\`) | Pure-Rust 48 kHz offline TTS (\`q8\` GGUF ~186 MB, CPU-first, ~500 MB RAM). 33 built-in North/Central/South voices, zero-shot voice cloning, multi-speaker scenes, prosody & emotion control, exact cue/SRT alignment. |
| **BGM, Foley SFX & Mix** | [synth-audio.mjs](core/audio/synth-audio.mjs) + [mix-master.mjs](core/audio/mix-master.mjs) | 100% pure-Node.js \`Float64Array\` DSP: 14 procedural Foley SFX, 6 ambient BGM beds, \`O(N)\` sidechain voice ducking (\`-9 dB\`), mastered to \`-14 LUFS\` via FFmpeg \`loudnorm\`. |
| **Video & WebP Export** | [render-video.mjs](core/render/render-video.mjs) → **FFmpeg** | Deterministic \`window.seekTo(frame / fps)\` frame capture piped to H.264 MP4 + \`libwebp\` / \`libwebp_anim\` posters and previews. |

\`\`\`text
Scene HTML (16:9 & 9:16, window.seekTo(t))
   ├──► core/render/readcheck.mjs   (In-browser layout, collision & motion QA)
   ├──► core/audio/vieneu-tts.mjs   (VieNeu-TTS-Rust 48kHz worker -> voice.wav + captions.srt/json)
   ├──► core/audio/mix-master.mjs   (Pure-Node.js BGM + 14 Foley SFX + -9dB ducking -> -14 LUFS)
   └──► core/render/render-video.mjs (Headless Chrome frames + FFmpeg -> 1080p MP4 + WebP)
\`\`\`

### Project Structure
\`\`\`text
explainer-video/
├── core/
│   ├── cli.mjs                  # Unified CLI (render, voices, list, studio)
│   ├── build-film.mjs           # End-to-end QA -> TTS -> Mix -> MP4 compiler
│   ├── audio/
│   │   ├── vieneu-tts.mjs       # VieNeu-TTS-Rust worker/HTTP adapter + SRT aligner
│   │   ├── synth-audio.mjs      # Pure-Node.js 14 Foley SFX + 6 BGM synthesizer
│   │   ├── mix-master.mjs       # Pure-Node.js sidechain mixer + -14 LUFS master
│   │   └── openspeaker-tts.mjs  # Optional cloud studio TTS adapter (ElevenLabs/Vbee/MiniMax)
│   ├── render/                  # Static server, Chromium launcher, readcheck QA, MP4/WebP renderer
│   ├── runtime/                 # Deterministic Canvas stage, camera, motion & broadcast captions
│   ├── mcp/                     # Antigravity / Claude Code MCP Studio server
│   └── tests/                   # Automated test suite (npm test)
├── styles/vn-sarcastic-roast/   # Vietnamese biting satire template (STYLE.md + demo/index.html)
├── skills/explainer-video/      # AI coding agent skill & director references
└── docs/                        # Architecture docs & live gallery assets
\`\`\``,
    usageHeading: "## Usage Guide",
    usageBody: `### 1. Prerequisites
- **Node.js 20+** and **FFmpeg** (with \`libx264\`, \`libwebp\`, \`loudnorm\`)
- **Google Chrome / Chromium** installed locally (auto-detected by \`core/render/browser.mjs\`, or set \`CHROME_PATH\`)
- **Zero Python required** for rendering, QA, TTS, BGM, Foley, or mastering.

\`\`\`bash
cd explainer-video
npm install
\`\`\`

### 2. One-Time Setup for VieNeu-TTS-Rust (Offline Vietnamese Voices)
\`explainer-video\` auto-discovers the \`vieneu\` binary from \`VIENEU_BIN\`, \`./bin/vieneu\`, \`../VieNeu-TTS-Rust/target/release/vieneu\`, \`../VieNeu-TTS-Rust/vieneu\`, or \`PATH\` (or connects to a running \`vieneu serve\` daemon via \`VIENEU_SERVER_URL\`).

\`\`\`bash
# Option A (fastest): download prebuilt Linux x64 binary + q8 GGUF model (~186 MB)
cd ../VieNeu-TTS-Rust
curl -fLO https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest/download/vieneu-linux-x86_64.tar.gz
tar -xzf vieneu-linux-x86_64.tar.gz --strip-components=1
./vieneu download --model q8

# Option B: build from source in ../VieNeu-TTS-Rust
cargo build --release --bin vieneu
./target/release/vieneu download --model q8
\`\`\`

> **Note:** Without the \`vieneu\` binary installed yet, \`explainer-video\` gracefully falls back to a deterministic silent WPM timing track (or pass \`--offline-tts\`) so visual previews, QA, and tests still work out of the box. Pass \`--strict\` to \`vieneu-tts.mjs\` to fail instead of falling back.

### 3. Browse & Choose Voices (33 Built-In Voices + Clones)
\`\`\`bash
# List all 33 built-in North / Central / South voices + any saved cloned voices
node core/cli.mjs voices

# Filter by region or gender
node core/cli.mjs voices --region Nam --gender nu
\`\`\`

Popular picks for \`vn-sarcastic-roast\`:
- \`adam_bua\` *(North · Male)* — sharp, cheeky comedic delivery (great default for satire)
- \`hai_dang\` *(North · Male)* — crisp editorial narrator
- \`truc_ly\` / \`mai_anh\` *(North · Female)* — deadpan / news-anchor delivery
- \`thuy_dung\` *(South · Female)* · \`quang_son\` *(Central · Male)*

### 4. Build a Complete 1080p Film (One Command)
\`\`\`bash
# Full 16:9 YouTube MP4 with VieNeu voiceover, synced .srt, Foley SFX & -14 LUFS mix
node core/build-film.mjs vn-sarcastic-roast \\
  --aspect 16:9 \\
  --voice adam_bua \\
  --tts-model q8 \\
  --prosody expressive \\
  --speed 1.06 \\
  --out out/roast-16x9.mp4 \\
  --poster out/poster.webp

# Export both 16:9 and 9:16 via unified CLI
node core/cli.mjs render vn-sarcastic-roast \\
  --aspect both \\
  --voice truc_ly \\
  --out out/roast.mp4
\`\`\`

### 5. Standalone Audio, Multi-Speaker TTS, QA & Preview Commands
\`\`\`bash
# Live interactive 60fps preview in browser (with 16:9 <-> 9:16 toggle & scrub bar)
npm run serve

# Automated dual-aspect visual QA (edge clipping, text overlap, blank/frozen frame check)
node core/render/readcheck.mjs vn-sarcastic-roast --aspect both

# Standalone TTS with per-scene multi-speaker voices & emotion control
node core/audio/vieneu-tts.mjs \\
  --scenes-json '[{"narration":"Vào cửa 0 đồng, ra cửa âm ví.","voice":"adam_bua"},{"narration":"Phễu càng sâu, Thầy càng thương.","voice":"truc_ly","emotion":"vui"}]' \\
  --out-wav out/voice.wav \\
  --out-srt out/captions.srt \\
  --out-json out/captions.json

# Standalone procedural Foley SFX / BGM & -14 LUFS mixer (pure Node.js)
node core/audio/synth-audio.mjs --sfx stamp --out out/stamp.wav
node core/audio/mix-master.mjs \\
  --duration 24 \\
  --bgm editorial_pulse \\
  --voice out/voice.wav \\
  --events-json '[{"t":0.1,"sfx":"pop"},{"t":2.25,"sfx":"stamp"}]' \\
  --out out/mix.wav

# Run the full automated verification suite
npm test
\`\`\``,
    whyHeading: "## Why Explainer Video?",
    whyTable: `| Approach | Text & Data Accuracy | Cost per Video | Effort & Style Consistency |
| :--- | :--- | :--- | :--- |
| **AI Video Models** (Sora / Runway / Kling) | Garbled Vietnamese diacritics, hallucinated numbers & charts | $5 – $30 / video (gacha retries) | Unpredictable look; changing 1 word means re-rolling |
| **Coding from Scratch** (Remotion / Manim) | Crisp programmatic text | $0 | Hours of manual scene & camera scaffolding |
| **Explainer Video (This Skill)** | **Crisp 1080p Vietnamese Unicode Canvas + auto overlap QA** | **$0 API bills** | **1 prompt directs a full 6-act Vietnamese satire film with offline VieNeu-TTS voiceover** |`,
    featuredHeading: "## Featured Style — Vietnamese Biting Satire & Roast",
    featuredQuote: "Editorial caricature cast, aggressive red felt-marker slashes, upsell funnel expose, and spring-slammed crimson rubber stamps — rendered 100% in deterministic Canvas code with crisp Vietnamese typography:",
    expandDrawerHint: "Click to expand animated preview",
    quickHeading: "## Quick Start (AI Coding Agents)",
    quickIntro: "Works locally with **Claude Code**, **OpenAI Codex**, **Google Antigravity**, and **Cursor** — zero Python and no paid image/video API keys needed.",
    step1Title: "### 1. Install via your coding agent",
    step1Desc: "Send this single prompt to your agent:",
    installPrompt: `Help me install https://github.com/doorlessai/explainer-video — clone it, run npm install, connect skills/explainer-video, and read SKILL.md.`,
    skillsShDesc: "Or install in one command via [skills.sh](https://skills.sh):",
    step2Title: "### 2. Describe the Vietnamese satire video you want",
    promptYoutubeLabel: "Vietnamese Biting Satire (16:9 YouTube):",
    createPrompt: `Using explainer-video in the vn-sarcastic-roast style, create a 24-second 16:9 Vietnamese satire video roasting get-rich-quick courses, with VieNeu-TTS voice (--voice adam_bua), synced captions, Foley SFX, and -14 LUFS 1080p MP4 output.`,
    promptLaunchLabel: "Vietnamese Satire Short (9:16 TikTok / Reels / Shorts):",
    launchCreatePrompt: `Using explainer-video in the vn-sarcastic-roast style, create a 24-second 9:16 vertical Vietnamese satire Short mocking corporate hustle promises, with VieNeu-TTS voiceover (--voice truc_ly), synced captions, and 1080p MP4 export.`,
    manualDetailsSummary: "Manual agent plugin setup (Antigravity / Claude Code / Codex / Cursor)",
    catalogHeading: "## Style Catalog — Vietnamese Biting Satire (`vn-sarcastic-roast`)",
    catalogIntro: "Natively reframes for **`16:9`** and **`9:16`** with 33 offline Vietnamese voices via `VieNeu-TTS-Rust` — click below to expand the animated preview:",
    faqHeading: "## FAQ",
    faqs: [
      [
        "Is this really 100% free and offline with $0 API cost?",
        "Yes — MIT open-source with zero subscriptions. Every frame renders deterministically in local headless Chromium (`Canvas`, `CSS3`), voiceovers synthesize offline in pure Rust via `VieNeu-TTS-Rust` (`q8` GGUF, 48 kHz), and BGM/Foley mixes locally in pure Node.js + FFmpeg (`-14 LUFS`), so **rendering 1080p videos costs $0 in third-party API bills**."
      ],
      [
        "Does it require Python, NumPy, SciPy, or PyTorch?",
        "No. The entire runtime pipeline (visual rendering, Readcheck QA, procedural Foley/BGM synthesis, sidechain ducking, WebP export, and VieNeu-TTS voiceover) runs with **0% Python** — only **Node.js**, **Chromium**, **FFmpeg**, and the standalone **`vieneu`** Rust binary."
      ],
      [
        "How does it compare to AI video models (Sora/Runway) or Remotion/Manim?",
        "**AI video models** mangle Vietnamese diacritics, hallucinate numbers, and charge per retry. **Remotion & Manim** require building scenes from scratch. **`explainer-video`** equips your coding agent with a battle-tested Vietnamese satire stage (`vn-sarcastic-roast`) plus automated `readcheck` overlap QA — crisp Vietnamese typography and instant re-renders."
      ],
      [
        "Which Vietnamese voices are supported and can I switch voices per scene?",
        "`core/audio/vieneu-tts.mjs` connects to `VieNeu-TTS-Rust` with **33 built-in voices** across North, Central, and South accents (e.g. `adam_bua`, `hai_dang`, `truc_ly`, `thuy_dung`, `quang_son`) plus zero-shot voice cloning (`voices/<id>.json`). Pass `--voice <id>` for a single narrator or `--scenes-json` for multi-speaker dialogue within the same video."
      ],
      [
        "Do I need a dedicated GPU?",
        "No. Both headless Canvas rendering and `VieNeu-TTS-Rust` (`--model q8`, ~500 MB RAM) are **CPU-first** and run smoothly on any modern laptop. Optional Metal/CUDA acceleration is available via `--gpu`."
      ],
      [
        "Does vn-sarcastic-roast support both 16:9 horizontal and 9:16 vertical?",
        "Yes. It natively adapts to `16:9` (1920×1080) and `9:16` (1080×1920), and the automated `readcheck` suite verifies text bounds and collisions in both formats."
      ]
    ],
    roadmapHeading: "## Roadmap",
    roadmapIntro: "Open-source milestones:",
    milestones: [
      ["x", "Vietnamese Satire Engine", "vn-sarcastic-roast dual-aspect Canvas stage, Vietnamese neural TTS (vi-VN), and automated readcheck QA"],
    ],
    communityHeading: "## Community",
    communityBody: `Built a satire video with this skill? Join our **[Telegram Community](https://t.me/explainerskill)** or follow **[@AveryRunsAI](https://x.com/AveryRunsAI)** on X for pure-code video workflows.`,
    sisterText: "Need **character-led 2D stick-figure storytelling**? Explore our sister project [**`doorlessai/stickman-video-director`**](https://github.com/doorlessai/stickman-video-director) ([Stickman Telegram](https://t.me/stickmanskill)).",
    licenseHeading: "## License",
    licenseText: "Released under the [MIT License](LICENSE). Free for personal and commercial use.",
  },
};

const RENOISE_EXPLAINER_URL_HTML = "https://renoise.ai/?utm_medium=github&amp;utm_source=explainer-video-chen-202612";
const OPENSPEAKER_EXPLAINER_URL_HTML = "https://openspeaker.ai/?r=403259&amp;s=explainer";

const SPONSOR_PACKS = {
  en: {
    sponsorHeading: "Sponsors",
    sponsorSupportCta: "Support this project ↗",
    sponsorRenoiseHtml: `<p>Realistic footage, AI presenters or product ads? Drop in a reference or idea: top AI video models, one subscription, consistent characters.</p><p>Cutting Room auto-edits captions and sound in minutes on Web, mobile, or Claude Code / Codex via MCP — with 1080p video from $0.033/s.</p><p>🔥 <strong>Advanced annual 79% off for a limited time — under $1.40/day, unlimited popular models for new members.</strong> <a href="${RENOISE_EXPLAINER_URL_HTML}">Unlock Unlimited + 79% Off&nbsp;→</a></p>`,
    sponsorOpenSpeakerHtml: `<p>OpenSpeaker is an affordable multi-provider AI voiceover &amp; audio API built for creators and AI agents — access ElevenLabs, MiniMax, Fish Audio, Vbee, and Edge voices through one unified API or MCP server (Claude Code / Codex / Cursor), with built-in SRT transcript alignment.</p><p>Pay as you go with no monthly subscription required — <strong>starting at $5 for 1,000,000 credits</strong>. <a href="${OPENSPEAKER_EXPLAINER_URL_HTML}">Get Started with OpenSpeaker&nbsp;→</a></p>`,
  },
};

for (const [loc, sp] of Object.entries(SPONSOR_PACKS)) {
  if (README_PACKS[loc]) Object.assign(README_PACKS[loc], sp);
}
