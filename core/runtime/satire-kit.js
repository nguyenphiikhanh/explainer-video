/**
 * explainer-video · core/runtime/satire-kit.js
 * Editorial-Cartoon & Satirical Caricature Storytelling Engine for `vn-cakhia-shorts`.
 * Pure deterministic Canvas 2D:
 * - Signature Trademark Brand Host (`CAKHIA_MASCOT` / `createBrandHost`): unmistakable
 *   recurring channel face (angular jawline, signature rebellious cowlick tuft, low-perched
 *   acid-yellow half-rim shades showing cocked eyebrow & side-eye over the top, crooked smirk
 *   dimple, faint stubble, charcoal jacket + yellow collar + red `!` lapel badge).
 * - Kinetic 2-bone locomotion & IK interaction rig: walking/strutting/running/lunging/recoiling/
 *   hopping articulated legs, world-space `reachTo` hand targeting (poking, shoulder-tapping,
 *   snatching props, desk-slamming, pushing away, slow-clapping), dust puffs, speed lines,
 *   flying prop physics, red rubber stamps, comic bubbles, and elevated karaoke captions.
 */

import { clamp, lerp, spring, Easing, withAlpha } from "./motion.js";
import { STORY_FONTS, splitWordsIntoShortPages } from "./story-kit.js";

export const SATIRE_FONTS = STORY_FONTS;

export const SATIRE_COLORS = {
  paper: "#F4ECD8",
  paperDeep: "#E8DCC0",
  ink: "#111827",
  inkSoft: "#272E3F",
  darkBg: "#11131D",
  darkPanel: "#1B1F30",
  yellow: "#FACC15",
  yellowSoft: "#FEF3C7",
  red: "#EF4444",
  redSoft: "#FEE2E2",
  teal: "#0D9488",
  tealSoft: "#CCFBF1",
  orange: "#F97316",
  slate: "#475569",
  ivory: "#FFFDF7",
};

/**
 * Signature Trademark Brand Host for `vn-cakhia-shorts` ("Anh Tư Cà Khịa").
 * Preserve this face across every `vn-cakhia-shorts` video for instant channel recognition!
 * Use `createBrandHost({ shirt, accent })` if you only want to swap outfit color per topic
 * while keeping the exact trademark face, yellow shades, cowlick tuft, and smirk intact.
 */
export const CAKHIA_MASCOT = Object.freeze({
  brandFace: "cakhia_host",
  shirt: "#182032",
  collar: SATIRE_COLORS.yellow,
  tie: null,
  suit: false,
  brandPin: "!",
  skin: "#F4CFAF",
  hair: "#111827",
  hairStyle: "brand_tuft",
  nose: "sharp",
  glasses: "brand_shades",
  stubble: true,
  eyeBags: false,
  accent: SATIRE_COLORS.yellow,
});

export function createBrandHost(outfitOverrides = {}) {
  return {
    ...CAKHIA_MASCOT,
    ...outfitOverrides,
    // Lock trademark facial identity so brand recognition never drifts
    brandFace: "cakhia_host",
    hairStyle: "brand_tuft",
    glasses: "brand_shades",
    nose: "sharp",
    stubble: true,
  };
}

// ---------------------------------------------------------------------------
// 1. Halftone Newsprint & Dramatic Hazard-Stage Backdrops
// ---------------------------------------------------------------------------

