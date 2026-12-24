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
    desc: "Deterministic HiDPI Canvas template (vn-sarcastic-roast) with native 16:9 & 9:16 framing, Vietnamese neural TTS (vi-VN), captions, Foley SFX, and -14 LUFS mastering at $0 AI video cost.",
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
    studioLead: "Create razor-sharp Vietnamese biting satire & roast videos in pure code — $0 AI video cost.",
    workflowLine: "💬 **One prompt** → 🎨 **Vietnamese Biting Satire (`vn-sarcastic-roast`)** → 🎬 **Finished 1080p MP4 (Vietnamese voice, captions & sound)**",
    studioSub: "Deterministic HiDPI `Canvas` studio powered by **`vn-sarcastic-roast`** — built for sharp Vietnamese satire, mocking editorial exposes, and expectations-vs-reality Shorts in both **`16:9`** and **`9:16`**, with built-in Vietnamese neural TTS (`vi-VN`). Render crisp 1080p MP4s locally with **Claude Code**, **Codex**, **Google Antigravity** or **Cursor**.",
    watchWithSound: "▶ Preview vn-sarcastic-roast Live ↗",
    nav: ["Preview Style Live ↗", "Quick Start", "Style", "FAQ", "Roadmap", "Community"],
    guideNav: "X Guide",
    whyHeading: "## Why Explainer Video?",
    whyTable: `| Approach | Text & Data Accuracy | Cost per Video | Effort & Style Consistency |
| :--- | :--- | :--- | :--- |
| **AI Video Models** (Sora / Runway / Kling) | Garbled Vietnamese diacritics, hallucinated numbers & charts | $5 – $30 / video (gacha retries) | Unpredictable look; changing 1 word means re-rolling |
| **Coding from Scratch** (Remotion / Manim) | Crisp programmatic text | $0 | Hours of manual scene & camera scaffolding |
| **Explainer Video (This Skill)** | **Crisp 1080p Vietnamese Unicode Canvas + auto overlap QA** | **$0 API bills** | **1 prompt directs a full 6-act Vietnamese satire film with vi-VN voiceover** |`,
    featuredHeading: "## Featured Style — Vietnamese Biting Satire & Roast",
    featuredQuote: "Editorial caricature cast, aggressive red felt-marker slashes, upsell funnel expose, and spring-slammed crimson rubber stamps — rendered 100% in deterministic Canvas code with crisp Vietnamese typography:",
    expandDrawerHint: "Click to expand animated preview",
    quickHeading: "## Quick Start",
    quickIntro: "Works locally with **Claude Code**, **OpenAI Codex**, **Google Antigravity**, and **Cursor** — no paid image or video API keys needed.",
    step1Title: "### 1. Install via your coding agent",
    step1Desc: "Send this single prompt to your agent:",
    installPrompt: `Help me install https://github.com/doorlessai/explainer-video — clone it, run npm install, connect skills/explainer-video, and read SKILL.md.`,
    skillsShDesc: "Or install in one command via [skills.sh](https://skills.sh):",
    step2Title: "### 2. Describe the Vietnamese satire video you want",
    promptYoutubeLabel: "Vietnamese Biting Satire (16:9 YouTube):",
    createPrompt: `Using explainer-video in the vn-sarcastic-roast style, create a 24-second 16:9 Vietnamese satire video roasting get-rich-quick courses, with Vietnamese narration (--lang vi), captions, Foley SFX, and -14 LUFS 1080p MP4 output.`,
    promptLaunchLabel: "Vietnamese Satire Short (9:16 TikTok / Reels / Shorts):",
    launchCreatePrompt: `Using explainer-video in the vn-sarcastic-roast style, create a 24-second 9:16 vertical Vietnamese satire Short mocking corporate hustle promises, with vi-VN voiceover, synced captions, and 1080p MP4 export.`,
    manualDetailsSummary: "Manual CLI setup (Antigravity / Claude Code / Codex / Cursor)",
    catalogHeading: "## Style Catalog — Vietnamese Biting Satire (`vn-sarcastic-roast`)",
    catalogIntro: "Natively reframes for **`16:9`** and **`9:16`** with Vietnamese neural TTS (`vi` / `vi-female`) — click below to expand the animated preview:",
    faqHeading: "## FAQ",
    faqs: [
      [
        "Is this really 100% free with $0 image/video API cost?",
        "Yes — MIT open-source with zero subscriptions. Every frame renders deterministically in local headless Chromium (`Canvas`, `CSS3`) and mixes locally via FFmpeg + procedural Foley + free Vietnamese neural `edge-tts` (`vi-VN-NamMinhNeural` / `vi-VN-HoaiMyNeural`), so **rendering 1080p videos costs $0 in third-party image or video API bills**."
      ],
      [
        "How does it compare to AI video models (Sora/Runway) or Remotion/Manim?",
        "**AI video models** mangle Vietnamese diacritics, hallucinate numbers, and charge per retry. **Remotion & Manim** require building scenes from scratch. **`explainer-video`** equips your coding agent with a battle-tested Vietnamese satire stage (`vn-sarcastic-roast`) plus automated `readcheck` overlap QA — crisp Vietnamese typography and instant re-renders."
      ],
      [
        "Which voiceover languages are included?",
        "The built-in `core/audio/tts_align.py` voiceover pipeline is configured exclusively for Vietnamese neural voices: `vi` (`vi-VN-NamMinhNeural`, sharp male) and `vi-female` (`vi-VN-HoaiMyNeural`, deadpan female), outputting 48kHz stereo WAV and aligned `.srt` captions."
      ],
      [
        "Do I need a dedicated GPU?",
        "No. You describe the satire topic; your agent writes the scene parameters, runs `readcheck` QA, and exports the 1080p MP4 on any modern laptop."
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
