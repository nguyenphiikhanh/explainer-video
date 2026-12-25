/**
 * explainer-video · core/runtime/satire-kit.js
 * Editorial-Cartoon & Satirical Caricature Storytelling Engine for `vn-cakhia-shorts`.
 * Pure deterministic Canvas 2D: bold ink outlines, hard comic offset shadows, halftone newsprint,
 * exaggerated caricature rigs (smug, side-eye, facepalm, mic-drop, eye bags), satirical props,
 * rubber stamp slams, jagged comic bubbles, and punchy elevated karaoke captions.
 */

import { clamp, lerp, spring, Easing, createRng, withAlpha } from "./motion.js";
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

// ---------------------------------------------------------------------------
// 1. Halftone Newsprint & Dramatic Hazard-Stage Backdrops
// ---------------------------------------------------------------------------

export function drawSatireBackdrop(st, t, opts = {}) {
  const { dark = false, halftone = true, hazardBars = false } = opts;
  const { ctx, W, H } = st;
  ctx.save();

  ctx.fillStyle = dark ? SATIRE_COLORS.darkBg : SATIRE_COLORS.paper;
  ctx.fillRect(0, 0, W, H);

  // Comic radial vignette
  const rg = ctx.createRadialGradient(
    W * 0.5,
    H * 0.38,
    Math.min(W, H) * 0.1,
    W * 0.5,
    H * 0.48,
    Math.max(W, H) * 0.78
  );
  if (dark) {
    rg.addColorStop(0, "rgba(250, 204, 21, 0.11)");
    rg.addColorStop(0.55, "rgba(27, 31, 48, 0.45)");
    rg.addColorStop(1, "rgba(7, 9, 15, 0.96)");
  } else {
    rg.addColorStop(0, "rgba(255, 253, 245, 0.72)");
    rg.addColorStop(0.65, "rgba(244, 236, 216, 0.25)");
    rg.addColorStop(1, "rgba(196, 178, 142, 0.42)");
  }
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);

  // Subtle Ben-Day halftone dots in upper corners for authentic editorial-cartoon texture
  if (halftone) {
    const dotCol = dark ? "rgba(250, 204, 21, 0.08)" : "rgba(17, 24, 39, 0.065)";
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

  // Optional diagonal yellow/black satirical hazard tape along stage edges in roast dark mode
  if (hazardBars) {
    ctx.save();
    ctx.globalAlpha = 0.22;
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

  if (kind === "office" || kind === "couch_room") {
    // Bold comic wall & floor band with crisp ink baseboard
    ctx.fillStyle = "rgba(220, 206, 178, 0.42)";
    ctx.fillRect(0, groundY - 210, W, 210);
    ctx.fillStyle = "#DECFA9";
    ctx.fillRect(0, groundY, W, 115);

    ctx.strokeStyle = SATIRE_COLORS.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(W, groundY);
    ctx.stroke();

    // Comic floor hatch marks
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
      // Wall clock ticking past midnight on right wall
      drawSatireProp(ctx, "clock_midnight", isPortrait ? W * 0.8 : W * 0.84, isPortrait ? 390 : 230, {
        scale: isPortrait ? 0.92 : 0.78,
        t,
      });
    }
  } else if (kind === "stage_dark") {
    // Dramatic spotlight pool + stark white/yellow ink horizon
    const pool = ctx.createRadialGradient(W * 0.5, groundY, 20, W * 0.5, groundY, isPortrait ? 470 : 680);
    pool.addColorStop(0, "rgba(250, 204, 21, 0.2)");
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
  ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.55)" : "rgba(17, 24, 39, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Exaggerated Satirical Caricature Rig (Bold Ink + Sharp Expressions!)
// ---------------------------------------------------------------------------

function solveSatireElbow(sx, sy, hx, hy, bendDir = 1) {
  const mx = (sx + hx) * 0.5;
  const my = (sy + hy) * 0.5;
  const dx = hx - sx;
  const dy = hy - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const bend = clamp((92 - dist) * 0.38, 6, 26);
  return { x: mx + (-dy / dist) * bend * bendDir, y: my + (dx / dist) * bend * bendDir };
}

/**
 * Draws a bold black-inked editorial caricature character and returns world anchors
 * `{ frontHand, backHand, headTop, eyeCenter, chest }`.
 *
 * charCfg:
 *   shirt, tie, collar, skin, hair, hairStyle ("pompadour" | "messy" | "bald_shine" | "bob" | "parted"),
 *   nose ("hooked" | "round" | "long" | "button"), glasses, eyeBags, suit, accent
 *
 * opts:
 *   mood: "smug" | "deadpan" | "side_eye" | "fake_smile" | "rage" | "nervous" | "jaw_drop" | "eyeroll" | "happy"
 *   pose: "idle" | "smug_point" | "facepalm" | "shrug" | "mic_drop" | "flex" | "side_lean" | "offer" | "receive" | "hold" | "phone" | "slump" | "celebrate"
 *   reaction: "vein" | "dots" | "sweat_flood" | "smoke_ears" | "question_rain" | "spark_fake" | "dollar"
 */
export function drawSatireCharacter(ctx, charCfg, opts = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    facing = 1,
    mood = "smug",
    pose = "idle",
    speaking = false,
    lookAt = null,
    reaction = null,
    t = 0,
  } = opts;

  const INK = SATIRE_COLORS.ink;
  const bob =
    pose === "slump"
      ? Math.sin(t * 1.6) * 1.5 + 20
      : pose === "rage" || mood === "rage"
        ? Math.sin(t * 24) * 2.4
        : Math.sin(t * 3.0 + x * 0.01) * 2.8;

  let tilt = Math.sin(t * 1.5) * 0.018;
  if (pose === "smug_point" || pose === "flex") tilt = -0.09; // arrogant chest-out lean back!
  else if (pose === "side_lean" || pose === "offer") tilt = 0.14;
  else if (pose === "slump") tilt = -0.18;
  else if (pose === "facepalm") tilt = 0.09;
  else if (pose === "celebrate") tilt = Math.sin(t * 6) * 0.05;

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
    gazeX = clamp((ldx / d) * 4.2, -4, 4.5);
    gazeY = clamp((ldy / d) * 3.4, -3.5, 3.5);
  }

  let backHand = [-40, 38];
  let frontHand = [44, 38];
  if (pose === "smug_point") {
    backHand = [-44, 42]; // hand on hip!
    frontHand = [86, -42 + Math.sin(t * 5) * 5];
  } else if (pose === "facepalm") {
    backHand = [-34, 48];
    frontHand = [12, -56]; // palm literally slapping forehead!
  } else if (pose === "shrug") {
    backHand = [-68, 4 + Math.sin(t * 4) * 4];
    frontHand = [72, 4 + Math.sin(t * 4) * 4];
  } else if (pose === "mic_drop") {
    backHand = [-42, 44];
    frontHand = [82, -16];
  } else if (pose === "flex") {
    backHand = [-58, -18];
    frontHand = [64, -20];
  } else if (pose === "side_lean") {
    backHand = [-36, 46];
    frontHand = [76, 16];
  } else if (pose === "offer") {
    backHand = [-30, 44];
    frontHand = [86, 6];
  } else if (pose === "receive" || pose === "hold") {
    backHand = [48, 28];
    frontHand = [70, 18];
  } else if (pose === "phone") {
    backHand = [-34, 48];
    frontHand = [46, -42];
  } else if (pose === "slump") {
    backHand = [-36, 56];
    frontHand = [54, 46];
  } else if (pose === "celebrate") {
    backHand = [-62, -58 + Math.sin(t * 7) * 7];
    frontHand = [64, -58 + Math.cos(t * 7) * 7];
  }

  const toWorld = (lx, ly) => {
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos + bob;
    return { x: x + rx * scale * facing, y: y + ry * scale };
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  // ---- Legs (bold inked legs with comic shoes) ----
  ctx.strokeStyle = INK;
  ctx.lineWidth = 17;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (pose === "slump") {
    ctx.beginPath();
    ctx.moveTo(-14, 72 + bob * 0.5);
    ctx.lineTo(28, 86 + bob * 0.5);
    ctx.lineTo(36, 134);
    ctx.moveTo(14, 72 + bob * 0.5);
    ctx.lineTo(54, 88 + bob * 0.5);
    ctx.lineTo(62, 134);
    ctx.stroke();
    ctx.fillStyle = charCfg.accent || SATIRE_COLORS.yellow;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(44, 137, 17, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(70, 137, 17, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-17, 74 + bob * 0.4);
    ctx.lineTo(-22, 134);
    ctx.moveTo(17, 74 + bob * 0.4);
    ctx.lineTo(22, 134);
    ctx.stroke();

    ctx.fillStyle = charCfg.accent || SATIRE_COLORS.yellow;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-16, 137, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(28, 137, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // ---- Upper Body ----
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(tilt);

  // Back arm (black ink outline + shirt fill!)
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

  // Torso (bold comic outline)
  ctx.fillStyle = charCfg.shirt;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.roundRect(-43, -6, 86, 88, [22, 22, 14, 14]);
  ctx.fill();
  ctx.stroke();

  // Optional sharp suit lapels + oversized red/yellow satirical tie!
  if (charCfg.suit) {
    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(0, 40);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Big bold tie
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
    ctx.fillStyle = charCfg.collar || SATIRE_COLORS.ivory;
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.lineTo(0, 18);
    ctx.lineTo(16, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (charCfg.tie) {
      // Crooked overworked office tie!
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

  // ---- Exaggerated Caricature Head ----
  ctx.save();
  ctx.translate(gazeX * 0.35, gazeY * 0.25);

  // Back hair for bob
  if (charCfg.hairStyle === "bob") {
    ctx.fillStyle = charCfg.hair;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.roundRect(-52, -100, 104, 92, [44, 44, 20, 20]);
    ctx.fill();
    ctx.stroke();
  }

  // Prominent caricature ears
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

  // Slightly exaggerated expressive head shape (taller caricature oval)
  ctx.fillStyle = charCfg.skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -62, 43, 49, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Satirical Hairstyles!
  ctx.fillStyle = charCfg.hair;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  if (charCfg.hairStyle === "pompadour") {
    // Slick arrogant boss/guru quiff wave!
    ctx.beginPath();
    ctx.moveTo(-42, -74);
    ctx.quadraticCurveTo(-48, -124, 6, -120);
    ctx.quadraticCurveTo(54, -118, 48, -86);
    ctx.quadraticCurveTo(22, -78, -4, -84);
    ctx.quadraticCurveTo(-28, -88, -42, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glossy hair gel streak!
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -108);
    ctx.quadraticCurveTo(8, -112, 26, -100);
    ctx.stroke();
  } else if (charCfg.hairStyle === "messy") {
    // Spiky stressed deadline hair!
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

  // ---- Exaggerated Caricature Eyes (white sclera + sharp eyelids!) ----
  const eyeY = -62;
  const lx = -13;
  const rx = 19;
  const blink = ((t + (charCfg.glasses ? 0.5 : 1.9)) % 3.9) > 3.78;

  // Optional heavy dark OT eye bags!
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

  const drawComicEye = (ex, ey, r) => {
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pupil
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + gazeX, ey + gazeY, mood === "jaw_drop" ? 2.8 : 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Heavy cynical half-closed upper eyelid for deadpan / side_eye / smug!
    if (mood === "deadpan" || mood === "side_eye" || mood === "smug") {
      ctx.fillStyle = charCfg.skin;
      ctx.beginPath();
      ctx.arc(ex, ey, r + 1, Math.PI, Math.PI * 2);
      ctx.lineTo(ex + r + 1, ey - (mood === "smug" ? 2 : -1));
      ctx.lineTo(ex - r - 1, ey - (mood === "smug" ? 2 : -1));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - r - 1, ey - (mood === "smug" ? 2 : -1));
      ctx.lineTo(ex + r + 1, ey - (mood === "smug" ? 2 : -1));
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
    const rE = mood === "jaw_drop" || mood === "rage" ? 11.5 : 9.5;
    drawComicEye(lx, eyeY, rE);
    drawComicEye(rx, eyeY, rE);
  }

  // Asymmetric Satirical Eyebrows (HUGE personality!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (mood === "smug" || mood === "side_eye") {
    // Classic cocked sarcastic eyebrow!
    ctx.moveTo(lx - 11, eyeY - 12);
    ctx.lineTo(lx + 8, eyeY - 14);
    ctx.moveTo(rx - 8, eyeY - 19);
    ctx.quadraticCurveTo(rx + 2, eyeY - 25, rx + 11, eyeY - 15);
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

  // Optional thick comic glasses
  if (charCfg.glasses) {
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

  // Distinctive Caricature Nose!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (charCfg.nose === "long") {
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

  // Exaggerated Satirical Mouth!
  const talkOpen = speaking ? Math.max(0, Math.sin(t * 17) * 0.5 + 0.5) * 8 : 0;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  if (mood === "smug") {
    // Cocky crooked smirk!
    ctx.beginPath();
    ctx.moveTo(-10, -32);
    ctx.quadraticCurveTo(6, -30, 18, -39);
    ctx.stroke();
    if (speaking && talkOpen > 2.5) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(6, -33, 9, talkOpen * 0.65, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (mood === "fake_smile" || mood === "happy") {
    // Giant gleaming toothy sales/guru grin!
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
    // Completely flat unimpressed line
    ctx.beginPath();
    ctx.moveTo(-11, -31);
    ctx.lineTo(13, -32);
    ctx.stroke();
  } else if (mood === "nervous") {
    // Zig-zag clenched nervous teeth!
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
    ctx.ellipse(3, -31, 11, 12 + talkOpen * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore(); // end head

  // Front arm (bold ink outline + shirt fill; drawn OVER face when facepalming!)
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

  ctx.restore();
  ctx.restore();

  const anchors = {
    frontHand: toWorld(frontHand[0], frontHand[1]),
    backHand: toWorld(backHand[0], backHand[1]),
    headTop: toWorld(0, -118),
    eyeCenter: toWorld(4, -62),
    chest: toWorld(0, 26),
  };

  if (reaction) {
    drawSatireReaction(ctx, reaction, anchors.headTop.x + facing * 48 * scale, anchors.headTop.y + 12 * scale, {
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
    // Classic red anime/comic throbbing anger vein!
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
    // Deadpan "..." speechless bubble!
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
      const p = (t * 1.6 + i * 0.33) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = "#38BDF8";
      ctx.strokeStyle = SATIRE_COLORS.ink;
      ctx.lineWidth = 2;
      const dx = (i - 1) * 14;
      const dy = -12 + p * 34;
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
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Satirical Props, Stamps & Jagged Comic Bubbles
// ---------------------------------------------------------------------------

/**
 * Draws bold black-inked satirical props with comic offset shadows.
 * Kinds: "fake_chart" | "megaphone" | "empty_wallet" | "laptop_fire" | "deadline_bomb"
 *      | "golden_mic" | "coffee_iv" | "clock_midnight" | "sofa" | "desk" | "phone_buzz"
 */
export function drawSatireProp(ctx, kind, x, y, opts = {}) {
  const { scale = 1, t = 0, label = "", progress = 1, flip = 1 } = opts;
  const INK = SATIRE_COLORS.ink;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);

  if (kind === "fake_chart") {
    // Hard offset shadow
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-114 + 8, -82 + 8, 228, 164, 12);
    ctx.fill();

    // Easel legs
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-64, 80);
    ctx.lineTo(-82, 146);
    ctx.moveTo(64, 80);
    ctx.lineTo(82, 146);
    ctx.stroke();

    // Board body
    ctx.fillStyle = SATIRE_COLORS.ivory;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-114, -82, 228, 164, 12);
    ctx.fill();
    ctx.stroke();

    // Top yellow header tape
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.fillRect(-112, -80, 224, 34);
    ctx.fillStyle = INK;
    ctx.font = `900 17px ${SATIRE_FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label || "DOANH THU X100!", 0, -62);

    // Wild rocket arrow bursting RIGHT OUT OF THE BOARD!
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
    ctx.fillStyle = SATIRE_COLORS.red;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    // Handle
    ctx.fillStyle = INK;
    ctx.fillRect(-14, 6, 10, 26);
    // Cone
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(28, -28);
    ctx.lineTo(28, 22);
    ctx.lineTo(-24, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Loud comic sound waves!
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
    // Classic Vietnamese satire: opened empty wallet with a buzzing fly coming out!
    ctx.fillStyle = "#7C4A26";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-38, -20, 76, 46, 8);
    ctx.fill();
    ctx.stroke();
    // Open dark empty interior
    ctx.fillStyle = "#2A180D";
    ctx.beginPath();
    ctx.moveTo(-34, -20);
    ctx.lineTo(0, -34);
    ctx.lineTo(34, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tiny buzzing fly looping out of the wallet!
    const fx = Math.sin(t * 4.5) * 28;
    const fy = -54 - Math.cos(t * 6.5) * 14;
    ctx.strokeStyle = "rgba(17,24,39,0.35)";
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
    // Overworked laptop literally on fire!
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
    // Keyboard base
    ctx.fillStyle = "#94A3B8";
    ctx.beginPath();
    ctx.roundRect(-70, 24, 140, 12, 5);
    ctx.fill();
    ctx.stroke();
    // Animated comic flames leaping from screen!
    for (let f = -1; f <= 1; f++) {
      const fh = 32 + Math.sin(t * 14 + f * 1.8) * 10;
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
    // Comic round bomb with sparkling fuse!
    const pulse = 1 + Math.sin(t * 12) * 0.05;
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
    // Fuse & spark
    ctx.strokeStyle = "#D4A373";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(14, -46, 28, -40);
    ctx.stroke();
    ctx.fillStyle = SATIRE_COLORS.yellow;
    ctx.beginPath();
    ctx.arc(28, -40, 8 + Math.sin(t * 22) * 3, 0, Math.PI * 2);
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
    ctx.rotate(Math.sin(t * 26) * 0.1);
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

/**
 * Heavy editorial red rubber stamp slamming down with spring impact!
 */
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

/**
 * Bold hard-shadowed comic speech bubble (normal | shout | sarcasm).
 */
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

  // Hard black comic offset shadow!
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

  // Sharp comic tail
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
// 4. Punchy Comic Header & Elevated Satirical Karaoke Captions (No Badge / Rail)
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

function resolveSatireWord(t, cue, words) {
  const weights = words.map((w) => {
    if (isDashSep(w)) return 0.2;
    if (isMathOp(w)) return 3.2;
    let wt = Math.max(2.2, w.replace(/[.,!?;:—–"“”]/g, "").length * 0.9 + 1.4);
    if (/\.{2,}/.test(w)) wt += 4.0;
    else if (/[.,;:]/.test(w)) wt += 2.5;
    if (/[!?—]/.test(w)) wt += 3.8;
    return wt;
  });
  const totalW = weights.reduce((a, b) => a + b, 0);
  const cueDur = Math.max(0.2, cue.end - cue.start);
  const target = (clamp(t - cue.start, 0, cueDur) / cueDur) * totalW;
  let acc = 0;
  let chosen = 0;
  let localP = 0;
  for (let i = 0; i < words.length; i++) {
    const nextAcc = acc + weights[i];
    if (target <= nextAcc || i === words.length - 1) {
      chosen = i;
      localP = clamp((target - acc) / Math.max(0.01, weights[i]), 0, 1);
      break;
    }
    acc = nextAcc;
  }
  if (isDashSep(words[chosen])) {
    if (chosen + 1 < words.length && !isDashSep(words[chosen + 1])) chosen++;
    else if (chosen > 0) chosen--;
  }
  return { activeIdx: chosen, localP };
}

/**
 * High-contrast comic-roast elevated word-by-word karaoke captions:
 * - Zero speaker tag, zero bottom rail, safe at H - 430 on 9:16
 * - Thick yellow comic border + hard red offset comic drop shadow
 * - Active spoken word pops with slight comic tilt in Acid Yellow (or Roast Red on !/?/numbers)
 */
export function drawSatireWordCaptions(st, t, cues) {
  if (typeof window !== "undefined" && window.location && window.location.search.includes("nocap=1")) return;
  const active = cues.find((c) => t >= c.start && t < c.end);
  if (!active) return;

  const words = String(active.text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const { ctx, W, H, safe, isPortrait } = st;
  const enter = Easing.easeOutCubic(clamp((t - active.start) / 0.12, 0, 1));
  const exit = Easing.easeOutCubic(clamp((active.end - t) / 0.1, 0, 1));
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

  // Hard satirical red offset shadow behind dark ink box!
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