export function drawSatireBackdrop(st, t, opts = {}) {
  const { dark = false, halftone = true, hazardBars = false } = opts;
  const { ctx, W, H } = st;
  ctx.save();

  ctx.fillStyle = dark ? SATIRE_COLORS.darkBg : SATIRE_COLORS.paper;
  ctx.fillRect(0, 0, W, H);

  const rg = ctx.createRadialGradient(
    W * 0.5,
    H * 0.38,
    Math.min(W, H) * 0.1,
    W * 0.5,
    H * 0.48,
    Math.max(W, H) * 0.78
  );
  if (dark) {
    rg.addColorStop(0, "rgba(250, 204, 21, 0.12)");
    rg.addColorStop(0.55, "rgba(27, 31, 48, 0.45)");
    rg.addColorStop(1, "rgba(7, 9, 15, 0.96)");
  } else {
    rg.addColorStop(0, "rgba(255, 253, 245, 0.74)");
    rg.addColorStop(0.65, "rgba(244, 236, 216, 0.25)");
    rg.addColorStop(1, "rgba(196, 178, 142, 0.44)");
  }
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  if (halftone) {
    const dotCol = dark ? "rgba(250, 204, 21, 0.085)" : "rgba(17, 24, 39, 0.065)";
    ctx.fillStyle = dotCol;
    const step = 28;
    for (let gy = 40; gy < 460; gy += step) {
      for (let gx = 28; gx < W - 20; gx += step) {
        const edgeDist = Math.min(gx, W - gx) + gy * 0.55;
        if (edgeDist > 420) continue;
        const r = clamp((420 - edgeDist) / 95, 0.8, 3.8);
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (hazardBars) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = SATIRE_COLORS.yellow;
    const stripeW = 28;
    const shift = (t * 28) % (stripeW * 2);
    for (let sx = -H; sx < W + H; sx += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(sx + shift, 0);
      ctx.lineTo(sx + shift + stripeW, 0);
      ctx.lineTo(sx + shift + stripeW - 44, 36);
      ctx.lineTo(sx + shift - 44, 36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function drawSatireEnvironment(st, opts = {}) {
  const {
    kind = "office", // office | stage_dark | couch_room | street
    groundY = st.isPortrait ? 1175 : 725,
    t = 0,
  } = opts;
  const { ctx, W, safe, isPortrait } = st;
  ctx.save();

  if (kind === "office" || kind === "couch_room" || kind === "street") {
    ctx.fillStyle = kind === "street" ? "rgba(214, 206, 186, 0.36)" : "rgba(220, 206, 178, 0.42)";
    ctx.fillRect(0, groundY - 210, W, 210);
    ctx.fillStyle = kind === "street" ? "#D5C9AE" : "#DECFA9";
    ctx.fillRect(0, groundY, W, 115);

    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(W, groundY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(17, 24, 39, 0.16)";
    ctx.lineWidth = 2;
    for (let x = 60; x < W; x += 140) {
      ctx.beginPath();
      ctx.moveTo(x, groundY + 18);
      ctx.lineTo(x + 36, groundY + 18);
      ctx.moveTo(x + 64, groundY + 42);
      ctx.lineTo(x + 92, groundY + 42);
      ctx.stroke();
    }

    if (kind === "couch_room") {
      drawSatireProp(ctx, "clock_midnight", isPortrait ? W * 0.82 : W * 0.85, isPortrait ? 385 : 225, {
        scale: isPortrait ? 0.92 : 0.78,
        t,
      });
    }
  } else if (kind === "stage_dark") {
    const pool = ctx.createRadialGradient(W * 0.5, groundY, 20, W * 0.5, groundY, isPortrait ? 470 : 680);
    pool.addColorStop(0, "rgba(250, 204, 21, 0.22)");
    pool.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, groundY + 6, isPortrait ? 460 : 680, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = SATIRE_COLORS.yellow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(safe.left, groundY);
    ctx.lineTo(safe.right, groundY);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawComicShadow(ctx, x, y, rx, ry, dark = false) {
  ctx.save();
  ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.58)" : "rgba(17, 24, 39, 0.2)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Kinetic Comic Action FX (Dust Puffs, Speed Bursts, Motion Trails, Flying Props)
// ---------------------------------------------------------------------------

export function drawDustPuff(ctx, x, y, progress, opts = {}) {
  const { scale = 1, dir = -1, color = SATIRE_COLORS.ivory } = opts;
  const p = clamp(progress, 0, 1);
  if (p <= 0.01 || p >= 0.99) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * dir, scale);
  ctx.globalAlpha = (1 - p) * 0.9;

  for (let i = 0; i < 3; i++) {
    const ox = (10 + i * 16) * p + i * 6;
    const oy = -8 * p - (i % 2) * 8;
    const r = (10 + i * 4) * (0.55 + p * 0.75);
    ctx.fillStyle = color;
    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawActionLines(ctx, x, y, opts = {}) {
  const { radius = 58, rays = 10, color = SATIRE_COLORS.red, progress = 0.5, scale = 1 } = opts;
  const p = clamp(progress, 0, 1);
  if (p <= 0.01 || p >= 0.99) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 1 - p * 0.85;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2 + 0.18;
    const r0 = radius * (0.45 + p * 0.45);
    const r1 = radius * (0.85 + p * 0.65) + (i % 2 === 0 ? 12 : 0);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMotionTrail(ctx, x1, y1, x2, y2, opts = {}) {
  const { color = SATIRE_COLORS.yellow, lines = 3, alpha = 0.85 } = opts;
  if (alpha <= 0.03) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < lines; i++) {
    const offset = (i - (lines - 1) * 0.5) * 16;
    const shrink = Math.abs(i - (lines - 1) * 0.5) * 0.16;
    ctx.lineWidth = i === Math.floor(lines / 2) ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(lerp(x1, x2, shrink) + nx * offset, lerp(y1, y2, shrink) + ny * offset);
    ctx.lineTo(x2 + nx * offset, y2 + ny * offset);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFlyingProp(ctx, kind, fromX, fromY, toX, toY, progress, opts = {}) {
  const p = clamp(progress, 0, 1);
  const { arcHeight = 140, spin = Math.PI * 2, scale = 1, t = 0, label = "", trail = true } = opts;
  const x = lerp(fromX, toX, p);
  const y = lerp(fromY, toY, p) - Math.sin(p * Math.PI) * arcHeight;

  if (trail && p > 0.04 && p < 0.96) {
    const pPrev = clamp(p - 0.12, 0, 1);
    const px = lerp(fromX, toX, pPrev);
    const py = lerp(fromY, toY, pPrev) - Math.sin(pPrev * Math.PI) * arcHeight;
    drawMotionTrail(ctx, px, py, x, y, { color: SATIRE_COLORS.red, lines: 3, alpha: 0.72 });
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p * spin);
  drawSatireProp(ctx, kind, 0, 0, { scale, t, label });
  ctx.restore();
  return { x, y };
}

// ---------------------------------------------------------------------------
// 3. Exaggerated Kinetic Satirical Caricature Rig (Brand Face + Locomotion + IK!)
// ---------------------------------------------------------------------------

function solveSatireElbow(sx, sy, hx, hy, bendDir = 1) {
  const mx = (sx + hx) * 0.5;
  const my = (sy + hy) * 0.5;
  const dx = hx - sx;
  const dy = hy - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const bend = clamp((98 - dist) * 0.38, 6, 28);
  return { x: mx + (-dy / dist) * bend * bendDir, y: my + (dx / dist) * bend * bendDir };
}

function solveKnee(hx, hy, fx, fy, bendForward = 1) {
  const mx = (hx + fx) * 0.5;
  const my = (hy + fy) * 0.5;
  const dx = fx - hx;
  const dy = fy - hy;
  const dist = Math.hypot(dx, dy) || 1;
  const bend = clamp((76 - dist) * 0.45, 5, 22);
  return { x: mx + bend * bendForward, y: my - Math.abs(dx) * 0.08 };
}

/**
 * Draws a bold black-inked editorial caricature character (including the signature
 * `CAKHIA_MASCOT` trademark host face!) with animated locomotion legs, world-space
 * `reachTo` IK hand targeting, and returns world anchors:
 * `{ frontHand, backHand, headTop, eyeCenter, chest, shoulder }`.
 *
 * opts:
 *   mood: "smug" | "deadpan" | "side_eye" | "fake_smile" | "rage" | "nervous"
 *       | "jaw_drop" | "eyeroll" | "happy" | "wink"
 *   pose: "idle" | "smug_point" | "facepalm" | "double_facepalm" | "shrug" | "mic_drop"
 *       | "flex" | "side_lean" | "offer" | "receive" | "hold" | "phone" | "slump"
 *       | "celebrate" | "walk_talk" | "poke" | "snatch" | "table_slam" | "push_away"
 *       | "whisper_roast" | "shoulder_tap" | "arms_crossed" | "clap_slow" | "wave_bye"
 *   locomotion: "stand" | "walk" | "strut" | "run" | "lunge" | "recoil" | "hop" | "slump"
 *   reachTo: optional world `{ x, y }` — front hand reaches directly toward this world target!
 *   actionPhase: optional 0..1 progress for poses like `table_slam`, `snatch`, `poke`
 *   reaction: "vein" | "dots" | "sweat_flood" | "question_rain" | "spark_fake" | "shock_bolts"
 */
export function drawSatireCharacter(ctx, charCfg, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1,
    mood = "smug",
    pose = "idle",
    locomotion = pose === "slump" ? "slump" : "stand",
    speaking = false,
    lookAt = null,
    reachTo = null,
    actionPhase = 0.5,
    lean = null,
    jumpY = 0,
    squash = 0,
    reaction = null,
    t = 0,
  } = opts;

  const INK = SATIRE_COLORS.ink;
  const isBrand = charCfg && charCfg.brandFace === "cakhia_host";

  // Dynamic body bounce & stride phase from locomotion mode
  let walkPhase = 0;
  let bob = Math.sin(t * 3.4 + x * 0.01) * 3.2;
  let autoTilt = Math.sin(t * 1.8) * 0.022;

  if (locomotion === "walk") {
    walkPhase = t * 8.5;
    bob = -Math.abs(Math.sin(walkPhase)) * 9;
    autoTilt = 0.07 + Math.sin(walkPhase) * 0.03;
  } else if (locomotion === "strut") {
    walkPhase = t * 7.2;
    bob = -Math.abs(Math.sin(walkPhase)) * 11;
    autoTilt = -0.1 + Math.sin(walkPhase) * 0.05; // cocky chest-out swagger!
  } else if (locomotion === "run") {
    walkPhase = t * 14.5;
    bob = -Math.abs(Math.sin(walkPhase)) * 14;
    autoTilt = 0.2 + Math.sin(walkPhase) * 0.04;
  } else if (locomotion === "lunge") {
    bob = 8;
    autoTilt = 0.24;
  } else if (locomotion === "recoil") {
    bob = -6 + Math.sin(t * 22) * 2.5;
    autoTilt = -0.22;
  } else if (locomotion === "hop") {
    bob = -Math.abs(Math.sin(t * 7.5)) * 22;
    autoTilt = Math.sin(t * 7.5) * 0.06;
  } else if (locomotion === "slump" || pose === "slump") {
    bob = Math.sin(t * 1.8) * 2 + 20;
    autoTilt = -0.18;
  }

  if (mood === "rage") {
    bob += Math.sin(t * 28) * 2.6;
  }

  // Pose-driven lean overrides (unless caller explicitly sets lean)
  let tilt = autoTilt;
  if (pose === "smug_point" || pose === "flex") tilt = -0.1;
  else if (pose === "side_lean" || pose === "offer" || pose === "poke" || pose === "shoulder_tap") tilt = 0.16;
  else if (pose === "snatch") tilt = 0.22;
  else if (pose === "whisper_roast") tilt = 0.19;
  else if (pose === "push_away") tilt = -0.06;
  else if (pose === "table_slam") tilt = lerp(-0.18, 0.26, Easing.easeInCubic(clamp(actionPhase, 0, 1)));
  else if (pose === "facepalm" || pose === "double_facepalm") tilt = 0.09;
  else if (pose === "celebrate") tilt = Math.sin(t * 7) * 0.06;
  if (lean !== null) tilt = lean;

  // Expressive head bob/nod while talking!
  const talkNod = speaking ? Math.sin(t * 11) * 0.065 : 0;

  let gazeX = 0;
  let gazeY = 0;
  if (mood === "side_eye") {
    gazeX = 4.6;
    gazeY = -0.5;
  } else if (mood === "eyeroll") {
    gazeX = 1.5;
    gazeY = -4.2;
  } else if (lookAt) {
    const ldx = (lookAt.x - x) * facing;
    const ldy = lookAt.y - (y - 62 * scale);
    const d = Math.hypot(ldx, ldy) || 1;
    gazeX = clamp((ldx / d) * 4.4, -4.2, 4.6);
    gazeY = clamp((ldy / d) * 3.5, -3.5, 3.5);
  }

  // ---- Dynamic Hand Choreography ----
  let backHand = [-40, 38 + Math.sin(t * 3.2) * 4];
  let frontHand = [44, 36 + Math.cos(t * 3.2) * 4];

  if (pose === "walk_talk" || locomotion === "walk" || locomotion === "strut" || locomotion === "run") {
    const swing = Math.sin(walkPhase || t * 8.5);
    backHand = [-32 - swing * 26, 36 - Math.abs(swing) * 10];
    frontHand = [36 + swing * 28, speaking ? -6 + Math.sin(t * 12) * 10 : 32 - Math.abs(swing) * 10];
  }
  if (pose === "smug_point") {
    backHand = [-46, 42]; // cocky hand on hip
    frontHand = [92, -38 + Math.sin(t * 7) * 8];
  } else if (pose === "facepalm") {
    backHand = [-34, 48];
    frontHand = [12, -58];
  } else if (pose === "double_facepalm") {
    backHand = [-14, -56];
    frontHand = [18, -56];
  } else if (pose === "shrug") {
    const lift = Math.sin(t * 6) * 6;
    backHand = [-74, -2 + lift];
    frontHand = [76, -2 + lift];
  } else if (pose === "mic_drop") {
    backHand = [-44, 42];
    frontHand = [88, -16 + Math.sin(t * 4) * 4];
  } else if (pose === "flex") {
    backHand = [-62, -22 + Math.sin(t * 8) * 5];
    frontHand = [68, -24 + Math.cos(t * 8) * 5];
  } else if (pose === "side_lean") {
    backHand = [-36, 46];
    frontHand = [82, 12 + Math.sin(t * 6) * 6];
  } else if (pose === "offer") {
    backHand = [-30, 44];
    frontHand = [92, 2 + Math.sin(t * 5.5) * 5];
  } else if (pose === "receive" || pose === "hold") {
    backHand = [50, 26];
    frontHand = [74, 16];
  } else if (pose === "phone") {
    backHand = [-34, 48];
    frontHand = [48, -42];
  } else if (pose === "slump") {
    backHand = [-38, 56];
    frontHand = [56, 42 + Math.sin(t * 5) * 3];
  } else if (pose === "celebrate") {
    backHand = [-66, -64 + Math.sin(t * 9) * 10];
    frontHand = [68, -64 + Math.cos(t * 9) * 10];
  } else if (pose === "poke" || pose === "shoulder_tap") {
    const jab = Math.sin(t * 11) * 9;
    backHand = [-44, 40];
    frontHand = [102 + jab, -12];
  } else if (pose === "snatch") {
    const reach = lerp(52, 112, Easing.easeOutCubic(clamp(actionPhase, 0, 1)));
    backHand = [-46, 32];
    frontHand = [reach, -18];
  } else if (pose === "table_slam") {
    const p = clamp(actionPhase, 0, 1);
    const slamY = p < 0.45 ? lerp(18, -76, Easing.easeOutCubic(p / 0.45)) : lerp(-76, 42, Easing.easeInCubic((p - 0.45) / 0.55));
    const slamX = p < 0.45 ? 42 : 76;
    backHand = [slamX - 24, slamY + 6];
    frontHand = [slamX + 12, slamY];
  } else if (pose === "push_away") {
    const shove = Math.sin(t * 9) * 7;
    backHand = [64 + shove, -8];
    frontHand = [88 + shove, -16];
  } else if (pose === "whisper_roast") {
    backHand = [-40, 44];
    frontHand = [30, -34 + Math.sin(t * 8) * 3]; // cupped beside mouth!
  } else if (pose === "arms_crossed") {
    backHand = [26, 26];
    frontHand = [-22, 30];
  } else if (pose === "clap_slow") {
    const clap = Math.abs(Math.sin(t * 4.5));
    backHand = [40 - clap * 18, 8];
    frontHand = [46 + clap * 20, 6];
  } else if (pose === "wave_bye") {
    backHand = [-38, 46];
    frontHand = [68 + Math.sin(t * 14) * 18, -48];
  }

  const totalYOffset = bob + jumpY;

  // World-space -> local upper-body coordinate conversion for true `reachTo` IK!
  const worldToBodyLocal = (wx, wy) => {
    const dx = (wx - x) / (scale * facing);
    const dy = (wy - y) / scale - totalYOffset;
    const cos = Math.cos(-tilt);
    const sin = Math.sin(-tilt);
    return [dx * cos - dy * sin, dx * sin + dy * cos];
  };

  if (reachTo) {
    const [tx, ty] = worldToBodyLocal(reachTo.x, reachTo.y);
    const shX = 26;
    const shY = 16;
    const rdx = tx - shX;
    const rdy = ty - shY;
    const dist = Math.hypot(rdx, rdy) || 1;
    const maxArm = 104;
    const clampedDist = Math.min(dist, maxArm);
    frontHand = [shX + (rdx / dist) * clampedDist, shY + (rdy / dist) * clampedDist];
  }

  const toWorld = (lx, ly) => {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos + totalYOffset;
    return { x: x + rx * scale * facing, y: y + ry * scale };
  };

  const sx = 1 + squash * 0.14;
  const sy = 1 - squash * 0.12;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing * sx, scale * sy);

  // ---- Articulated 2-Bone Kinetic Legs! ----
  const drawArticulatedLeg = (hx, hy, fx, fy, shoeColor) => {
    const knee = solveKnee(hx, hy, fx, fy, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 17;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(knee.x, knee.y);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    ctx.fillStyle = shoeColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(fx + 6, fy + 3, 18, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  const shoeColor = charCfg.accent || SATIRE_COLORS.yellow;
  const hipY = 74 + totalYOffset * 0.48;

  if (locomotion === "slump" || pose === "slump") {
    const kick = Math.sin(t * 4.5) * 8;
    drawArticulatedLeg(-14, hipY, 36, 134, shoeColor);
    drawArticulatedLeg(14, hipY, 64 + kick * 0.4, 132 - Math.abs(kick) * 0.5, shoeColor);
  } else if (locomotion === "walk" || locomotion === "strut" || locomotion === "run") {
    const ampX = locomotion === "run" ? 42 : locomotion === "strut" ? 34 : 28;
    const liftY = locomotion === "run" ? 26 : 16;
    const s1 = Math.sin(walkPhase);
    const s2 = Math.sin(walkPhase + Math.PI);
    drawArticulatedLeg(-12, hipY, -10 + s2 * ampX, 134 - Math.max(0, Math.cos(walkPhase + Math.PI)) * liftY, shoeColor);
    drawArticulatedLeg(12, hipY, 10 + s1 * ampX, 134 - Math.max(0, Math.cos(walkPhase)) * liftY, shoeColor);
  } else if (locomotion === "lunge") {
    drawArticulatedLeg(-16, hipY, -44, 134, shoeColor);
    drawArticulatedLeg(16, hipY, 50, 134, shoeColor);
  } else if (locomotion === "recoil") {
    drawArticulatedLeg(-16, hipY, -38, 134, shoeColor);
    drawArticulatedLeg(16, hipY, 34, 122, shoeColor); // front foot lifted in shock!
  } else if (locomotion === "hop") {
    const lift = Math.abs(Math.sin(t * 7.5)) * 18;
    drawArticulatedLeg(-16, hipY, -24, 134 - lift, shoeColor);
    drawArticulatedLeg(16, hipY, 24, 134 - lift, shoeColor);
  } else {
    // Expressive idle stance (optional impatient foot-tap during arms_crossed!)
    const tap = pose === "arms_crossed" ? Math.max(0, Math.sin(t * 10)) * 7 : 0;
    drawArticulatedLeg(-17, hipY, -22, 134, shoeColor);
    drawArticulatedLeg(17, hipY, 22, 134 - tap, shoeColor);
  }

  // ---- Upper Body ----
  ctx.save();
  ctx.translate(0, totalYOffset);
  ctx.rotate(tilt);

  // Back arm
  const bElb = solveSatireElbow(-26, 14, backHand[0], backHand[1], -1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 21;
  ctx.beginPath();
  ctx.moveTo(-26, 14);
  ctx.lineTo(bElb.x, bElb.y);
  ctx.lineTo(backHand[0], backHand[1]);
  ctx.stroke();
  ctx.strokeStyle = charCfg.shirt;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(backHand[0], backHand[1], 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso
  ctx.fillStyle = charCfg.shirt;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.roundRect(-43, -6, 86, 88, [22, 22, 14, 14]);
  ctx.fill();
  ctx.stroke();

  if (charCfg.suit) {
    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(0, 40);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = charCfg.tie || SATIRE_COLORS.red;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(6, -2);
    ctx.lineTo(11, 56);
    ctx.lineTo(0, 70);
    ctx.lineTo(-11, 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Collar (signature bright yellow high-contrast V-collar on Brand Host!)
    ctx.fillStyle = charCfg.collar || SATIRE_COLORS.ivory;
    ctx.beginPath();
    ctx.moveTo(-19, -6);
    ctx.lineTo(0, isBrand ? 26 : 18);
    ctx.lineTo(19, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (charCfg.brandPin) {
      // Trademark red comic `!` lapel pin on back-side chest (never occluded by front arm gestures!)
      ctx.fillStyle = SATIRE_COLORS.red;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-21, 20, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(-21, 20.5);
      ctx.scale(facing < 0 ? -1 : 1, 1);
      ctx.fillStyle = SATIRE_COLORS.yellow;
      ctx.font = `900 15px ${SATIRE_FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(charCfg.brandPin, 0, 0);
      ctx.restore();
    }

    if (charCfg.tie) {
      ctx.fillStyle = charCfg.tie;
      ctx.beginPath();
      ctx.moveTo(-4, 14);
      ctx.lineTo(5, 14);
      ctx.lineTo(13, 52);
      ctx.lineTo(5, 62);
      ctx.lineTo(-2, 50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Neck
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.fillRect(-11, -24, 22, 20);
  ctx.strokeRect(-11, -24, 22, 20);

  // ---- Caricature Head (with Signature Trademark Face for `CAKHIA_MASCOT`!) ----
  ctx.save();
  ctx.translate(gazeX * 0.35, gazeY * 0.25);
  ctx.rotate(talkNod);

  if (charCfg.hairStyle === "bob") {
    ctx.fillStyle = charCfg.hair;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.roundRect(-52, -100, 104, 92, [44, 44, 20, 20]);
    ctx.fill();
    ctx.stroke();
  }

  // Expressive caricature ears
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(-44, -58, 10, 14, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(44, -58, 10, 14, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head Silhouette: Brand Host gets sculpted comic jaw + cheekbone; guests get expressive oval
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  if (isBrand) {
    ctx.beginPath();
    ctx.moveTo(-42, -74);
    ctx.quadraticCurveTo(-44, -114, 0, -113);
    ctx.quadraticCurveTo(44, -114, 43, -74);
    ctx.quadraticCurveTo(45, -42, 30, -24);
    ctx.quadraticCurveTo(10, -11, -4, -13);
    ctx.quadraticCurveTo(-30, -16, -40, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle trademark 5-o'clock jaw stubble shadow for instantly recognizable personality
    if (charCfg.stubble) {
      ctx.save();
      ctx.fillStyle = "rgba(17, 24, 39, 0.11)";
      ctx.beginPath();
      ctx.moveTo(-34, -36);
      ctx.quadraticCurveTo(-24, -17, -3, -15);
      ctx.quadraticCurveTo(22, -14, 33, -34);
      ctx.quadraticCurveTo(16, -24, -2, -25);
      ctx.quadraticCurveTo(-20, -26, -34, -36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -62, 43, 49, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // ---- Hairstyles (including Trademark `brand_tuft`!) ----
  ctx.fillStyle = charCfg.hair;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  if (charCfg.hairStyle === "brand_tuft") {
    // Signature swept ink cap + iconic rebellious front lightning/cowlick curl!
    ctx.beginPath();
    ctx.moveTo(-44, -72);
    ctx.quadraticCurveTo(-48, -116, -8, -118);
    // Iconic signature curled front tuft sticking boldly upward!
    ctx.quadraticCurveTo(2, -140, 26, -132);
    ctx.quadraticCurveTo(16, -118, 32, -116);
    ctx.quadraticCurveTo(52, -108, 45, -76);
    ctx.quadraticCurveTo(28, -94, 4, -90);
    ctx.quadraticCurveTo(-24, -86, -44, -72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signature yellow highlight streak inside the trademark tuft!
    ctx.strokeStyle = SATIRE_COLORS.yellow;
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, -110);
    ctx.quadraticCurveTo(6, -124, 18, -124);
    ctx.stroke();
  } else if (charCfg.hairStyle === "pompadour") {
    ctx.beginPath();
    ctx.moveTo(-42, -74);
    ctx.quadraticCurveTo(-48, -124, 6, -120);
    ctx.quadraticCurveTo(54, -118, 48, -86);
    ctx.quadraticCurveTo(22, -78, -4, -84);
    ctx.quadraticCurveTo(-28, -88, -42, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -108);
    ctx.quadraticCurveTo(8, -112, 26, -100);
    ctx.stroke();
  } else if (charCfg.hairStyle === "messy") {
    ctx.beginPath();
    ctx.moveTo(-42, -70);
    ctx.lineTo(-50, -96);
    ctx.lineTo(-26, -102);
    ctx.lineTo(-14, -124);
    ctx.lineTo(4, -106);
    ctx.lineTo(24, -122);
    ctx.lineTo(32, -100);
    ctx.lineTo(48, -94);
    ctx.lineTo(40, -70);
    ctx.quadraticCurveTo(0, -84, -42, -70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (charCfg.hairStyle === "bald_shine") {
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.ellipse(-14, -92, 13, 6, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -70, 44, Math.PI * 0.96, Math.PI * 2.04);
    ctx.quadraticCurveTo(28, -84, -40, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ---- Exaggerated Caricature Eyes ----
  const eyeY = -63;
  const lx = -13;
  const rx = 19;
  const blink = ((t + (isBrand ? 1.1 : charCfg.glasses ? 0.5 : 1.9)) % 3.8) > 3.68;

  if (charCfg.eyeBags) {
    ctx.strokeStyle = "rgba(71, 85, 105, 0.55)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(lx, eyeY + 5, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeY + 5, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const drawComicEye = (ex, ey, r, isWinkClosed = false) => {
    if (isWinkClosed) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(ex - 9, ey + 2);
      ctx.quadraticCurveTo(ex, ey - 6, ex + 9, ey + 2);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + gazeX, ey + gazeY, mood === "jaw_drop" ? 2.8 : 4.3, 0, Math.PI * 2);
    ctx.fill();

    if (mood === "deadpan" || mood === "side_eye" || mood === "smug") {
      ctx.fillStyle = charCfg.skin;
      ctx.beginPath();
      ctx.arc(ex, ey, r + 1, Math.PI, Math.PI * 2);
      ctx.lineTo(ex + r + 1, ey - (mood === "smug" ? 2.5 : -0.8));
      ctx.lineTo(ex - r - 1, ey - (mood === "smug" ? 2.5 : -0.8));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - r - 1, ey - (mood === "smug" ? 2.5 : -0.8));
      ctx.lineTo(ex + r + 1, ey - (mood === "smug" ? 2.5 : -0.8));
      ctx.stroke();
    }
  };

  if (blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(lx - 9, eyeY);
    ctx.lineTo(lx + 9, eyeY);
    ctx.moveTo(rx - 9, eyeY);
    ctx.lineTo(rx + 9, eyeY);
    ctx.stroke();
  } else {
    const rE = mood === "jaw_drop" || mood === "rage" ? 11.5 : 9.6;
    drawComicEye(lx, eyeY, rE, false);
    drawComicEye(rx, eyeY, rE, mood === "wink");
  }

  // Asymmetric Satirical Eyebrows (Brand Host has extra-bold iconic cocked brow!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = isBrand ? 4.8 : 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (mood === "smug" || mood === "side_eye" || mood === "wink") {
    ctx.moveTo(lx - 11, eyeY - 12);
    ctx.lineTo(lx + 8, eyeY - 14);
    ctx.moveTo(rx - 8, eyeY - 20);
    ctx.quadraticCurveTo(rx + 2, eyeY - 27, rx + 12, eyeY - 16);
  } else if (mood === "rage") {
    ctx.moveTo(lx - 11, eyeY - 19);
    ctx.lineTo(lx + 9, eyeY - 10);
    ctx.moveTo(rx - 9, eyeY - 10);
    ctx.lineTo(rx + 11, eyeY - 19);
  } else if (mood === "nervous") {
    ctx.moveTo(lx - 11, eyeY - 11);
    ctx.lineTo(lx + 8, eyeY - 18);
    ctx.moveTo(rx - 8, eyeY - 18);
    ctx.lineTo(rx + 11, eyeY - 11);
  } else if (mood === "deadpan") {
    ctx.moveTo(lx - 11, eyeY - 12);
    ctx.lineTo(lx + 9, eyeY - 12);
    ctx.moveTo(rx - 9, eyeY - 12);
    ctx.lineTo(rx + 11, eyeY - 12);
  } else {
    ctx.moveTo(lx - 10, eyeY - 16);
    ctx.lineTo(lx + 8, eyeY - 17);
    ctx.moveTo(rx - 8, eyeY - 17);
    ctx.lineTo(rx + 10, eyeY - 16);
  }
  ctx.stroke();

  // Glasses: Trademark low-perched acid-yellow angular shades vs regular comic frames
  if (charCfg.glasses === "brand_shades") {
    // Perched slightly lower (+4px) so eyes & cocked eyebrow peer sharply OVER the yellow lenses!
    const gy = eyeY + 4;
    ctx.save();
    ctx.fillStyle = "rgba(250, 204, 21, 0.56)";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(lx - 15, gy - 7, 29, 17, [3, 3, 9, 9]);
    ctx.roundRect(rx - 14, gy - 7, 29, 17, [3, 3, 9, 9]);
    ctx.fill();
    ctx.stroke();

    // Bold black top brow bar & nose bridge
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(lx - 16, gy - 7);
    ctx.lineTo(lx + 14, gy - 7);
    ctx.moveTo(rx - 14, gy - 7);
    ctx.lineTo(rx + 16, gy - 7);
    ctx.moveTo(lx + 14, gy - 3);
    ctx.lineTo(rx - 14, gy - 3);
    ctx.stroke();

    // Diagonal comic lens glint!
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx - 9, gy + 5);
    ctx.lineTo(lx - 1, gy - 4);
    ctx.moveTo(rx - 8, gy + 5);
    ctx.lineTo(rx, gy - 4);
    ctx.stroke();
    ctx.restore();
  } else if (charCfg.glasses) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(lx - 14, eyeY - 12, 28, 22, 5);
    ctx.roundRect(rx - 14, eyeY - 12, 28, 22, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx + 14, eyeY - 2);
    ctx.lineTo(rx - 14, eyeY - 2);
    ctx.stroke();
  }

  // Distinctive Caricature Nose
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (charCfg.nose === "sharp") {
    ctx.moveTo(4, eyeY + 3);
    ctx.lineTo(14, eyeY + 15);
    ctx.lineTo(4, eyeY + 18);
  } else if (charCfg.nose === "long") {
    ctx.moveTo(4, eyeY + 2);
    ctx.lineTo(15, eyeY + 14);
    ctx.lineTo(4, eyeY + 18);
  } else if (charCfg.nose === "hooked") {
    ctx.moveTo(4, eyeY + 2);
    ctx.quadraticCurveTo(14, eyeY + 10, 6, eyeY + 18);
    ctx.lineTo(0, eyeY + 16);
  } else {
    ctx.arc(4, eyeY + 12, 5.5, -0.4, Math.PI * 0.95);
  }
  ctx.stroke();

  // Exaggerated Satirical Mouth
  const talkOpen = speaking ? Math.max(0, Math.sin(t * 18) * 0.5 + 0.5) * 8.5 : 0;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.3;
  if (mood === "smug" || mood === "wink") {
    ctx.beginPath();
    ctx.moveTo(-10, -31);
    ctx.quadraticCurveTo(6, -29, 20, -40);
    ctx.stroke();
    // Signature smug cheek dimple line for Brand Host!
    if (isBrand) {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(21, -40, 4, -0.9, 1.0);
      ctx.stroke();
    }
    if (speaking && talkOpen > 2.2) {
      ctx.fillStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(6, -32, 9.5, talkOpen * 0.65, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (mood === "fake_smile" || mood === "happy") {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(3, -36, 15, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -30);
    ctx.lineTo(16, -30);
    ctx.stroke();
  } else if (mood === "deadpan" || mood === "side_eye" || mood === "eyeroll") {
    ctx.beginPath();
    ctx.moveTo(-11, -31);
    ctx.lineTo(13, -32);
    ctx.stroke();
    if (speaking && talkOpen > 3) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(3, -31, 6, talkOpen * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mood === "nervous") {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-12, -37, 26, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, -37);
    ctx.lineTo(-4, -26);
    ctx.moveTo(4, -37);
    ctx.lineTo(4, -26);
    ctx.stroke();
  } else if (mood === "jaw_drop" || mood === "rage") {
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.beginPath();
    ctx.ellipse(3, -31, 11.5, 12.5 + talkOpen * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore(); // end head

  // Front arm (drawn OVER face for facepalm / whisper_roast / pointing!)
  const fElb = solveSatireElbow(26, 16, frontHand[0], frontHand[1], 1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 21;
  ctx.beginPath();
  ctx.moveTo(26, 16);
  ctx.lineTo(fElb.x, fElb.y);
  ctx.lineTo(frontHand[0], frontHand[1]);
  ctx.stroke();
  ctx.strokeStyle = charCfg.shirt;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(frontHand[0], frontHand[1], 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Extended pointing finger on `poke` / `smug_point` for sharper comic readability!
  if (pose === "poke" || pose === "smug_point") {
    ctx.fillStyle = charCfg.skin;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(frontHand[0] + 4, frontHand[1] - 5, 17, 7.5, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();

  const anchors = {
    frontHand: toWorld(frontHand[0], frontHand[1]),
    backHand: toWorld(backHand[0], backHand[1]),
    headTop: toWorld(0, -124),
    eyeCenter: toWorld(4, -63),
    chest: toWorld(0, 26),
    shoulder: toWorld(26, 12),
  };

  if (reaction) {
    drawSatireReaction(ctx, reaction, anchors.headTop.x + facing * 50 * scale, anchors.headTop.y + 14 * scale, {
      scale: scale * 0.95,
      t,
    });
  }

  return anchors;
}

export function drawSatireReaction(ctx, kind, x, y, opts = {}) {
  const { scale = 1, t = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (kind === "vein") {
    const p = 1 + Math.sin(t * 14) * 0.14;
    ctx.scale(p, p);
    ctx.strokeStyle = SATIRE_COLORS.red;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(4, -12);
      ctx.quadraticCurveTo(4, -4, 12, -4);
      ctx.stroke();
    }
  } else if (kind === "dots") {
    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -14, 48, 28, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SATIRE_COLORS.ink;
    [-10, 0, 10].forEach((dx, i) => {
      const bounce = Math.sin(t * 6 - i * 0.7) * 2;
      ctx.beginPath();
      ctx.arc(dx, bounce, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === "sweat_flood") {
    for (let i = 0; i < 3; i++) {
      const p = (t * 1.8 + i * 0.33) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = "#38BDF8";
      ctx.strokeStyle = SATIRE_COLORS.ink;
      ctx.lineWidth = 2;
      const dx = (i - 1) * 14;
      const dy = -12 + p * 36;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 10);
      ctx.quadraticCurveTo(dx + 7, dy + 2, dx, dy + 8);
      ctx.quadraticCurveTo(dx - 7, dy + 2, dx, dy - 10);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "question_rain") {
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 3;
    ctx.font = `900 28px ${SATIRE_FONTS.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [-16, 2, 18].forEach((dx, i) => {
      const bob = Math.sin(t * 7 + i) * 5;
      ctx.strokeText("?", dx, bob);
      ctx.fillText("?", dx, bob);
    });
  } else if (kind === "spark_fake") {
    const p = 0.7 + Math.sin(t * 8) * 0.3;
    ctx.scale(p, p);
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(4, -4, 18, 0);
    ctx.quadraticCurveTo(4, 4, 0, 18);
    ctx.quadraticCurveTo(-4, 4, -18, 0);
    ctx.quadraticCurveTo(-4, -4, 0, -18);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "shock_bolts") {
    const p = 0.85 + Math.sin(t * 16) * 0.18;
    ctx.scale(p, p);
    ctx.strokeStyle = SATIRE_COLORS.yellow;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.55);
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(-5, -16);
      ctx.lineTo(4, -22);
      ctx.lineTo(-2, -34);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. Satirical Props, Stamps & Jagged Comic Bubbles
// ---------------------------------------------------------------------------

export function drawSatireProp(ctx, kind, x, y, opts = {}) {
  const { scale = 1, t = 0, label = "", progress = 1, flip = 1 } = opts;
  const INK = SATIRE_COLORS.ink;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);

  if (kind === "fake_chart") {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-114 + 8, -82 + 8, 228, 164, 12);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-64, 80);
    ctx.lineTo(-82, 146);
    ctx.moveTo(64, 80);
    ctx.lineTo(82, 146);
    ctx.stroke();

    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-114, -82, 228, 164, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.fillRect(-112, -80, 224, 34);
    ctx.fillStyle = INK;
    ctx.font = `900 17px ${SATIRE_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "DOANH THU X100!", 0, -62);

    const p = Easing.easeOutCubic(clamp(progress, 0.1, 1));
    ctx.strokeStyle = SATIRE_COLORS.red;
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-88, 56);
    ctx.quadraticCurveTo(-10, 48, lerp(-88, 118, p), lerp(56, -104, p));
    ctx.stroke();
    if (p > 0.65) {
      const tx = lerp(-88, 118, p);
      const ty = lerp(56, -104, p);
      ctx.fillStyle = SATIRE_COLORS.red;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx + 12, ty - 14);
      ctx.lineTo(tx - 16, ty - 4);
      ctx.lineTo(tx + 2, ty + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (kind === "megaphone") {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.fillStyle = INK;
    ctx.fillRect(-14, 6, 10, 26);
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(28, -28);
    ctx.lineTo(28, 22);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = SATIRE_COLORS.red;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const r = 14 + ((t * 48 + i * 16) % 44);
      ctx.globalAlpha = 1 - r / 60;
      ctx.beginPath();
      ctx.arc(32, -3, r, -0.65, 0.65);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "empty_wallet") {
    ctx.fillStyle = "#7C4A26";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-38, -20, 76, 46, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2A180D";
    ctx.beginPath();
    ctx.moveTo(-34, -20);
    ctx.lineTo(0, -34);
    ctx.lineTo(34, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const fx = Math.sin(t * 5.2) * 32;
    const fy = -54 - Math.cos(t * 7.2) * 16;
    ctx.strokeStyle = "rgba(17,24,39,0.38)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(fx * 0.5, -44, fx, fy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(fx - 5, fy - 4, 5, 2.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(fx + 5, fy - 4, 5, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "laptop_fire") {
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-58, -48, 116, 72, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(-50, -40, 100, 56);
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.font = `900 15px ${SATIRE_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("OT 23:59", 0, -12);
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.roundRect(-70, 24, 140, 12, 5);
    ctx.fill();
    ctx.stroke();
    for (let f = -1; f <= 1; f++) {
      const fh = 34 + Math.sin(t * 15 + f * 1.8) * 12;
      ctx.fillStyle = SATIRE_COLORS.orange;
      ctx.beginPath();
      ctx.moveTo(f * 26 - 16, -46);
      ctx.quadraticCurveTo(f * 26 - 4, -46 - fh, f * 26, -46 - fh - 10);
      ctx.quadraticCurveTo(f * 26 + 10, -46 - fh * 0.7, f * 26 + 16, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = SATIRE_COLORS.yellow;
      ctx.beginPath();
      ctx.arc(f * 26, -54, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "deadline_bomb") {
    const pulse = 1 + Math.sin(t * 14) * 0.06;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = INK;
    ctx.strokeStyle = SATIRE_COLORS.ivory;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 6, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.font = `900 11px ${SATIRE_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "DEADLINE", 0, 8);
    ctx.strokeStyle = "#D4A373";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(14, -46, 28, -40);
    ctx.stroke();
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.beginPath();
    ctx.arc(28, -40, 8 + Math.sin(t * 24) * 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "golden_mic") {
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-6, -4, 12, 34, 4);
    ctx.fill();
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.beginPath();
    ctx.arc(0, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.lineTo(14, -14);
    ctx.stroke();
  } else if (kind === "clock_midnight") {
    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -28);
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -12);
    ctx.stroke();
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.font = `900 12px ${SATIRE_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.fillText("23:59", 0, 26);
  } else if (kind === "sofa") {
    ctx.fillStyle = "#475569";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-140, -56, 280, 90, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#64748B";
    ctx.beginPath();
    ctx.roundRect(-116, -6, 112, 46, 10);
    ctx.roundRect(4, -6, 112, 46, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(-154, -24, 34, 72, 12);
    ctx.roundRect(120, -24, 34, 72, 12);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "desk") {
    ctx.fillStyle = "#D4A373";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-146, -14, 292, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9C6639";
    ctx.fillRect(-124, 8, 16, 116);
    ctx.strokeRect(-124, 8, 16, 116);
    ctx.fillRect(108, 8, 16, 116);
    ctx.strokeRect(108, 8, 16, 116);
  } else if (kind === "phone_buzz") {
    ctx.rotate(Math.sin(t * 26) * 0.12);
    ctx.fillStyle = INK;
    ctx.strokeStyle = SATIRE_COLORS.yellow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-18, -32, 36, 64, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#38BDF8";
    ctx.fillRect(-13, -24, 26, 46);
  }

  ctx.restore();
}

export function drawSatireStamp(st, text, x, y, opts = {}) {
  const { progress = 1, angle = -0.14, color = SATIRE_COLORS.red, size = 38 } = opts;
  if (progress <= 0.02) return;
  const pop = spring(clamp(progress * 4.2, 0, 5), 22, 0.72);
  const sc = lerp(2.1, 1.0, clamp(pop, 0, 1.05));
  const a = clamp(progress * 3.5, 0, 1);

  const { ctx } = st;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(sc, sc);

  ctx.font = `900 ${size}px ${SATIRE_FONTS.mono}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + 44;
  const bh = size + 28;

  ctx.fillStyle = withAlpha(color, 0.14);
  ctx.strokeStyle = color;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 10);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5 + 6, -bh * 0.5 + 6, bw - 12, bh - 12, 6);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

export function drawComicBubble(st, text, x, y, opts = {}) {
  const {
    bg = SATIRE_COLORS.yellow,
    color = SATIRE_COLORS.ink,
    tailSide = "left",
    alpha = 1,
    size = 25,
    maxW = 470,
  } = opts;
  if (alpha <= 0.04) return;
  const { ctx } = st;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${size}px ${SATIRE_FONTS.sans}`;
  const tw = Math.min(maxW - 44, ctx.measureText(text).width);
  const w = tw + 44;
  const h = size + 30;
  const bx = x - w * 0.5;
  const by = y - h * 0.5;

  ctx.fillStyle = SATIRE_COLORS.ink;
  ctx.beginPath();
  ctx.roundRect(bx + 6, by + 6, w, h, 14);
  ctx.fill();

  ctx.fillStyle = bg;
  ctx.strokeStyle = SATIRE_COLORS.ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.beginPath();
  if (tailSide === "left") {
    ctx.moveTo(bx + 24, by + h - 2);
    ctx.lineTo(bx + 10, by + h + 18);
    ctx.lineTo(bx + 44, by + h - 2);
  } else {
    ctx.moveTo(bx + w - 44, by + h - 2);
    ctx.lineTo(bx + w - 10, by + h + 18);
    ctx.lineTo(bx + w - 24, by + h - 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  st.drawText(text, x, y + 1, {
    size,
    weight: 900,
    family: SATIRE_FONTS.sans,
    color,
    align: "center",
    baseline: "middle",
    maxWidth: w - 24,
    alpha,
    role: "bubble",
  });
}

// ---------------------------------------------------------------------------
// 5. Punchy Comic Header & Elevated Satirical Karaoke Captions
// ---------------------------------------------------------------------------

export function drawSatireHeader(st, lt, title, dark = false) {
  const { ctx, W, safe, isPortrait } = st;
  const p = Easing.easeOutCubic(clamp(lt / 0.3, 0, 1));
  const titleY = isPortrait ? 188 : 92;

  st.drawText(title, W * 0.5, titleY + lerp(12, 0, p), {
    size: isPortrait ? 54 : 46,
    weight: 900,
    family: SATIRE_FONTS.sans,
    color: dark ? SATIRE_COLORS.yellow : SATIRE_COLORS.ink,
    align: "center",
    baseline: "middle",
    maxWidth: safe.w - 20,
    alpha: p,
  });

  const barW = (isPortrait ? 132 : 114) * p;
  ctx.save();
  ctx.globalAlpha = p;
  ctx.fillStyle = SATIRE_COLORS.red;
  ctx.fillRect(W * 0.5 - barW * 0.5, titleY + (isPortrait ? 44 : 36), barW, 6);
  ctx.restore();
}

const isDashSep = (w) => /^[—–]+$/.test(w);
const isMathOp = (w) => /^[×=+\-÷/]$/.test(w);

function layoutBalancedLines(ctx, words, pageIndices, fontSpec, maxW, wordGap) {
  ctx.save();
  ctx.font = fontSpec;
  const widths = pageIndices.map((i) => ctx.measureText(words[i]).width);
  const fullW = widths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, pageIndices.length - 1);
  ctx.restore();

  if (fullW <= maxW || pageIndices.length <= 2) {
    return [{ indices: pageIndices, widths, lineW: fullW }];
  }

  let bestSplit = Math.ceil(pageIndices.length / 2);
  let bestScore = Infinity;
  for (let s = 1; s < pageIndices.length; s++) {
    const w1 = widths.slice(0, s).reduce((a, b) => a + b, 0) + wordGap * (s - 1);
    const w2 = widths.slice(s).reduce((a, b) => a + b, 0) + wordGap * (pageIndices.length - s - 1);
    const overflow = Math.max(0, w1 - maxW) * 4 + Math.max(0, w2 - maxW) * 4;
    const score = Math.abs(w1 - w2) + overflow;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = s;
    }
  }
  const l1Idx = pageIndices.slice(0, bestSplit);
  const l2Idx = pageIndices.slice(bestSplit);
  const l1W = widths.slice(0, bestSplit).reduce((a, b) => a + b, 0) + wordGap * Math.max(0, l1Idx.length - 1);
  const l2W = widths.slice(bestSplit).reduce((a, b) => a + b, 0) + wordGap * Math.max(0, l2Idx.length - 1);
  return [
    { indices: l1Idx, widths: widths.slice(0, bestSplit), lineW: l1W },
    { indices: l2Idx, widths: widths.slice(bestSplit), lineW: l2W },
  ];
}

const VIET_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const VIET_SINGLE_SYL_RE = /^(ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdfghklmnpqrstvwxz])?[aeiouy]{1,3}(ng|nh|ch|[cmnpt])?$/i;

function estimateViNumSyllables(tok) {
  const up = tok.toUpperCase();
  if (/^X\d+$/.test(up)) return 1.1 + estimateViNumSyllables(up.slice(1));
  if (/^\d{1,2}:\d{2}$/.test(up)) return 4.2;
  if (/^\d+[.,]\d{3}([.,]\d{3})+$/.test(up)) return 5.2;
  if (/^\d+[.,]\d{3}$/.test(up)) return 3.6;
  if (/^\d+[KMB]$/.test(up)) return estimateViNumSyllables(up.slice(0, -1)) + 1.05;
  if (/^\d+[.,]\d+$/.test(up)) {
    const parts = up.split(/[.,]/);
    return estimateViNumSyllables(parts[0]) + 0.9 + estimateViNumSyllables(parts[1]);
  }
  const digits = up.replace(/\D/g, "");
  if (!digits) return 1.2;
  if (digits.length === 1) return 1.05;
  if (digits.length === 2) return 1.95;
  if (digits.length === 3) return 2.95;
  return Math.min(6.0, 2.2 + digits.length * 0.55);
}

function estimateSatireWordUnits(w) {
  if (isDashSep(w)) return { speak: 0.0, pauseAfter: 0.85, isSep: true };
  if (isMathOp(w)) return { speak: 1.35, pauseAfter: 0.1, isSep: false };

  let pauseAfter = 0.0;
  if (/(\.{2,}|…)[”"')\]\s]*$/.test(w)) pauseAfter = 1.1;
  else if (/[!?][”"')\]\s]*$/.test(w)) pauseAfter = 1.05;
  else if (/\.[”"')\]\s]*$/.test(w)) pauseAfter = 0.95;
  else if (/[—–][”"')\]\s]*$/.test(w)) pauseAfter = 0.85;
  else if (/[;:][”"')\]\s]*$/.test(w)) pauseAfter = 0.72;
  else if (/,[”"')\]\s]*$/.test(w)) pauseAfter = 0.52;

  const clean = w.replace(/^[“”"'(\[\s]+|[.,!?;:…—–“”"')\]\s]+$/g, "");
  if (!clean) return { speak: 0.15, pauseAfter, isSep: false };

  let speak = 1.0;
  if (/\d/.test(clean)) {
    speak = estimateViNumSyllables(clean);
  } else if (!VIET_DIACRITIC_RE.test(clean) && clean.length >= 4 && !VIET_SINGLE_SYL_RE.test(clean)) {
    const stripped = clean.toLowerCase().replace(/e$/, "");
    const groups = (stripped.match(/[aeiouy]+/g) || []).length;
    speak = Math.max(1.55, Math.min(4.2, groups * 0.95 + (clean.length >= 7 ? 0.25 : 0)));
  } else {
    // Vietnamese monosyllabic speech rhythm (~1.0 syllable per word, gentle +/-10% phonetic variance)
    speak = 1.0 + clamp((clean.length - 3) * 0.04, -0.1, 0.16);
  }
  return { speak, pauseAfter, isSep: false };
}

function resolveSyncedCaptionCues(st, cues) {
  const synced =
    (st && Array.isArray(st.syncedCues) && st.syncedCues.length > 0 ? st.syncedCues : null) ||
    (typeof window !== "undefined" && Array.isArray(window.__EXPLAINER_SYNCED_CUES__) && window.__EXPLAINER_SYNCED_CUES__.length > 0
      ? window.__EXPLAINER_SYNCED_CUES__
      : null);
  if (!synced) return cues || [];
  if (!Array.isArray(cues) || cues.length !== synced.length) return synced;
  return synced.map((sc, i) => {
    const orig = cues[i] || {};
    const origWords = String(orig.text || "").trim().split(/\s+/).filter(Boolean);
    const hasMatchingWords = Array.isArray(sc.words) && sc.words.length === origWords.length;
    return {
      ...orig,
      ...sc,
      text: hasMatchingWords ? orig.text : (sc.text || orig.text),
    };
  });
}

function resolveSatireWord(t, cue, words) {
  // Priority 1: Use exact acoustic word timestamps generated from VieNeu-TTS waveform!
  if (Array.isArray(cue.words) && cue.words.length === words.length) {
    let idx = 0;
    for (let i = 0; i < cue.words.length; i++) {
      if (t >= cue.words[i].start) idx = i;
      else break;
    }
    if (isDashSep(words[idx])) {
      if (idx > 0 && idx + 1 < words.length && t < cue.words[idx + 1].start) idx = idx - 1;
      else if (idx + 1 < words.length && !isDashSep(words[idx + 1])) idx = idx + 1;
      else if (idx > 0) idx = idx - 1;
    }
    const wObj = cue.words[idx];
    const wDur = Math.max(0.06, wObj.end - wObj.start);
    return { activeIdx: idx, localP: clamp((t - wObj.start) / wDur, 0, 1) };
  }

  // Priority 2: Vietnamese monosyllabic + pause-aware timing fallback (for live preview without TTS)
  const units = words.map((w) => estimateSatireWordUnits(w));
  const spans = units.map((u, i) => {
    const pAfter = i < words.length - 1 ? u.pauseAfter : 0;
    return Math.max(0.06, u.speak + pAfter);
  });
  const totalW = spans.reduce((a, b) => a + b, 0) || 1;
  const cueDur = Math.max(0.2, cue.end - cue.start);
  const target = (clamp(t - cue.start, 0, cueDur) / cueDur) * totalW;
  let acc = 0;
  let chosen = 0;
  let localP = 0;
  for (let i = 0; i < words.length; i++) {
    const nextAcc = acc + spans[i];
    if (target <= nextAcc || i === words.length - 1) {
      chosen = i;
      localP = clamp((target - acc) / Math.max(0.05, units[i].speak || spans[i]), 0, 1);
      break;
    }
    acc = nextAcc;
  }
  if (isDashSep(words[chosen])) {
    if (chosen > 0 && target < acc + spans[chosen] * 0.85) chosen--;
    else if (chosen + 1 < words.length && !isDashSep(words[chosen + 1])) chosen++;
    else if (chosen > 0) chosen--;
  }
  return { activeIdx: chosen, localP };
}

export function drawSatireWordCaptions(st, t, cues) {
  if (typeof window !== "undefined" && window.location && window.location.search.includes("nocap=1")) return;
  const effectiveCues = resolveSyncedCaptionCues(st, cues);
  let activeIdxCue = -1;
  for (let i = 0; i < effectiveCues.length; i++) {
    const c = effectiveCues[i];
    const nextStart = i + 1 < effectiveCues.length ? effectiveCues[i + 1].start : Infinity;
    const holdEnd = Math.min(c.end + 0.08, nextStart - 0.02);
    if (t >= c.start && t < holdEnd) {
      activeIdxCue = i;
      break;
    }
  }
  if (activeIdxCue < 0) return;
  const active = effectiveCues[activeIdxCue];
  const nextStart = activeIdxCue + 1 < effectiveCues.length ? effectiveCues[activeIdxCue + 1].start : Infinity;
  const displayEnd = Math.min(active.end + 0.08, nextStart - 0.02);

  const words = String(active.text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const { ctx, W, H, safe, isPortrait } = st;
  const enter = Easing.easeOutCubic(clamp((t - active.start) / 0.09, 0, 1));
  const exit = Easing.easeOutCubic(clamp((displayEnd - t) / 0.09, 0, 1));
  const alpha = Math.min(enter, exit);
  const lift = lerp(10, 0, enter);

  const { activeIdx, localP } = resolveSatireWord(t, active, words);
  const pages = splitWordsIntoShortPages(words, isPortrait ? 7 : 8);
  const currentPage = pages.find((pg) => pg.includes(activeIdx)) || pages[0];

  const centerY = isPortrait ? H - 430 : H - 154;
  const baseSize = isPortrait ? 56 : 46;
  const maxBoxW = isPortrait ? safe.w - 14 : Math.min(1320, safe.w - 60);
  const innerWrapW = maxBoxW - 84;
  const baseGap = Math.round(baseSize * 0.42);

  let fontSize = baseSize;
  let wordGap = baseGap;
  let lines = layoutBalancedLines(ctx, words, currentPage, `900 ${fontSize}px ${SATIRE_FONTS.sans}`, innerWrapW, wordGap);
  let widest = Math.max(...lines.map((l) => l.lineW));
  if (widest > innerWrapW) {
    const ratio = innerWrapW / widest;
    fontSize = Math.max(32, Math.floor(fontSize * ratio));
    wordGap = Math.max(12, Math.floor(wordGap * ratio));
    lines = layoutBalancedLines(ctx, words, currentPage, `900 ${fontSize}px ${SATIRE_FONTS.sans}`, innerWrapW, wordGap);
    widest = Math.max(...lines.map((l) => l.lineW));
  }

  const lineGap = Math.round(fontSize * 0.44);
  const padX = 42;
  const padY = 28;
  const boxW = Math.min(maxBoxW, widest + padX * 2 + 24);
  const boxH = lines.length * fontSize + (lines.length - 1) * lineGap + padY * 2;
  const boxX = W * 0.5 - boxW * 0.5;
  const boxY = centerY - boxH * 0.5 + lift;

  const wordPop = spring(clamp(localP * 5.2, 0, 4), 20, 0.7);

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = SATIRE_COLORS.red;
  ctx.beginPath();
  ctx.roundRect(boxX + 8, boxY + 8, boxW, boxH, 18);
  ctx.fill();

  ctx.fillStyle = SATIRE_COLORS.ink;
  ctx.strokeStyle = SATIRE_COLORS.yellow;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 18);
  ctx.fill();
  ctx.stroke();

  ctx.font = `900 ${fontSize}px ${SATIRE_FONTS.sans}`;
  ctx.textBaseline = "middle";

  lines.forEach((line, lIdx) => {
    const lineY = boxY + padY + fontSize * 0.5 + lIdx * (fontSize + lineGap);
    let cursorX = W * 0.5 - line.lineW * 0.5;

    line.indices.forEach((wi, pos) => {
      const wText = words[wi];
      const ww = line.widths[pos];
      const wcx = cursorX + ww * 0.5;

      if (wi === activeIdx) {
        const sc = 1 + 0.08 * clamp(wordPop, 0, 1.12);
        const wLift = -5 * clamp(wordPop, 0, 1);
        const tilt = (wi % 2 === 0 ? -0.035 : 0.035) * clamp(wordPop, 0, 1);
        const isPunch = /[!?]|\d/.test(wText);
        const pillW = ww + 20;
        const pillH = fontSize + 18;

        ctx.save();
        ctx.translate(wcx, lineY + wLift);
        ctx.rotate(tilt);
        ctx.scale(sc, sc);
        ctx.fillStyle = isPunch ? SATIRE_COLORS.red : SATIRE_COLORS.yellow;
        ctx.beginPath();
        ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 10);
        ctx.fill();

        ctx.fillStyle = isPunch ? SATIRE_COLORS.ivory : SATIRE_COLORS.ink;
        ctx.textAlign = "center";
        ctx.fillText(wText, 0, 1);
        ctx.restore();
      } else {
        ctx.fillStyle = wi < activeIdx ? SATIRE_COLORS.ivory : "rgba(255, 253, 247, 0.45)";
        ctx.textAlign = "left";
        ctx.fillText(wText, cursorX, lineY);
      }

      cursorX += ww + wordGap;
    });
  });

  ctx.restore();

  if (alpha >= 0.25) {
    st.frameTexts.push({
      text: currentPage.map((i) => words[i]).join(" ").slice(0, 64),
      role: "caption",
      x0: Math.round(boxX),
      y0: Math.round(boxY),
      x1: Math.round(boxX + boxW),
      y1: Math.round(boxY + boxH),
      alpha: Number(alpha.toFixed(2)),
    });
  }
}
