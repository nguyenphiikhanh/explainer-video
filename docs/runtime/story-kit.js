/**
 * explainer-video · core/runtime/story-kit.js
 * Shared Modular Character Interaction, Everyday Props, Living Environments,
 * and Elevated Karaoke Captions for `vn-story-shorts` (100% deterministic pure Canvas 2D).
 */

import { clamp, lerp, spring, Easing, createRng, withAlpha } from "./motion.js";

export const STORY_FONTS = {
  sans: '"Noto Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  serif: '"Noto Serif", Georgia, "Times New Roman", serif',
  mono: '"Noto Sans Mono", Menlo, Consolas, monospace',
};

export const STORY_COLORS = {
  cream: "#FBF7F0",
  creamWarm: "#F2EADF",
  paperOld: "#F7EEDB",
  card: "#FFFFFF",
  night: "#161D2F",
  nightMid: "#222D45",
  ink: "#1E293B",
  slate: "#5B677A",
  rule: "#DDD4C6",
  coral: "#FF6B4A",
  coralSoft: "#FFE7E0",
  amber: "#FFB703",
  amberSoft: "#FFF4CC",
  teal: "#2A9D8F",
  tealSoft: "#DFF4F0",
  navy: "#263147",
  wood: "#9C6639",
  woodLight: "#D1A170",
  leaf: "#4D9A6A",
  ivory: "#FFFDF8",
};

// ---------------------------------------------------------------------------
// 1. Living Stage Backdrops & Grounded Room / Street Environments
// ---------------------------------------------------------------------------

const DEFAULT_SPARKS = (() => {
  const rng = createRng("vn-story-kit-sparks");
  return Array.from({ length: 28 }, () => ({
    x: rng(),
    y: rng(),
    r: 1.8 + rng() * 3.8,
    phase: rng() * Math.PI * 2,
    speed: 0.012 + rng() * 0.022,
  }));
})();

const DEFAULT_RAIN = (() => {
  const rng = createRng("vn-story-kit-rain");
  return Array.from({ length: 56 }, () => ({
    x: rng(),
    y: rng(),
    len: 24 + rng() * 32,
    speed: 0.9 + rng() * 0.6,
    alpha: 0.16 + rng() * 0.22,
  }));
})();

export function drawStoryBackdrop(st, t, opts = {}) {
  const { dark = false, warmMix = 0, sparks = true } = opts;
  const { ctx, W, H } = st;
  ctx.save();
  ctx.fillStyle = dark ? STORY_COLORS.night : STORY_COLORS.cream;
  ctx.fillRect(0, 0, W, H);

  const rg = ctx.createRadialGradient(
    W * 0.5,
    H * 0.36,
    Math.min(W, H) * 0.08,
    W * 0.5,
    H * 0.48,
    Math.max(W, H) * 0.78
  );
  if (dark) {
    rg.addColorStop(0, "rgba(255, 183, 3, 0.13)");
    rg.addColorStop(0.52, "rgba(34, 45, 69, 0.5)");
    rg.addColorStop(1, "rgba(11, 15, 25, 0.95)");
  } else {
    rg.addColorStop(0, `rgba(255, 245, 222, ${0.72 + warmMix * 0.2})`);
    rg.addColorStop(0.62, "rgba(246, 238, 224, 0.3)");
    rg.addColorStop(1, `rgba(218, 202, 178, ${0.34 - warmMix * 0.1})`);
  }
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  if (sparks) {
    for (const sp of DEFAULT_SPARKS) {
      const px = ((sp.x + Math.sin(t * 0.55 + sp.phase) * 0.02 + 1) % 1) * W;
      const py = ((sp.y - t * sp.speed + 10) % 1) * H;
      const pulse = 0.38 + 0.62 * Math.sin(t * 2.0 + sp.phase);
      ctx.fillStyle = dark
        ? withAlpha(STORY_COLORS.amber, 0.22 * pulse)
        : withAlpha(warmMix > 0.3 ? STORY_COLORS.amber : STORY_COLORS.coral, 0.11 * pulse);
      ctx.beginPath();
      ctx.arc(px, py, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws a grounded physical room/park/street environment so characters inhabit a real place.
 * kind: "room" | "park" | "night_stage"
 */
export function drawStoryEnvironment(st, opts = {}) {
  const {
    kind = "room",
    groundY = st.isPortrait ? 1175 : 725,
    t = 0,
    windowTime = "day", // day | sunset | rain | night
    showWindow = true,
  } = opts;
  const { ctx, W, H, safe, isPortrait } = st;
  ctx.save();

  if (kind === "room") {
    // Subtle warm wainscot wall panel & baseboard
    ctx.fillStyle = "rgba(232, 220, 202, 0.36)";
    ctx.fillRect(0, groundY - 220, W, 220);
    ctx.fillStyle = "#DECBB0";
    ctx.fillRect(0, groundY - 14, W, 14);

    // Warm wooden floor strip
    ctx.fillStyle = "rgba(218, 194, 162, 0.42)";
    ctx.fillRect(0, groundY, W, 110);

    // Soft oval woven rug centered on the floor
    ctx.fillStyle = "rgba(42, 157, 143, 0.14)";
    ctx.strokeStyle = "rgba(42, 157, 143, 0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, groundY + 14, isPortrait ? 380 : 520, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Background window & framed wall picture (optional so top closing cards never collide)
    if (showWindow) {
      const winX = isPortrait ? W * 0.77 : W * 0.81;
      const winY = isPortrait ? 430 : 255;
      drawProp(ctx, "window", winX, winY, { scale: isPortrait ? 0.95 : 0.82, state: windowTime, t });

      const picX = isPortrait ? safe.left + 88 : safe.left + 120;
      const picY = isPortrait ? 450 : 270;
      ctx.fillStyle = "#FFFDF8";
      ctx.strokeStyle = STORY_COLORS.woodLight;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(picX - 54, picY - 40, 108, 80, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(42, 157, 143, 0.35)";
      ctx.beginPath();
      ctx.moveTo(picX - 42, picY + 26);
      ctx.lineTo(picX - 10, picY - 12);
      ctx.lineTo(picX + 16, picY + 10);
      ctx.lineTo(picX + 30, picY - 6);
      ctx.lineTo(picX + 42, picY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = withAlpha(STORY_COLORS.amber, 0.7);
      ctx.beginPath();
      ctx.arc(picX + 22, picY - 18, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "park") {
    // Soft sunlit hills + distant trees + warm walking path
    ctx.fillStyle = "rgba(77, 154, 106, 0.14)";
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(W * 0.25, groundY - 140, W * 0.55, groundY - 60);
    ctx.quadraticCurveTo(W * 0.8, groundY - 130, W, groundY - 40);
    ctx.lineTo(W, groundY + 120);
    ctx.lineTo(0, groundY + 120);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit park path
    ctx.fillStyle = "rgba(232, 212, 178, 0.55)";
    ctx.fillRect(0, groundY - 4, W, 96);

    // Gentle drifting cloud
    const cx = ((t * 14) % (W + 240)) - 120;
    const cy = isPortrait ? 345 : 185;
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.arc(cx + 28, cy - 10, 34, 0, Math.PI * 2);
    ctx.arc(cx + 60, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "night_stage") {
    // Dramatic spotlight floor reflection
    const floorGrad = ctx.createRadialGradient(W * 0.5, groundY, 20, W * 0.5, groundY, isPortrait ? 480 : 720);
    floorGrad.addColorStop(0, "rgba(255, 183, 3, 0.18)");
    floorGrad.addColorStop(1, "rgba(255, 183, 3, 0)");
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, groundY + 8, isPortrait ? 460 : 700, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = withAlpha(STORY_COLORS.amber, 0.38);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(safe.left, groundY);
    ctx.lineTo(safe.right, groundY);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawRainOverlay(ctx, W, H, t, intensity = 1) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.lineCap = "round";
  for (const r of DEFAULT_RAIN) {
    const rx = ((r.x - t * 0.07 * r.speed) % 1 + 1) % 1 * W;
    const ry = ((r.y + t * 0.85 * r.speed) % 1 + 1) % 1 * H;
    ctx.strokeStyle = `rgba(186, 210, 240, ${r.alpha * intensity})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - r.len * 0.24, ry + r.len);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawConfettiBurst(ctx, cx, cy, progress, seed = "story-confetti") {
  if (progress <= 0.01 || progress >= 1) return;
  const rng = createRng(seed);
  const palette = [STORY_COLORS.amber, STORY_COLORS.coral, STORY_COLORS.teal, "#60A5FA", "#F472B6"];
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const ang = rng() * Math.PI * 2;
    const spd = 70 + rng() * 160;
    const dist = spd * Easing.easeOutCubic(progress);
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist + progress * progress * 85;
    const a = 1 - Easing.easeInCubic(progress);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(px, py);
    ctx.rotate(ang + progress * 6);
    ctx.fillStyle = palette[i % palette.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

export function drawGroundShadow(ctx, x, y, rx, ry, dark = false) {
  ctx.save();
  ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.4)" : "rgba(30, 41, 59, 0.12)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Articulated Interactive Character Rig (Returns Exact Hand World Anchors!)
// ---------------------------------------------------------------------------

function solve2BoneElbow(sx, sy, hx, hy, bendDir = 1) {
  const mx = (sx + hx) * 0.5;
  const my = (sy + hy) * 0.5;
  const dx = hx - sx;
  const dy = hy - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const bend = clamp((92 - dist) * 0.36, 4, 24);
  return {
    x: mx + (-dy / dist) * bend * bendDir,
    y: my + (dx / dist) * bend * bendDir,
  };
}

/**
 * Draws an expressive, articulated 2D character AND returns world anchor coordinates
 * `{ frontHand, backHand, headTop, chest, shoulder }` so props & partner hands attach seamlessly!
 */
export function drawStoryCharacter(ctx, charCfg, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1, // 1 = right, -1 = left
    mood = "calm", // calm | happy | worried | surprised | thoughtful | determined | angry | teary | tired
    pose = "idle", // idle | walk | run | sit | slump | kneel | overwhelmed | offer | receive | hold | carry | phone | point | push | pat | highfive | hug | celebrate
    speaking = false,
    lookAt = null, // optional world coordinate { x, y } for eye gaze + head lean!
    reaction = null, // optional: "sweat" | "idea" | "heart" | "sigh" | "shock" | "anger" | "spark"
    t = 0,
  } = opts;

  const isMoving = pose === "walk" || pose === "run";
  const freq = pose === "run" ? 12.5 : 8.2;
  const bob =
    pose === "slump"
      ? Math.sin(t * 1.8) * 1.6 + 18
      : pose === "sit"
        ? Math.sin(t * 2.0) * 1.8 + 14
        : pose === "kneel"
          ? Math.sin(t * 2.0) * 1.5 + 26
          : isMoving
            ? Math.abs(Math.sin(t * freq)) * (pose === "run" ? -12 : -8)
            : Math.sin(t * 2.6 + x * 0.01) * 2.6;

  let tilt = Math.sin(t * 1.4) * 0.014;
  if (pose === "push") tilt = 0.2;
  else if (pose === "run") tilt = 0.14;
  else if (pose === "offer" || pose === "pat" || pose === "hug") tilt = 0.1;
  else if (pose === "slump") tilt = -0.14;
  else if (pose === "overwhelmed") tilt = Math.sin(t * 5.2) * 0.05;
  else if (pose === "celebrate" || pose === "highfive") tilt = Math.sin(t * 5.5) * 0.04;
  else if (charCfg.elder) tilt = 0.06;

  // Eye gaze offset toward lookAt target (in local facing coordinates)
  let gazeX = 0;
  let gazeY = 0;
  if (lookAt) {
    const ldx = (lookAt.x - x) * facing;
    const ldy = lookAt.y - (y - 58 * scale);
    const d = Math.hypot(ldx, ldy) || 1;
    gazeX = clamp((ldx / d) * 3.8, -3.5, 4.2);
    gazeY = clamp((ldy / d) * 3.2, -3.2, 3.2);
  }

  // Compute local hand targets BEFORE drawing so we can export exact world anchors
  const stride = isMoving ? Math.sin(t * freq) * (pose === "run" ? 28 : 20) : 0;
  let backHand = [34, 42];
  let frontHand = [28, 48];

  if (pose === "overwhelmed") {
    backHand = [-54, -48 + Math.sin(t * 7) * 6];
    frontHand = [56, -46 + Math.cos(t * 7) * 6];
  } else if (pose === "offer") {
    backHand = [68, 18];
    frontHand = [86, 4];
  } else if (pose === "receive") {
    backHand = [58, 22];
    frontHand = [72, 10];
  } else if (pose === "hold") {
    backHand = [48, 30];
    frontHand = [66, 20];
  } else if (pose === "carry") {
    backHand = [54, 40];
    frontHand = [72, 44];
  } else if (pose === "phone") {
    backHand = [-32, 52];
    frontHand = [38, -44];
  } else if (pose === "point") {
    backHand = [-26, 52];
    frontHand = [88, -14 + Math.sin(t * 4.5) * 4];
  } else if (pose === "push") {
    backHand = [78, 10];
    frontHand = [92, -4];
  } else if (pose === "pat") {
    backHand = [-24, 52];
    frontHand = [84, -18 + Math.sin(t * 5.2) * 5];
  } else if (pose === "highfive") {
    backHand = [-38, 32];
    frontHand = [68, -64 + Math.sin(t * 6) * 4];
  } else if (pose === "hug") {
    backHand = [76, 12];
    frontHand = [80, 26];
  } else if (pose === "celebrate") {
    backHand = [-58, -58 + Math.sin(t * 7) * 7];
    frontHand = [60, -56 + Math.cos(t * 7) * 7];
  } else if (pose === "slump") {
    backHand = [-34, 56];
    frontHand = [42, 60];
  } else if (isMoving) {
    backHand = [-26 - stride * 0.65, 40];
    frontHand = [36 + stride * 0.65, 34];
  }

  // Transform a local torso point (lx, ly) to exact world canvas coordinates
  const toWorld = (lx, ly) => {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos + bob;
    return {
      x: x + rx * scale * facing,
      y: y + ry * scale,
    };
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // ---- Legs (articulated for walk/run/sit/kneel/stand) ----
  ctx.strokeStyle = charCfg.pants || "#1E293B";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (pose === "sit" || pose === "slump") {
    ctx.beginPath();
    ctx.moveTo(-14, 72 + bob * 0.5);
    ctx.lineTo(24, 84 + bob * 0.5);
    ctx.lineTo(28, 134);
    ctx.moveTo(14, 72 + bob * 0.5);
    ctx.lineTo(48, 86 + bob * 0.5);
    ctx.lineTo(54, 134);
    ctx.stroke();
    ctx.fillStyle = charCfg.accent || STORY_COLORS.amber;
    ctx.beginPath();
    ctx.ellipse(34, 138, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.ellipse(60, 138, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === "kneel") {
    ctx.beginPath();
    ctx.moveTo(-14, 74 + bob * 0.5);
    ctx.lineTo(-10, 128);
    ctx.lineTo(-42, 134);
    ctx.moveTo(16, 74 + bob * 0.5);
    ctx.lineTo(24, 128);
    ctx.lineTo(-8, 134);
    ctx.stroke();
    ctx.fillStyle = charCfg.accent || STORY_COLORS.amber;
    ctx.beginPath();
    ctx.ellipse(-44, 134, 13, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const lFootX = -20 - stride * 0.72;
    const rFootX = 20 + stride * 0.72;
    const lFootY = 134 - Math.max(0, -stride * 0.35);
    const rFootY = 134 - Math.max(0, stride * 0.35);
    ctx.beginPath();
    ctx.moveTo(-16, 74 + bob * 0.4);
    ctx.lineTo(-18 - stride * 0.2, 104 + bob * 0.2);
    ctx.lineTo(lFootX, lFootY);
    ctx.moveTo(16, 74 + bob * 0.4);
    ctx.lineTo(18 + stride * 0.2, 104 + bob * 0.2);
    ctx.lineTo(rFootX, rFootY);
    ctx.stroke();

    ctx.fillStyle = charCfg.accent || STORY_COLORS.amber;
    ctx.beginPath();
    ctx.ellipse(lFootX + 5, lFootY + 4, 16, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(rFootX + 5, rFootY + 4, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Upper body (torso, head, arms) ----
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(tilt);

  // Back arm (2-segment elbow!)
  const backElbow = solve2BoneElbow(-22, 14, backHand[0], backHand[1], -1);
  ctx.strokeStyle = charCfg.shirt;
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-22, 14);
  ctx.lineTo(backElbow.x, backElbow.y);
  ctx.lineTo(backHand[0], backHand[1]);
  ctx.stroke();
  ctx.fillStyle = charCfg.skin;
  ctx.beginPath();
  ctx.arc(backHand[0], backHand[1], 10, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.fillStyle = charCfg.shirt;
  ctx.beginPath();
  ctx.roundRect(-42, -6, 84, 88, [26, 26, 18, 18]);
  ctx.fill();

  // Optional apron (for baker / chef / shopkeeper stories!)
  if (charCfg.apron) {
    ctx.fillStyle = charCfg.apron;
    ctx.beginPath();
    ctx.roundRect(-28, 16, 56, 66, [8, 8, 12, 12]);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(-16, 46, 32, 18);
  }

  // Collar
  ctx.fillStyle = charCfg.collar || STORY_COLORS.ivory;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(0, 18);
  ctx.lineTo(16, -6);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = charCfg.skin;
  ctx.fillRect(-11, -24, 22, 22);

  // Back hair layer for bob or bun
  if (charCfg.hairStyle === "bob") {
    ctx.fillStyle = charCfg.hair;
    ctx.beginPath();
    ctx.roundRect(-48, -94, 96, 86, [44, 44, 22, 22]);
    ctx.fill();
  } else if (charCfg.hairStyle === "bun") {
    ctx.fillStyle = charCfg.hair;
    ctx.beginPath();
    ctx.arc(-32, -90, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head (subtle gaze inclination)
  ctx.save();
  ctx.translate(gazeX * 0.4, gazeY * 0.3);
  ctx.fillStyle = charCfg.skin;
  ctx.beginPath();
  ctx.ellipse(0, -58, 40, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front hair crown
  ctx.fillStyle = charCfg.hair;
  if (charCfg.hairStyle === "bob" || charCfg.hairStyle === "bun") {
    ctx.beginPath();
    ctx.arc(0, -64, 43, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(32, -78, 12, -74);
    ctx.quadraticCurveTo(-14, -68, -42, -56);
    ctx.closePath();
    ctx.fill();
  } else if (charCfg.elder) {
    ctx.beginPath();
    ctx.arc(0, -68, 41, Math.PI * 1.0, Math.PI * 2.0);
    ctx.quadraticCurveTo(26, -84, -40, -66);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -66, 42, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(38, -86, 18, -80);
    ctx.quadraticCurveTo(-6, -72, -38, -62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2, -92, 37, 19, -0.06, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  // Cheeks
  ctx.fillStyle = "rgba(255, 107, 74, 0.16)";
  ctx.beginPath();
  ctx.ellipse(-18, -46, 8, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(22, -46, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (with deterministic blinking + live lookAt pupil tracking!)
  const blinkCycle = (t + (charCfg.glasses ? 0.4 : 1.7)) % 3.6;
  const isBlinking = blinkCycle > 3.44 && blinkCycle < 3.56;
  ctx.fillStyle = "#161D2F";
  ctx.strokeStyle = "#161D2F";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";

  const eyeY = -58;
  const lx = -10;
  const rx = 18;
  if (isBlinking) {
    ctx.beginPath();
    ctx.moveTo(lx - 5, eyeY);
    ctx.lineTo(lx + 5, eyeY);
    ctx.moveTo(rx - 5, eyeY);
    ctx.lineTo(rx + 5, eyeY);
    ctx.stroke();
  } else if (mood === "happy") {
    ctx.beginPath();
    ctx.arc(lx, eyeY + 2, 5.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeY + 2, 5.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (mood === "tired") {
    ctx.beginPath();
    ctx.arc(lx, eyeY + 1, 5.5, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeY + 1, 5.5, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  } else {
    const rEye = mood === "surprised" ? 4.8 : 3.9;
    ctx.beginPath();
    ctx.arc(lx + gazeX, eyeY + gazeY, rEye, 0, Math.PI * 2);
    ctx.arc(rx + gazeX, eyeY + gazeY, rEye, 0, Math.PI * 2);
    ctx.fill();
    // Tiny eye specular highlight
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(lx + gazeX + 1.3, eyeY + gazeY - 1.3, 1.3, 0, Math.PI * 2);
    ctx.arc(rx + gazeX + 1.3, eyeY + gazeY - 1.3, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Teardrops for teary mood
  if (mood === "teary") {
    ctx.fillStyle = "#60A5FA";
    ctx.beginPath();
    ctx.ellipse(lx - 1, eyeY + 11 + ((t * 9) % 7), 2.5, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 1, eyeY + 10 + ((t * 9 + 3.5) % 7), 2.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows
  ctx.strokeStyle = "#161D2F";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (mood === "worried" || mood === "teary") {
    ctx.moveTo(lx - 7, eyeY - 10);
    ctx.lineTo(lx + 6, eyeY - 15);
    ctx.moveTo(rx - 6, eyeY - 15);
    ctx.lineTo(rx + 7, eyeY - 10);
  } else if (mood === "determined" || mood === "angry") {
    ctx.moveTo(lx - 7, eyeY - 15);
    ctx.lineTo(lx + 6, eyeY - 9);
    ctx.moveTo(rx - 6, eyeY - 9);
    ctx.lineTo(rx + 7, eyeY - 15);
  } else if (mood === "surprised") {
    ctx.moveTo(lx - 6, eyeY - 18);
    ctx.lineTo(lx + 6, eyeY - 18);
    ctx.moveTo(rx - 6, eyeY - 18);
    ctx.lineTo(rx + 6, eyeY - 18);
  } else {
    ctx.moveTo(lx - 6, eyeY - 13);
    ctx.lineTo(lx + 6, eyeY - 13);
    ctx.moveTo(rx - 6, eyeY - 13);
    ctx.lineTo(rx + 6, eyeY - 13);
  }
  ctx.stroke();

  // Glasses
  if (charCfg.glasses) {
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(lx, eyeY, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, eyeY, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx + 11.5, eyeY);
    ctx.lineTo(rx - 11.5, eyeY);
    ctx.stroke();
  }

  // Mouth (lip-sync when speaking)
  const talkOpen = speaking ? Math.max(0, Math.sin(t * 17) * 0.5 + 0.5) * 6.4 : 0;
  ctx.strokeStyle = "#5C3A2E";
  ctx.fillStyle = "#5C3A2E";
  ctx.lineWidth = 2.6;
  if (speaking && talkOpen > 2.2) {
    ctx.beginPath();
    ctx.ellipse(4, -36, 7.5, talkOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === "worried" || mood === "angry" || mood === "teary" || mood === "tired") {
    ctx.beginPath();
    ctx.arc(4, -29, 9, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else if (mood === "surprised") {
    ctx.beginPath();
    ctx.arc(4, -35, 5.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mood === "happy") {
    ctx.beginPath();
    ctx.arc(4, -41, 11, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(4, -40, 9, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
  ctx.restore(); // end head

  // Front arm (2-segment elbow!)
  const frontElbow = solve2BoneElbow(22, 16, frontHand[0], frontHand[1], 1);
  ctx.strokeStyle = charCfg.shirt;
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(22, 16);
  ctx.lineTo(frontElbow.x, frontElbow.y);
  ctx.lineTo(frontHand[0], frontHand[1]);
  ctx.stroke();
  ctx.fillStyle = charCfg.skin;
  ctx.beginPath();
  ctx.arc(frontHand[0], frontHand[1], 10.5, 0, Math.PI * 2);
  ctx.fill();

  // Phone automatically in hand when pose === "phone"
  if (pose === "phone") {
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.roundRect(frontHand[0] - 5, frontHand[1] - 18, 12, 26, 3);
    ctx.fill();
  }

  ctx.restore(); // end upper body
  ctx.restore(); // end character

  const anchors = {
    frontHand: toWorld(frontHand[0], frontHand[1]),
    backHand: toWorld(backHand[0], backHand[1]),
    headTop: toWorld(0, -108),
    chest: toWorld(0, 26),
    shoulder: toWorld(22, 12),
    eyeCenter: toWorld(4, -58),
  };

  if (reaction) {
    drawReactionBadge(ctx, reaction, anchors.headTop.x + facing * 42 * scale, anchors.headTop.y + 8 * scale, {
      scale: scale * 0.9,
      t,
    });
  }

  return anchors;
}

/**
 * Animated comic/editorial micro-reactions near a character's head.
 */
export function drawReactionBadge(ctx, kind, x, y, opts = {}) {
  const { scale = 1, t = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (kind === "sweat") {
    const dy = (t * 24) % 14;
    ctx.fillStyle = "#60A5FA";
    ctx.beginPath();
    ctx.moveTo(0, -12 + dy * 0.3);
    ctx.quadraticCurveTo(9, 2 + dy * 0.3, 0, 10 + dy * 0.3);
    ctx.quadraticCurveTo(-9, 2 + dy * 0.3, 0, -12 + dy * 0.3);
    ctx.fill();
  } else if (kind === "idea" || kind === "spark") {
    const p = 1 + Math.sin(t * 8) * 0.1;
    ctx.scale(p, p);
    ctx.fillStyle = STORY_COLORS.amber;
    ctx.beginPath();
    ctx.arc(0, -4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = STORY_COLORS.navy;
    ctx.fillRect(-5, 8, 10, 6);
    ctx.strokeStyle = STORY_COLORS.amber;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * 0.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, -4 + Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 25, -4 + Math.sin(a) * 25);
      ctx.stroke();
    }
  } else if (kind === "heart") {
    const bob = Math.sin(t * 5) * 4;
    ctx.translate(0, bob);
    ctx.fillStyle = STORY_COLORS.coral;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-16, -2, -16, -16, 0, -6);
    ctx.bezierCurveTo(16, -16, 16, -2, 0, 10);
    ctx.fill();
  } else if (kind === "sigh") {
    const p = (t * 0.9) % 1;
    ctx.globalAlpha = 1 - p;
    ctx.translate(p * 18, -p * 12);
    ctx.fillStyle = "#CBD5E1";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.arc(10, -4, 7, 0, Math.PI * 2);
    ctx.arc(-8, 4, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "shock") {
    ctx.strokeStyle = STORY_COLORS.coral;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      const a = -Math.PI * 0.5 + i * 0.45;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Everyday Illustrated Props Library (Real Objects — Never Just Text Boxes!)
// ---------------------------------------------------------------------------

/**
 * Draws rich, tactile everyday props so objects mentioned in the story physically appear!
 * Supported kinds:
 *   "stopwatch" | "open_book" | "book_stack" | "sneakers" | "laptop" | "coffee_mug"
 *   | "sofa" | "desk" | "plant_pot" | "trophy" | "window" | "phone" | "foam_box"
 *   | "cardboard_box" | "notebook" | "teapot" | "bananas" | "honey_jar" | "bread_loaf"
 *   | "umbrella" | "money_bill" | "coin_jar"
 */
export function drawProp(ctx, kind, x, y, opts = {}) {
  const { scale = 1, t = 0, progress = 1, label = "", state = "day", flip = 1 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);

  if (kind === "stopwatch") {
    const r = 46;
    const pulse = 1 + Math.sin(t * 6) * 0.04;
    ctx.scale(pulse, pulse);
    const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.85);
    halo.addColorStop(0, "rgba(255, 183, 3, 0.55)");
    halo.addColorStop(1, "rgba(255, 183, 3, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = STORY_COLORS.night;
    ctx.strokeStyle = STORY_COLORS.amber;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = STORY_COLORS.amber;
    ctx.fillRect(-10, -r - 11, 20, 10);

    ctx.strokeStyle = STORY_COLORS.coral;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * (0.6 + 0.9 * progress));
    ctx.stroke();

    ctx.fillStyle = STORY_COLORS.ivory;
    ctx.font = `900 24px ${STORY_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "2:00", 0, 2);
  } else if (kind === "open_book") {
    // Warm hardcover open book with animated page flip!
    ctx.shadowColor = "rgba(22, 29, 47, 0.16)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = STORY_COLORS.coral;
    ctx.beginPath();
    ctx.roundRect(-64, -30, 128, 66, 8);
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Left & right ivory pages
    ctx.fillStyle = STORY_COLORS.ivory;
    ctx.beginPath();
    ctx.roundRect(-58, -36, 56, 62, [6, 2, 2, 6]);
    ctx.roundRect(2, -36, 56, 62, [2, 6, 6, 2]);
    ctx.fill();
    ctx.strokeStyle = STORY_COLORS.rule;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle text lines on both pages
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const ly = -22 + i * 12;
      ctx.beginPath();
      ctx.moveTo(-48, ly);
      ctx.lineTo(-12, ly);
      ctx.moveTo(12, ly);
      ctx.lineTo(48, ly);
      ctx.stroke();
    }

    // Animated turning page leaf
    const flipP = (t * 0.75) % 1;
    const leafW = Math.cos(flipP * Math.PI) * 52;
    ctx.fillStyle = "#FFF8E7";
    ctx.strokeStyle = STORY_COLORS.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(leafW, -42 - Math.sin(flipP * Math.PI) * 14);
    ctx.lineTo(leafW, 20 - Math.sin(flipP * Math.PI) * 10);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === "book_stack") {
    const books = [
      { w: 120, h: 24, c: STORY_COLORS.navy, sp: STORY_COLORS.amber },
      { w: 108, h: 22, c: STORY_COLORS.teal, sp: STORY_COLORS.ivory },
      { w: 114, h: 24, c: STORY_COLORS.coral, sp: STORY_COLORS.amberSoft },
    ];
    books.forEach((b, i) => {
      const wob = Math.sin(t * 3.5 + i * 1.1) * (1.2 + i * 1.1);
      const by = 22 - i * 25;
      ctx.save();
      ctx.translate(wob, by);
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.roundRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h, 5);
      ctx.fill();
      ctx.fillStyle = STORY_COLORS.ivory;
      ctx.fillRect(-b.w * 0.42, -b.h * 0.25, b.w * 0.84, b.h * 0.5);
      ctx.fillStyle = b.sp;
      ctx.fillRect(-b.w * 0.5 + 10, -b.h * 0.5, 10, b.h);
      ctx.restore();
    });
  } else if (kind === "sneakers") {
    // Pair of sporty running shoes with crisp soles & laces
    const drawShoe = (sx, sy, rot) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.fillStyle = STORY_COLORS.ivory;
      ctx.beginPath();
      ctx.roundRect(-36, 8, 76, 12, 6);
      ctx.fill();
      ctx.fillStyle = STORY_COLORS.coral;
      ctx.beginPath();
      ctx.moveTo(-34, 8);
      ctx.lineTo(-24, -18);
      ctx.quadraticCurveTo(0, -14, 18, -4);
      ctx.quadraticCurveTo(40, -2, 38, 8);
      ctx.closePath();
      ctx.fill();
      // White laces & accent stripe
      ctx.strokeStyle = STORY_COLORS.ivory;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, -8);
      ctx.lineTo(8, -4);
      ctx.stroke();
      ctx.restore();
    };
    const step = Math.sin(t * 6) * 5;
    drawShoe(-22, step, -0.06);
    drawShoe(26, -step, 0.08);
  } else if (kind === "laptop") {
    // Sleek open laptop with glowing screen + pulsing notification dot
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(-62, -52, 124, 78, 8);
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.roundRect(-55, -45, 110, 64, 4);
    ctx.fill();
    // Screen lines
    ctx.fillStyle = STORY_COLORS.teal;
    ctx.fillRect(-44, -34, 52, 7);
    ctx.fillStyle = "#64748B";
    ctx.fillRect(-44, -20, 82, 5);
    ctx.fillRect(-44, -10, 68, 5);
    ctx.fillRect(-44, 0, 74, 5);
    // Red notification badge pulsing!
    const nr = 9 + Math.sin(t * 7) * 1.8;
    ctx.fillStyle = STORY_COLORS.coral;
    ctx.beginPath();
    ctx.arc(46, -42, nr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = STORY_COLORS.ivory;
    ctx.font = `900 12px ${STORY_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("9+", 46, -41);
    // Base keyboard deck
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.roundRect(-74, 24, 148, 12, [2, 2, 8, 8]);
    ctx.fill();
  } else if (kind === "coffee_mug") {
    // Ceramic mug with rising animated steam wisps
    ctx.strokeStyle = STORY_COLORS.amber;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(22, 0, 12, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    ctx.fillStyle = STORY_COLORS.ivory;
    ctx.strokeStyle = STORY_COLORS.navy;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -22, 48, 48, [6, 6, 14, 14]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = STORY_COLORS.coral;
    ctx.fillRect(-22, -4, 44, 12);

    // Rising steam
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    for (let s = -1; s <= 1; s++) {
      const sp = (t * 0.9 + (s + 1) * 0.33) % 1;
      ctx.globalAlpha = 1 - sp;
      ctx.beginPath();
      ctx.moveTo(s * 10, -28 - sp * 18);
      ctx.quadraticCurveTo(s * 10 + Math.sin(t * 4 + s) * 6, -38 - sp * 18, s * 10, -48 - sp * 18);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (kind === "sofa") {
    // Warm cozy living room couch
    ctx.fillStyle = "#4A607A";
    ctx.beginPath();
    ctx.roundRect(-140, -58, 280, 92, 20);
    ctx.fill();
    // Seat cushions
    ctx.fillStyle = "#5F7794";
    ctx.beginPath();
    ctx.roundRect(-118, -8, 114, 48, 12);
    ctx.roundRect(4, -8, 114, 48, 12);
    ctx.fill();
    // Armrests
    ctx.fillStyle = "#3B4E66";
    ctx.beginPath();
    ctx.roundRect(-154, -24, 34, 72, 14);
    ctx.roundRect(120, -24, 34, 72, 14);
    ctx.fill();
    // Throw pillow
    ctx.fillStyle = STORY_COLORS.amber;
    ctx.beginPath();
    ctx.roundRect(-112, -38, 42, 36, 10);
    ctx.fill();
    // Wooden legs
    ctx.fillStyle = STORY_COLORS.wood;
    ctx.fillRect(-130, 46, 14, 24);
    ctx.fillRect(116, 46, 14, 24);
  } else if (kind === "desk") {
    // Warm wooden desk
    ctx.fillStyle = STORY_COLORS.woodLight;
    ctx.strokeStyle = STORY_COLORS.wood;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-150, -14, 300, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = STORY_COLORS.wood;
    ctx.fillRect(-126, 8, 16, 122);
    ctx.fillRect(110, 8, 16, 122);
  } else if (kind === "plant_pot") {
    // Terracotta pot with growing green plant controlled by `progress` (0..1)
    ctx.fillStyle = "#D97757";
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(26, 6);
    ctx.lineTo(20, 44);
    ctx.lineTo(-20, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#C26041";
    ctx.beginPath();
    ctx.roundRect(-30, -4, 60, 12, 5);
    ctx.fill();

    // Growing stem + leaves
    const h = lerp(18, 66, clamp(progress, 0.1, 1));
    ctx.strokeStyle = STORY_COLORS.leaf;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(Math.sin(t * 2.5) * 6, -h * 0.5, 0, -h);
    ctx.stroke();

    const drawLeaf = (lx, ly, r, ang) => {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang + Math.sin(t * 2.5 + lx) * 0.08);
      ctx.fillStyle = STORY_COLORS.leaf;
      ctx.beginPath();
      ctx.ellipse(r * 0.7, 0, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawLeaf(0, -h * 0.55, 16 * progress + 6, -0.5);
    drawLeaf(0, -h * 0.72, 16 * progress + 6, Math.PI + 0.5);
    if (progress > 0.65) {
      drawLeaf(0, -h, 14, -Math.PI * 0.5);
      // Warm golden bloom at full growth!
      ctx.fillStyle = STORY_COLORS.amber;
      ctx.beginPath();
      ctx.arc(0, -h - 8, 9 * clamp((progress - 0.65) / 0.35, 0, 1), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "trophy") {
    ctx.fillStyle = STORY_COLORS.amber;
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3;
    // Handles
    ctx.beginPath();
    ctx.arc(-26, -14, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(26, -14, 12, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Cup
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.lineTo(26, -34);
    ctx.quadraticCurveTo(22, 10, 0, 14);
    ctx.quadraticCurveTo(-22, 10, -26, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pedestal
    ctx.fillRect(-5, 14, 10, 14);
    ctx.fillStyle = STORY_COLORS.navy;
    ctx.beginPath();
    ctx.roundRect(-22, 26, 44, 14, 4);
    ctx.fill();
  } else if (kind === "window") {
    const w = 156;
    const h = 172;
    ctx.fillStyle =
      state === "night"
        ? "#1E293B"
        : state === "sunset"
          ? "#FDE68A"
          : state === "rain"
            ? "#CBD5E1"
            : "#E0F2FE";
    ctx.strokeStyle = "#B8A58C";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 8);
    ctx.fill();
    ctx.stroke();

    if (state === "day" || state === "sunset") {
      ctx.fillStyle = state === "sunset" ? STORY_COLORS.coral : STORY_COLORS.amber;
      ctx.beginPath();
      ctx.arc(28, -32, 20, 0, Math.PI * 2);
      ctx.fill();
    } else if (state === "night") {
      ctx.fillStyle = STORY_COLORS.amberSoft;
      ctx.beginPath();
      ctx.arc(26, -36, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#B8A58C";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.5);
    ctx.lineTo(0, h * 0.5);
    ctx.moveTo(-w * 0.5, 0);
    ctx.lineTo(w * 0.5, 0);
    ctx.stroke();
  } else if (kind === "phone") {
    const ring = state === "ringing" ? Math.sin(t * 36) * 0.08 : 0;
    ctx.rotate(ring);
    ctx.fillStyle = STORY_COLORS.night;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -44, 48, 88, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = state === "ringing" ? STORY_COLORS.coral : "#38BDF8";
    ctx.beginPath();
    ctx.roundRect(-19, -34, 38, 66, 4);
    ctx.fill();
  } else if (kind === "foam_box" || kind === "cardboard_box") {
    const isFoam = kind === "foam_box";
    ctx.fillStyle = isFoam ? "#F6F5F1" : "#C89D6C";
    ctx.strokeStyle = isFoam ? "#D5D1C8" : STORY_COLORS.wood;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-68, -42, 136, 86, 8);
    ctx.fill();
    ctx.stroke();
    if (isFoam) {
      ctx.fillStyle = "rgba(216, 164, 92, 0.85)";
      ctx.fillRect(-68, -6, 136, 14);
      ctx.fillRect(-8, -42, 16, 86);
    }
    if (label) {
      ctx.fillStyle = STORY_COLORS.ivory;
      ctx.beginPath();
      ctx.roundRect(-48, 8, 96, 24, 5);
      ctx.fill();
      ctx.fillStyle = STORY_COLORS.navy;
      ctx.font = `800 12px ${STORY_FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 20);
    }
  } else if (kind === "bread_loaf") {
    ctx.fillStyle = "#D48C46";
    ctx.strokeStyle = "#8C5220";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 4, 48, 24, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#F5CBA0";
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 18 - 6, -12);
      ctx.lineTo(i * 18 + 6, 4);
      ctx.stroke();
    }
  } else if (kind === "money_bill") {
    ctx.fillStyle = "#E86F7A";
    ctx.strokeStyle = "#A43D48";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-44, -22, 88, 44, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF5F6";
    ctx.font = `900 18px ${STORY_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "50K", 0, 1);
  } else if (kind === "honey_jar") {
    ctx.fillStyle = STORY_COLORS.amber;
    ctx.strokeStyle = STORY_COLORS.wood;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-24, -20, 48, 52, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = STORY_COLORS.wood;
    ctx.beginPath();
    ctx.roundRect(-18, -32, 36, 14, 4);
    ctx.fill();
    ctx.fillStyle = STORY_COLORS.ivory;
    ctx.fillRect(-18, -4, 36, 20);
  }

  ctx.restore();
}

export function drawSpeechBubble(st, text, x, y, opts = {}) {
  const {
    bg = STORY_COLORS.card,
    border = STORY_COLORS.navy,
    color = STORY_COLORS.ink,
    tailSide = "left",
    alpha = 1,
    size = 24,
    maxW = 460,
  } = opts;
  if (alpha < 0.04) return;
  const ctx = st.ctx;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${size}px ${STORY_FONTS.sans}`;
  const tw = Math.min(maxW - 44, ctx.measureText(text).width);
  const w = tw + 44;
  const h = size + 28;
  const bx = x - w * 0.5;
  const by = y - h * 0.5;

  ctx.shadowColor = "rgba(22, 29, 47, 0.12)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 16);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.beginPath();
  if (tailSide === "left") {
    ctx.moveTo(bx + 26, by + h - 2);
    ctx.lineTo(bx + 14, by + h + 16);
    ctx.lineTo(bx + 44, by + h - 2);
  } else {
    ctx.moveTo(bx + w - 44, by + h - 2);
    ctx.lineTo(bx + w - 14, by + h + 16);
    ctx.lineTo(bx + w - 26, by + h - 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  st.drawText(text, x, y, {
    size,
    weight: 800,
    family: STORY_FONTS.sans,
    color,
    align: "center",
    baseline: "middle",
    maxWidth: w - 24,
    alpha,
    role: "bubble",
  });
}

// ---------------------------------------------------------------------------
// 4. Clean Header & Elevated Large Word-by-Word Karaoke Captions
// ---------------------------------------------------------------------------

export function drawStoryHeader(st, lt, title, dark = false) {
  const { ctx, W, safe, isPortrait } = st;
  const p = Easing.easeOutCubic(clamp(lt / 0.35, 0, 1));
  const titleY = isPortrait ? 190 : 94;

  st.drawText(title, W * 0.5, titleY + lerp(12, 0, p), {
    size: isPortrait ? 54 : 46,
    weight: 900,
    family: STORY_FONTS.serif,
    color: dark ? STORY_COLORS.ivory : STORY_COLORS.ink,
    align: "center",
    baseline: "middle",
    maxWidth: safe.w - 24,
    alpha: p,
  });

  const barW = (isPortrait ? 110 : 96) * p;
  ctx.save();
  ctx.globalAlpha = p;
  ctx.fillStyle = dark ? STORY_COLORS.amber : STORY_COLORS.coral;
  ctx.beginPath();
  ctx.roundRect(W * 0.5 - barW * 0.5, titleY + (isPortrait ? 46 : 38), barW, 5, 3);
  ctx.fill();
  ctx.restore();
}

const isDashSeparator = (w) => /^[—–]+$/.test(w);
const isMathOperator = (w) => /^[×=+\-÷/]$/.test(w);

export function splitWordsIntoShortPages(words, maxWords = 7) {
  const clauses = [];
  let cur = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (isDashSeparator(w)) {
      if (cur.length > 0) {
        clauses.push(cur);
        cur = [];
      }
      continue;
    }
    cur.push(i);
    const isEllipsis = /\.{2,}[”"]?$/.test(w);
    const endsClause = /[.!?,;:…][”"]?$/.test(w) && !(isEllipsis && cur.length <= 2);
    if (endsClause) {
      clauses.push(cur);
      cur = [];
    }
  }
  if (cur.length > 0) clauses.push(cur);

  const pages = [];
  for (const clause of clauses) {
    const hasEquation = clause.some((idx) => isMathOperator(words[idx]));
    const limit = hasEquation ? Math.max(maxWords, 8) : maxWords;
    if (clause.length <= limit) {
      pages.push(clause);
    } else {
      const numParts = Math.ceil(clause.length / Math.max(4, maxWords - 1));
      const baseLen = Math.floor(clause.length / numParts);
      const extra = clause.length % numParts;
      let offset = 0;
      for (let p = 0; p < numParts; p++) {
        const len = baseLen + (p < extra ? 1 : 0);
        pages.push(clause.slice(offset, offset + len));
        offset += len;
      }
    }
  }
  return pages.length ? pages : [words.map((_, i) => i)];
}

function layoutBalancedPageLines(ctx, words, pageIndices, fontSpec, maxW, wordGap) {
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
  const l1Widths = widths.slice(0, bestSplit);
  const l2Widths = widths.slice(bestSplit);
  const l1W = l1Widths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, l1Idx.length - 1);
  const l2W = l2Widths.reduce((a, b) => a + b, 0) + wordGap * Math.max(0, l2Idx.length - 1);

  return [
    { indices: l1Idx, widths: l1Widths, lineW: l1W },
    { indices: l2Idx, widths: l2Widths, lineW: l2W },
  ];
}

function resolveSyncedStoryCues(st, cues) {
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

function resolveActiveWord(t, cue, words) {
  if (Array.isArray(cue.words) && cue.words.length === words.length) {
    let idx = 0;
    for (let i = 0; i < cue.words.length; i++) {
      if (t >= cue.words[i].start) idx = i;
      else break;
    }
    if (isDashSeparator(words[idx])) {
      if (idx > 0 && idx + 1 < words.length && t < cue.words[idx + 1].start) idx = idx - 1;
      else if (idx + 1 < words.length && !isDashSeparator(words[idx + 1])) idx = idx + 1;
      else if (idx > 0) idx = idx - 1;
    }
    const wDur = Math.max(0.06, cue.words[idx].end - cue.words[idx].start);
    return { activeIdx: idx, localP: clamp((t - cue.words[idx].start) / wDur, 0, 1) };
  }

  const weights = words.map((w, i) => {
    if (isDashSeparator(w)) return 0.85;
    if (isMathOperator(w)) return 1.35;
    const clean = w.replace(/^[“”"'(\[\s]+|[.,!?;:…—–“”"')\]\s]+$/g, "");
    let wt = 1.0 + clamp((clean.length - 3) * 0.04, -0.1, 0.16);
    if (/\d+\/\d+/.test(w)) wt = 2.8;
    else if (/\d{2,}\.\d{3}/.test(w)) wt = 4.6;
    else if (/\d/.test(clean)) wt = Math.max(1.2, clean.replace(/\D/g, "").length * 0.95);
    if (i < words.length - 1) {
      if (/\.{2,}|…/.test(w)) wt += 1.1;
      else if (/[.!?]/.test(w)) wt += 1.0;
      else if (/[—–]/.test(w)) wt += 0.85;
      else if (/[,;:]/.test(w)) wt += 0.55;
    }
    return wt;
  });
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const cueDur = Math.max(0.2, cue.end - cue.start);
  const elapsed = clamp(t - cue.start, 0, cueDur);
  const target = (elapsed / cueDur) * totalW;

  let acc = 0;
  let chosen = 0;
  let localP = 0;
  for (let i = 0; i < words.length; i++) {
    const nextAcc = acc + weights[i];
    if (target <= nextAcc || i === words.length - 1) {
      chosen = i;
      localP = clamp((target - acc) / Math.max(0.05, weights[i]), 0, 1);
      break;
    }
    acc = nextAcc;
  }
  if (isDashSeparator(words[chosen])) {
    if (chosen > 0 && target < acc + weights[chosen] * 0.85) chosen--;
    else if (chosen + 1 < words.length && !isDashSeparator(words[chosen + 1])) chosen++;
    else if (chosen > 0) chosen--;
  }
  return { activeIdx: chosen, localP };
}

export function drawStoryWordCaptions(st, t, cues) {
  if (typeof window !== "undefined" && window.location && window.location.search.includes("nocap=1")) return;
  const effectiveCues = resolveSyncedStoryCues(st, cues);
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

  const { activeIdx, localP } = resolveActiveWord(t, active, words);
  const pages = splitWordsIntoShortPages(words, isPortrait ? 7 : 8);
  const currentPage = pages.find((pg) => pg.includes(activeIdx)) || pages[0];

  const centerY = isPortrait ? H - 430 : H - 154;
  const baseSize = isPortrait ? 56 : 46;
  const maxBoxW = isPortrait ? safe.w - 12 : Math.min(1320, safe.w - 60);
  const innerWrapW = maxBoxW - 84;
  const baseGap = Math.round(baseSize * 0.42);

  let fontSize = baseSize;
  let wordGap = baseGap;
  let lines = layoutBalancedPageLines(ctx, words, currentPage, `900 ${fontSize}px ${STORY_FONTS.sans}`, innerWrapW, wordGap);
  let widest = Math.max(...lines.map((l) => l.lineW));
  if (widest > innerWrapW) {
    const ratio = innerWrapW / widest;
    fontSize = Math.max(32, Math.floor(fontSize * ratio));
    wordGap = Math.max(12, Math.floor(wordGap * ratio));
    lines = layoutBalancedPageLines(ctx, words, currentPage, `900 ${fontSize}px ${STORY_FONTS.sans}`, innerWrapW, wordGap);
    widest = Math.max(...lines.map((l) => l.lineW));
  }

  const lineGap = Math.round(fontSize * 0.44);
  const padX = 42;
  const padY = 28;
  const boxW = Math.min(maxBoxW, widest + padX * 2 + 24);
  const boxH = lines.length * fontSize + (lines.length - 1) * lineGap + padY * 2;
  const boxX = W * 0.5 - boxW * 0.5;
  const boxY = centerY - boxH * 0.5 + lift;

  const wordPop = spring(clamp(localP * 4.8, 0, 4), 18, 0.72);

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.shadowColor = "rgba(10, 15, 28, 0.36)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "rgba(22, 29, 47, 0.88)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 24);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = withAlpha(STORY_COLORS.amber, 0.42);
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.font = `900 ${fontSize}px ${STORY_FONTS.sans}`;
  ctx.textBaseline = "middle";

  lines.forEach((line, lIdx) => {
    const lineY = boxY + padY + fontSize * 0.5 + lIdx * (fontSize + lineGap);
    let cursorX = W * 0.5 - line.lineW * 0.5;

    line.indices.forEach((wi, pos) => {
      const wText = words[wi];
      const ww = line.widths[pos];
      const wcx = cursorX + ww * 0.5;

      if (wi === activeIdx) {
        const sc = 1 + 0.07 * clamp(wordPop, 0, 1.1);
        const wLift = -4 * clamp(wordPop, 0, 1);
        const pillW = ww + 18;
        const pillH = fontSize + 18;

        ctx.save();
        ctx.translate(wcx, lineY + wLift);
        ctx.scale(sc, sc);
        const grad = ctx.createLinearGradient(-pillW * 0.5, -pillH * 0.5, pillW * 0.5, pillH * 0.5);
        grad.addColorStop(0, STORY_COLORS.amber);
        grad.addColorStop(1, "#FF9F1C");
        ctx.shadowColor = "rgba(255, 183, 3, 0.48)";
        ctx.shadowBlur = 16;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 12);
        ctx.fill();
        ctx.shadowColor = "transparent";

        ctx.fillStyle = STORY_COLORS.night;
        ctx.textAlign = "center";
        ctx.fillText(wText, 0, 1);
        ctx.restore();
      } else {
        ctx.fillStyle = wi < activeIdx ? STORY_COLORS.ivory : "rgba(255, 253, 248, 0.46)";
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
