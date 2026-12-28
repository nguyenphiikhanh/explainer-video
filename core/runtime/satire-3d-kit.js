/**
 * explainer-video · core/runtime/satire-3d-kit.js
 * Three.js 3D Vinyl-Toy & Cel-Inked Satirical Caricature Engine for `vn-cakhia-3d`.
 *
 * Pure deterministic Three.js (r170 vendored at /docs/vendor/three.module.js) + 2D Comic Overlay:
 * - ACESFilmicToneMapping + Procedural PMREM Softbox IBL + PCFSoftShadowMap real cast shadows
 * - Inverted-hull comic ink outlines (`BackSide` contour shells) for editorial-cartoon punch in 3D
 * - Articulated 3D caricature characters (Hùng & Tú rigs) with 3D gaze tracking, eyelids, eyebrows,
 *   mouths, hairstyles, glasses, eye bags, 13 poses, and live 3D/2D hand & head anchors
 * - Full 3D satirical prop library: rocket fake_chart, megaphone, fly-out empty_wallet, desk,
 *   flaming laptop_fire (with live flicker light), deadline_bomb, golden_mic, sofa, phone_buzz,
 *   clock_midnight, plus 3D floating comic reactions
 * - Seamless re-export of 2D comic UI helpers from satire-kit.js (backdrop, stamps, bubbles, captions)
 */

import * as THREE from "/docs/vendor/three.module.js";
import { clamp, lerp, spring, Easing, noise2D } from "./motion.js";
import {
  SATIRE_FONTS,
  SATIRE_COLORS,
  drawSatireBackdrop,
  drawSatireStamp,
  drawComicBubble,
  drawSatireHeader,
  drawSatireWordCaptions,
} from "./satire-kit.js";

export {
  THREE,
  SATIRE_FONTS,
  SATIRE_COLORS,
  drawSatireBackdrop,
  drawSatireStamp,
  drawComicBubble,
  drawSatireHeader,
  drawSatireWordCaptions,
};

// ---------------------------------------------------------------------------
// 1. Material, Ink-Outline & Procedural CanvasTexture Helpers
// ---------------------------------------------------------------------------

const INK_HEX = 0x111827;
const _inkBackMat = new THREE.MeshBasicMaterial({
  color: INK_HEX,
  side: THREE.BackSide,
});
const _inkLineMat = new THREE.LineBasicMaterial({ color: INK_HEX });

/**
 * Adds a crisp Spider-Verse / comic-vinyl black ink silhouette outline via inverted-hull BackSide mesh.
 */
export function addInkOutline(mesh, thickness = 0.055) {
  const outline = new THREE.Mesh(mesh.geometry, _inkBackMat);
  outline.scale.setScalar(1 + thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

/**
 * Adds clean comic ink wireframe edges for boxy props (desks, easel frames, laptops).
 */
export function addInkEdges(mesh, thresholdAngle = 28) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
  const lines = new THREE.LineSegments(edges, _inkLineMat);
  lines.scale.setScalar(1.003);
  mesh.add(lines);
  return lines;
}

function makeVinylMat(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.42,
    metalness: opts.metalness ?? 0.04,
    clearcoat: opts.clearcoat ?? 0.18,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.35,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh && child.material !== _inkBackMat) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildProceduralStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x283244);

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff8ea, side: THREE.DoubleSide })
  );
  overhead.position.set(4, 14, 6);
  overhead.lookAt(0, 0, 0);
  envScene.add(overhead);

  const warmSide = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
  );
  warmSide.position.set(14, 5, 4);
  warmSide.lookAt(0, 0, 0);
  envScene.add(warmSide);

  const coolRim = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({ color: 0x99f6e4, side: THREE.DoubleSide })
  );
  coolRim.position.set(-14, 6, -8);
  coolRim.lookAt(0, 0, 0);
  envScene.add(coolRim);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: 0xd6c7a9, side: THREE.DoubleSide })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -6;
  envScene.add(ground);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

// ---------------------------------------------------------------------------
// 2. Deterministic Three.js Satire Diorama World
// ---------------------------------------------------------------------------

/**
 * Creates a transparent-alpha, soft-shadow Three.js studio synced to `ExplainerStage`.
 * Composites directly onto `stage.canvas` via `world.renderToStage(st)` so halftone newsprint,
 * hazard tape, comic bubbles, rubber stamps, and karaoke captions blend seamlessly!
 */
export function createSatire3DWorld(stage, opts = {}) {
  const glCanvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(stage.W, stage.H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = buildProceduralStudioEnv(renderer);

  const camera = new THREE.PerspectiveCamera(opts.fov || 36, stage.W / stage.H, 0.1, 120);
  camera.position.set(0, 3.0, 9.6);
  camera.lookAt(0, 1.5, 0);

  // Studio 3-point theatrical rig
  const hemi = new THREE.HemisphereLight(0xfffdf5, 0xcab898, 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff7e6, 2.35);
  key.position.set(5.5, 11.0, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 36;
  key.shadow.camera.left = -7.5;
  key.shadow.camera.right = 7.5;
  key.shadow.camera.top = 7.5;
  key.shadow.camera.bottom = -7.5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x99f6e4, 0.95);
  rim.position.set(-6.5, 5.5, -6.0);
  scene.add(rim);

  const accentLight = new THREE.PointLight(0xfacc15, 0.0, 18);
  accentLight.position.set(0, 4.5, 2.0);
  scene.add(accentLight);

  let lastW = stage.W;
  let lastH = stage.H;

  function setLightingMode(dark = false) {
    if (dark) {
      renderer.toneMappingExposure = 1.18;
      hemi.color.setHex(0x64748b);
      hemi.groundColor.setHex(0x0b0e18);
      hemi.intensity = 0.72;
      key.color.setHex(0xfef08a);
      key.intensity = 2.65;
      key.position.set(3.5, 11.5, 6.2);
      rim.color.setHex(0xef4444);
      rim.intensity = 1.85;
      rim.position.set(-6.0, 5.2, -5.0);
      accentLight.color.setHex(0x38bdf8);
      accentLight.intensity = 2.2;
      accentLight.position.set(5.0, 3.8, -3.5);
    } else {
      renderer.toneMappingExposure = 1.08;
      hemi.color.setHex(0xfffdf7);
      hemi.groundColor.setHex(0xc8b594);
      hemi.intensity = 1.08;
      key.color.setHex(0xfff7e6);
      key.intensity = 2.3;
      key.position.set(5.5, 11.0, 7.5);
      rim.color.setHex(0x99f6e4);
      rim.intensity = 0.9;
      rim.position.set(-6.5, 5.5, -6.0);
      accentLight.color.setHex(0xfacc15);
      accentLight.intensity = 0.45;
      accentLight.position.set(-4.5, 4.0, 4.5);
    }
  }

  function setCamera(camOpts = {}) {
    const {
      pos = [0, 3.0, 9.6],
      target = [0, 1.5, 0],
      fov = 36,
      roll = 0,
      shake = 0,
      t = 0,
      seed = 888,
    } = camOpts;

    const sx = shake > 0 ? noise2D(t * 21.3, 1.7, seed) * shake : 0;
    const sy = shake > 0 ? noise2D(3.9, t * 23.1, seed + 7) * shake : 0;

    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(target[0] + sx * 0.35, target[1] + sy * 0.35, target[2]);
    camera.updateMatrixWorld(true);
  }

  function syncSize(st) {
    if (st.W !== lastW || st.H !== lastH) {
      lastW = st.W;
      lastH = st.H;
      renderer.setSize(st.W, st.H, false);
      camera.aspect = st.W / st.H;
      camera.updateProjectionMatrix();
    }
  }

  function renderToStage(st) {
    syncSize(st);
    renderer.render(scene, camera);
    st.ctx.drawImage(glCanvas, 0, 0, st.W, st.H);
  }

  function project(st, vec3) {
    syncSize(st);
    const v = vec3.clone().project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * st.W,
      y: (-v.y * 0.5 + 0.5) * st.H,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  setLightingMode(false);

  return {
    THREE,
    renderer,
    scene,
    camera,
    lights: { hemi, key, rim, accentLight },
    setLightingMode,
    setCamera,
    renderToStage,
    project,
  };
}

// ---------------------------------------------------------------------------
// 3. 3D Diorama Stage Plinths (Office | Dark Roast Stage | Midnight Couch Room)
// ---------------------------------------------------------------------------

function makePosterTexture(title, sub, accentHex) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#FFFDF7";
  g.fillRect(0, 0, 256, 320);
  g.strokeStyle = "#111827";
  g.lineWidth = 14;
  g.strokeRect(7, 7, 242, 306);
  g.fillStyle = accentHex;
  g.fillRect(22, 24, 212, 76);
  g.fillStyle = "#111827";
  g.font = "900 34px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(title, 128, 64);
  // Upward fake zigzag line
  g.strokeStyle = "#EF4444";
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(36, 250);
  g.lineTo(92, 214);
  g.lineTo(138, 226);
  g.lineTo(212, 136);
  g.stroke();
  g.fillStyle = "#475569";
  g.font = "800 22px monospace";
  g.fillText(sub, 128, 286);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a tactile 3D diorama plinth with floor, rim, and themed architectural accents.
 * kind: "office" | "stage_dark" | "couch_room"
 */
export function createSatire3DDiorama(kind = "office") {
  const group = new THREE.Group();
  let hazardRing = null;
  let wallClock = null;

  if (kind === "stage_dark") {
    // Circular dark spotlight roast podium with rotating acid-yellow hazard chevrons!
    const topDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(4.35, 4.55, 0.34, 48),
      makeVinylMat("#1B1F30", { roughness: 0.55, metalness: 0.15 })
    );
    topDeck.position.y = -0.17;
    topDeck.receiveShadow = true;
    group.add(topDeck);

    const glowRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.36, 0.085, 16, 64),
      new THREE.MeshStandardMaterial({
        color: "#FACC15",
        emissive: "#FACC15",
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    glowRim.rotation.x = Math.PI / 2;
    glowRim.position.y = 0.01;
    group.add(glowRim);

    // Subtle concentric stage grid ring
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 2.66, 48),
      new THREE.MeshBasicMaterial({ color: "#FACC15", transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.008;
    group.add(innerRing);

    // Hazard tick markers around the rim
    hazardRing = new THREE.Group();
    const tickGeo = new THREE.BoxGeometry(0.46, 0.06, 0.18);
    const tickMat = new THREE.MeshStandardMaterial({ color: "#FACC15", emissive: "#CA8A04", emissiveIntensity: 0.25 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(Math.cos(a) * 4.55, -0.16, Math.sin(a) * 4.55);
      tick.rotation.y = -a + Math.PI / 2;
      hazardRing.add(tick);
    }
    group.add(hazardRing);

    // Twin subtle theatrical truss columns far back
    const trussMat = makeVinylMat("#0F172A", { roughness: 0.4, metalness: 0.45 });
    for (const sx of [-3.5, 3.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.6, 12), trussMat);
      col.position.set(sx, 2.3, -2.6);
      group.add(col);
      const lamp = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.45, 16),
        makeVinylMat("#111827", { metalness: 0.5, roughness: 0.3 })
      );
      lamp.position.set(sx * 0.92, 4.3, -2.3);
      lamp.rotation.z = sx > 0 ? 0.45 : -0.45;
      lamp.rotation.x = 0.35;
      group.add(lamp);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshBasicMaterial({ color: sx < 0 ? "#FACC15" : "#EF4444" })
      );
      bulb.position.set(sx * 0.87, 4.12, -2.14);
      group.add(bulb);
    }
  } else {
    // Daylight editorial cartoon diorama plinth (office | couch_room)
    const floorMat = makeVinylMat(kind === "couch_room" ? "#DFCFAF" : "#E5D7B8", { roughness: 0.78 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.34, 5.2), floorMat);
    plinth.position.set(0, -0.17, 0);
    plinth.receiveShadow = true;
    addInkEdges(plinth);
    group.add(plinth);

    // Thick ink diorama trim band around plinth bottom
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(8.3, 0.11, 5.3),
      makeVinylMat("#111827", { roughness: 0.6 })
    );
    trim.position.set(0, -0.32, 0);
    group.add(trim);

    // Low warm wall backdrop panel for genuine 3D diorama staging
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 3.5, 0.22),
      makeVinylMat(kind === "couch_room" ? "#EFE5CE" : "#F3EBD8", { roughness: 0.86 })
    );
    wall.position.set(0, 1.75, -2.52);
    wall.receiveShadow = true;
    addInkEdges(wall);
    group.add(wall);

    // Crisp dark ink baseboard
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(8.24, 0.16, 0.26),
      makeVinylMat("#1E293B", { roughness: 0.6 })
    );
    baseboard.position.set(0, 0.08, -2.48);
    group.add(baseboard);

    if (kind === "office") {
      // Slightly crooked satirical "KPI X10" framed wall poster on far left
      const posterTex = makePosterTexture("KPI X10!", "HUSTLE 24/7", "#FACC15");
      const poster = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.42, 0.06),
        [
          makeVinylMat("#111827"),
          makeVinylMat("#111827"),
          makeVinylMat("#111827"),
          makeVinylMat("#111827"),
          new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.5 }),
          makeVinylMat("#111827"),
        ]
      );
      poster.position.set(-2.95, 2.38, -2.37);
      poster.rotation.z = -0.06;
      poster.castShadow = true;
      group.add(poster);

      // Cute 3D office potted plant on far right corner for depth
      const plantGroup = new THREE.Group();
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.21, 0.42, 16),
        makeVinylMat("#F97316", { roughness: 0.55 })
      );
      pot.position.y = 0.21;
      addInkOutline(pot, 0.06);
      plantGroup.add(pot);
      const leafMat = makeVinylMat("#0D9488", { roughness: 0.48 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const leaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), leafMat);
        leaf.position.set(Math.cos(a) * 0.14, 0.6, Math.sin(a) * 0.14);
        leaf.rotation.z = -Math.cos(a) * 0.42;
        leaf.rotation.x = Math.sin(a) * 0.42;
        addInkOutline(leaf, 0.07);
        plantGroup.add(leaf);
      }
      plantGroup.position.set(3.25, 0, -1.78);
      enableShadows(plantGroup, true, true);
      group.add(plantGroup);
    } else if (kind === "couch_room") {
      // Woven teal comic floor rug
      const rug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.35, 2.35, 0.04, 36),
        makeVinylMat("#0D9488", { roughness: 0.92 })
      );
      rug.scale.set(1.25, 1, 0.72);
      rug.position.set(0.1, 0.02, 0.35);
      rug.receiveShadow = true;
      group.add(rug);

      const rugBorder = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.03, 10, 48),
        makeVinylMat("#111827")
      );
      rugBorder.rotation.x = Math.PI / 2;
      rugBorder.scale.set(1.25, 0.72, 1);
      rugBorder.position.set(0.1, 0.045, 0.35);
      group.add(rugBorder);

      // Wall clock ticking right at 23:59 centered cleanly on the back wall between characters!
      wallClock = createSatire3DProp("clock_midnight");
      wallClock.group.position.set(0.32, 2.62, -2.35);
      wallClock.group.scale.setScalar(1.18);
      group.add(wallClock.group);
    }
  }

  return {
    group,
    update(t) {
      if (hazardRing) {
        hazardRing.rotation.y = t * 0.18;
      }
      if (wallClock) {
        wallClock.update(t);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Sculpted 3D Articulated Satirical Caricature Rig
// ---------------------------------------------------------------------------

function makeComicEye(skinMat) {
  const eyeRoot = new THREE.Group();

  // White sclera
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 20, 16),
    makeVinylMat("#FFFFFF", { roughness: 0.15, clearcoat: 0.65 })
  );
  addInkOutline(sclera, 0.09);
  eyeRoot.add(sclera);

  // Pupil pivot (rotates around eyeball center for genuine 3D gaze!)
  const pupilPivot = new THREE.Group();
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 14, 12),
    makeVinylMat("#0B0F19", { roughness: 0.1, clearcoat: 0.8 })
  );
  pupil.position.set(0, 0, 0.095);
  pupilPivot.add(pupil);

  // Specular cartoon catchlight
  const glint = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 10),
    new THREE.MeshBasicMaterial({ color: "#FFFFFF" })
  );
  glint.position.set(0.022, 0.024, 0.135);
  pupilPivot.add(glint);
  eyeRoot.add(pupilPivot);

  // Cynical upper eyelid hemisphere (rotates forward to half-close for smug / deadpan / blink!)
  const eyelidPivot = new THREE.Group();
  const lidMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    skinMat
  );
  // Dark comic lash rim along eyelid bottom
  const lidRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.126, 0.015, 8, 22),
    makeVinylMat("#111827", { roughness: 0.5 })
  );
  lidRim.rotation.x = Math.PI / 2;
  lidRim.position.y = -0.012;
  lidMesh.add(lidRim);
  eyelidPivot.add(lidMesh);
  eyeRoot.add(eyelidPivot);

  return { eyeRoot, sclera, pupilPivot, pupil, eyelidPivot };
}

function makeComicArm(shirtMat, skinMat) {
  const shoulder = new THREE.Group();
  const upperLen = 0.42;
  const foreLen = 0.40;

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), shirtMat);
  shoulder.add(shoulderCap);

  const upperMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.102, upperLen, 14), shirtMat);
  upperMesh.position.y = -upperLen * 0.5;
  addInkOutline(upperMesh, 0.06);
  shoulder.add(upperMesh);

  const elbow = new THREE.Group();
  elbow.position.y = -upperLen;
  shoulder.add(elbow);

  const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 14, 12), shirtMat);
  elbow.add(elbowCap);

  const foreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.092, foreLen, 14), shirtMat);
  foreMesh.position.y = -foreLen * 0.5;
  addInkOutline(foreMesh, 0.06);
  elbow.add(foreMesh);

  const handAnchor = new THREE.Group();
  handAnchor.position.y = -foreLen - 0.05;
  elbow.add(handAnchor);

  // Sculpted vinyl cartoon hand (palm + thumb nub)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  palm.scale.set(1.0, 1.08, 0.88);
  addInkOutline(palm, 0.07);
  handAnchor.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.075, 6, 10), skinMat);
  thumb.position.set(0.095, 0.02, 0.045);
  thumb.rotation.z = -0.65;
  addInkOutline(thumb, 0.08);
  handAnchor.add(thumb);

  return { shoulder, elbow, handAnchor };
}

function makeComicLeg(pantsMat, shoeMat) {
  const hip = new THREE.Group();
  const thighLen = 0.46;
  const shinLen = 0.42;

  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), pantsMat);
  hip.add(hipCap);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.112, thighLen, 14), pantsMat);
  thigh.position.y = -thighLen * 0.5;
  addInkOutline(thigh, 0.055);
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -thighLen;
  hip.add(knee);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12), pantsMat);
  knee.add(kneeCap);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.098, shinLen, 14), pantsMat);
  shin.position.y = -shinLen * 0.5;
  addInkOutline(shin, 0.055);
  knee.add(shin);

  const foot = new THREE.Group();
  foot.position.set(0, -shinLen - 0.05, 0.08);
  knee.add(foot);

  // Chunky vinyl comic sneaker
  const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.2, 8, 14), shoeMat);
  shoe.rotation.x = Math.PI / 2;
  shoe.scale.set(1.0, 1.0, 0.78);
  addInkOutline(shoe, 0.068);
  foot.add(shoe);

  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.045, 0.42),
    makeVinylMat("#FFFDF7", { roughness: 0.6 })
  );
  sole.position.set(0, -0.075, 0);
  foot.add(sole);

  return { hip, knee, foot };
}

/**
 * Builds a complete sculpted 3D satirical caricature character (`createSatire3DCharacter`).
 * Supports the exact `charCfg`, `mood`, `pose`, and `reaction` vocabulary of `vn-cakhia-shorts`!
 */
export function createSatire3DCharacter(charCfg = {}) {
  const cfg = {
    shirt: "#1E293B",
    suit: false,
    collar: SATIRE_COLORS.ivory,
    tie: null,
    skin: "#F2CCA8",
    hair: "#111827",
    hairStyle: "parted",
    nose: "round",
    glasses: false,
    eyeBags: false,
    accent: SATIRE_COLORS.yellow,
    ...charCfg,
  };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.02;
  root.add(bodyPivot);

  const shirtMat = makeVinylMat(cfg.shirt, { roughness: 0.48 });
  const pantsMat = makeVinylMat("#111827", { roughness: 0.58 });
  const skinMat = makeVinylMat(cfg.skin, { roughness: 0.42, clearcoat: 0.14 });
  const hairMat = makeVinylMat(cfg.hair, { roughness: 0.25, clearcoat: 0.55 });
  const shoeMat = makeVinylMat(cfg.accent, { roughness: 0.36, clearcoat: 0.25 });
  const ivoryMat = makeVinylMat(SATIRE_COLORS.ivory, { roughness: 0.4 });
  const inkMat = makeVinylMat("#111827", { roughness: 0.5 });

  // ---- Articulated Legs ----
  const leftLeg = makeComicLeg(pantsMat, shoeMat);
  leftLeg.hip.position.set(-0.22, 1.04, 0);
  root.add(leftLeg.hip);

  const rightLeg = makeComicLeg(pantsMat, shoeMat);
  rightLeg.hip.position.set(0.22, 1.04, 0);
  root.add(rightLeg.hip);

  // ---- Upper Body Pivot (for smug lean, slump, facepalm droop, rage shake) ----
  const torsoPivot = new THREE.Group();
  bodyPivot.add(torsoPivot);

  // Rounded stylized suit / shirt torso
  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.41, 0.42, 12, 20), shirtMat);
  torsoMesh.position.y = 0.44;
  torsoMesh.scale.set(1.06, 1.0, 0.72);
  addInkOutline(torsoMesh, 0.055);
  torsoPivot.add(torsoMesh);

  // Suit Shirt V-Front, Lapels & Oversized Satirical 3D Tie!
  if (cfg.suit) {
    const vShirt = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 4), ivoryMat);
    vShirt.rotation.x = Math.PI;
    vShirt.rotation.y = Math.PI / 4;
    vShirt.scale.set(1.0, 1.0, 0.32);
    vShirt.position.set(0, 0.64, 0.26);
    torsoPivot.add(vShirt);

    // Sculpted suit lapels
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.06), shirtMat);
      lapel.position.set(side * 0.14, 0.65, 0.29);
      lapel.rotation.z = side * 0.32;
      addInkEdges(lapel);
      torsoPivot.add(lapel);
    }

    // Golden flashy guru pocket square
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.055, 0.04),
      makeVinylMat(cfg.accent, { roughness: 0.3, clearcoat: 0.4 })
    );
    pocket.position.set(0.23, 0.64, 0.285);
    pocket.rotation.z = -0.15;
    torsoPivot.add(pocket);
  } else {
    // Office collar V
    const collar = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.28, 4), makeVinylMat(cfg.collar, { roughness: 0.45 }));
    collar.rotation.x = Math.PI;
    collar.rotation.y = Math.PI / 4;
    collar.scale.set(1.0, 1.0, 0.3);
    collar.position.set(0, 0.75, 0.27);
    torsoPivot.add(collar);
  }

  if (cfg.tie) {
    const tieGroup = new THREE.Group();
    const tieMat = makeVinylMat(cfg.tie, { roughness: 0.36, clearcoat: 0.22 });
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.07), tieMat);
    knot.position.y = 0;
    addInkEdges(knot);
    tieGroup.add(knot);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.045, 0);
    bladeShape.lineTo(0.045, 0);
    bladeShape.lineTo(0.095, -0.44);
    bladeShape.lineTo(0, -0.56);
    bladeShape.lineTo(-0.095, -0.44);
    bladeShape.closePath();
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }),
      tieMat
    );
    blade.position.set(0, -0.04, -0.02);
    addInkOutline(blade, 0.07);
    tieGroup.add(blade);

    tieGroup.position.set(0, 0.76, 0.31);
    if (!cfg.suit) {
      // Crooked overworked office tie!
      tieGroup.rotation.z = 0.16;
    }
    torsoPivot.add(tieGroup);
  }

  // ---- Articulated Arms ----
  const leftArm = makeComicArm(shirtMat, skinMat);
  leftArm.shoulder.position.set(-0.46, 0.78, 0.02);
  torsoPivot.add(leftArm.shoulder);

  const rightArm = makeComicArm(shirtMat, skinMat);
  rightArm.shoulder.position.set(0.46, 0.78, 0.02);
  torsoPivot.add(rightArm.shoulder);

  // ---- Neck & Expressive 3D Caricature Head ----
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 16), skinMat);
  neck.position.set(0, 0.96, 0);
  addInkOutline(neck, 0.07);
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.06, 0);
  torsoPivot.add(headPivot);

  const headCenter = new THREE.Group();
  headCenter.position.y = 0.48;
  headPivot.add(headCenter);

  // Oversized caricature oval head
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.47, 28, 24), skinMat);
  cranium.scale.set(0.95, 1.08, 0.94);
  addInkOutline(cranium, 0.05);
  headCenter.add(cranium);

  // Prominent caricature 3D ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
    ear.scale.set(0.55, 1.05, 0.7);
    ear.position.set(side * 0.44, -0.02, -0.02);
    addInkOutline(ear, 0.09);
    headCenter.add(ear);
  }

  // Sculpted Satirical 3D Hairstyles (cleanly perched ABOVE forehead & eyebrows!)
  const hairGroup = new THREE.Group();
  if (cfg.hairStyle === "pompadour") {
    // Slick arrogant boss/guru pompadour wave + glossy hair gel streak!
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.475, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      hairMat
    );
    cap.scale.set(0.97, 1.05, 0.97);
    cap.position.set(0, 0.16, -0.05);
    cap.rotation.x = -0.34;
    addInkOutline(cap, 0.045);
    hairGroup.add(cap);

    // Sideburns / back hair wrap
    const backWrap = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 20, 14, Math.PI * 0.15, Math.PI * 0.7, 0.25, Math.PI * 0.52),
      hairMat
    );
    backWrap.rotation.y = Math.PI;
    backWrap.position.set(0, 0.08, -0.03);
    hairGroup.add(backWrap);

    const quiff = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 10, 18), hairMat);
    quiff.position.set(0.04, 0.52, 0.12);
    quiff.rotation.z = -1.25;
    quiff.rotation.y = 0.24;
    quiff.scale.set(1.0, 1.14, 0.9);
    addInkOutline(quiff, 0.05);
    hairGroup.add(quiff);

    const waveFront = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), hairMat);
    waveFront.position.set(0.22, 0.49, 0.22);
    waveFront.scale.set(1.16, 0.8, 0.92);
    addInkOutline(waveFront, 0.055);
    hairGroup.add(waveFront);

    // Glossy gel highlight streak!
    const shine = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.026, 0.25, 6, 10),
      new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.7 })
    );
    shine.position.set(-0.02, 0.67, 0.24);
    shine.rotation.z = -1.3;
    hairGroup.add(shine);
  } else if (cfg.hairStyle === "messy") {
    // Spiky stressed-OT messy hair perched cleanly above the eyebrows!
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.475, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.43),
      hairMat
    );
    cap.scale.set(0.97, 1.04, 0.97);
    cap.position.set(0, 0.15, -0.05);
    cap.rotation.x = -0.32;
    addInkOutline(cap, 0.045);
    hairGroup.add(cap);

    const spikes = [
      [-0.36, 0.42, 0.08, 0.72, 0.12],
      [-0.22, 0.57, 0.14, 0.35, 0.2],
      [-0.04, 0.64, 0.08, 0.08, 0.1],
      [0.16, 0.61, 0.14, -0.32, 0.18],
      [0.34, 0.47, 0.08, -0.68, 0.12],
      [-0.28, 0.51, -0.20, 0.55, -0.35],
      [0.02, 0.62, -0.24, -0.05, -0.45],
      [0.28, 0.49, -0.20, -0.52, -0.35],
      [0.06, 0.51, 0.28, -0.15, 0.48],
    ];
    for (const [sx, sy, sz, rz, rx] of spikes) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.33, 10), hairMat);
      cone.position.set(sx, sy, sz);
      cone.rotation.set(rx, 0, rz);
      addInkOutline(cone, 0.07);
      hairGroup.add(cone);
    }
  } else if (cfg.hairStyle === "bob") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.46), hairMat);
    cap.position.set(0, 0.14, -0.06);
    cap.rotation.x = -0.3;
    addInkOutline(cap, 0.05);
    hairGroup.add(cap);
  } else if (cfg.hairStyle === "bald_shine") {
    const shine = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.72 })
    );
    shine.scale.set(1.2, 0.45, 0.7);
    shine.position.set(-0.14, 0.38, 0.26);
    hairGroup.add(shine);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.475, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.43), hairMat);
    cap.position.set(0, 0.15, -0.05);
    cap.rotation.x = -0.32;
    addInkOutline(cap, 0.045);
    hairGroup.add(cap);
  }
  headCenter.add(hairGroup);

  // ---- Expressive 3D Eyes + Eyelids + Eyebrows ----
  const leftEye = makeComicEye(skinMat);
  leftEye.eyeRoot.position.set(-0.155, 0.05, 0.39);
  headCenter.add(leftEye.eyeRoot);

  const rightEye = makeComicEye(skinMat);
  rightEye.eyeRoot.position.set(0.155, 0.05, 0.39);
  headCenter.add(rightEye.eyeRoot);

  // Optional dark tired OT eye bags!
  if (cfg.eyeBags) {
    const bagMat = makeVinylMat("#475569", { roughness: 0.7 });
    for (const ex of [-0.155, 0.155]) {
      const bag = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 16, Math.PI * 0.85), bagMat);
      bag.position.set(ex, 0.02, 0.415);
      bag.rotation.z = Math.PI + 0.22;
      headCenter.add(bag);
    }
  }

  // Sculpted 3D Asymmetric Eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.032, 0.17, 6, 10);
  const leftBrow = new THREE.Mesh(browGeo, inkMat);
  leftBrow.rotation.z = Math.PI / 2;
  leftBrow.position.set(-0.155, 0.21, 0.445);
  headCenter.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, inkMat);
  rightBrow.rotation.z = Math.PI / 2;
  rightBrow.position.set(0.155, 0.21, 0.445);
  headCenter.add(rightBrow);

  // Optional 3D Thick Comic Glasses!
  if (cfg.glasses) {
    const glassesGroup = new THREE.Group();
    const frameMat = makeVinylMat("#111827", { roughness: 0.28, clearcoat: 0.5 });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: "#E0F2FE",
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    for (const gx of [-0.155, 0.155]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.022, 10, 24), frameMat);
      rim.scale.set(1.08, 0.88, 1);
      rim.position.set(gx, 0.05, 0.485);
      glassesGroup.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.128, 20), lensMat);
      lens.scale.set(1.08, 0.88, 1);
      lens.position.set(gx, 0.05, 0.482);
      glassesGroup.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.026), frameMat);
    bridge.position.set(0, 0.075, 0.488);
    glassesGroup.add(bridge);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.46), frameMat);
      arm.position.set(side * 0.305, 0.06, 0.27);
      arm.rotation.y = side * -0.18;
      glassesGroup.add(arm);
    }
    headCenter.add(glassesGroup);
  }

  // Distinctive 3D Caricature Nose!
  if (cfg.nose === "long") {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.24, 14), skinMat);
    nose.rotation.x = Math.PI * 0.56;
    nose.position.set(0, -0.055, 0.5);
    addInkOutline(nose, 0.09);
    headCenter.add(nose);
  } else if (cfg.nose === "hooked") {
    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 8, 12), skinMat);
    nose.rotation.x = Math.PI * 0.36;
    nose.position.set(0, -0.05, 0.48);
    addInkOutline(nose, 0.09);
    headCenter.add(nose);
  } else {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), skinMat);
    nose.position.set(0, -0.055, 0.465);
    addInkOutline(nose, 0.09);
    headCenter.add(nose);
  }

  // ---- Expressive 3D Mouth Variants (toggled cleanly by mood + speaking chatter) ----
  const mouthRoot = new THREE.Group();
  mouthRoot.position.set(0, -0.23, 0.42);
  headCenter.add(mouthRoot);

  // 1. Smug crooked smirk
  const smirkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.13, -0.015, 0.0),
    new THREE.Vector3(0.02, -0.005, 0.03),
    new THREE.Vector3(0.16, 0.065, -0.01),
  ]);
  const mouthSmug = new THREE.Mesh(new THREE.TubeGeometry(smirkCurve, 14, 0.022, 8, false), inkMat);
  mouthRoot.add(mouthSmug);

  // 2. Giant gleaming white sales/guru toothy grin!
  const mouthGrin = new THREE.Group();
  const grinMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.155, 0.04, 20, 1, false, 0, Math.PI),
    makeVinylMat("#FFFFFF", { roughness: 0.12, clearcoat: 0.7 })
  );
  grinMesh.rotation.z = Math.PI / 2;
  grinMesh.rotation.y = Math.PI / 2;
  grinMesh.rotation.x = Math.PI;
  addInkOutline(grinMesh, 0.09);
  mouthGrin.add(grinMesh);
  const teethLine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.05), inkMat);
  teethLine.position.set(0, -0.04, 0.015);
  mouthGrin.add(teethLine);
  mouthRoot.add(mouthGrin);

  // 3. Deadpan completely flat unimpressed mouth
  const mouthDeadpan = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.22, 6, 10), inkMat);
  mouthDeadpan.rotation.z = Math.PI / 2;
  mouthRoot.add(mouthDeadpan);

  // 4. Nervous clenched teeth bar
  const mouthNervous = new THREE.Group();
  const teethBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.095, 0.055),
    makeVinylMat("#FFFFFF", { roughness: 0.2 })
  );
  addInkEdges(teethBox);
  mouthNervous.add(teethBox);
  for (const tx of [-0.055, 0.055]) {
    const sep = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.098, 0.064), inkMat);
    sep.position.x = tx;
    mouthNervous.add(sep);
  }
  mouthRoot.add(mouthNervous);

  // 5. Recessed cartoon talking / shouting open mouth (flat dark cavity + upper white teeth + pink tongue!)
  const mouthOpen = new THREE.Group();
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 14),
    makeVinylMat("#450A0A", { roughness: 0.7 })
  );
  mouthCavity.scale.set(1.05, 0.85, 0.24);
  addInkOutline(mouthCavity, 0.14);
  mouthOpen.add(mouthCavity);
  const upperTeeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.038, 0.03),
    makeVinylMat("#FFFFFF", { roughness: 0.2 })
  );
  upperTeeth.position.set(0, 0.042, 0.022);
  mouthOpen.add(upperTeeth);
  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 12, 10),
    makeVinylMat("#FB7185", { roughness: 0.45 })
  );
  tongue.scale.set(1.0, 0.55, 0.35);
  tongue.position.set(0, -0.048, 0.018);
  mouthOpen.add(tongue);
  mouthRoot.add(mouthOpen);

  // Anchor markers for exact 3D world projection
  const headTopAnchor = new THREE.Object3D();
  headTopAnchor.position.set(0, 0.72, 0);
  headCenter.add(headTopAnchor);

  const chestAnchor = new THREE.Object3D();
  chestAnchor.position.set(0, 0.52, 0.28);
  torsoPivot.add(chestAnchor);

  // Embedded 3D floating comic reaction attachment
  const reactionRig = createSatire3DReaction();
  reactionRig.group.position.set(0.68, 0.56, 0.12);
  headCenter.add(reactionRig.group);

  enableShadows(root, true, true);

  // Reusable vectors for zero-GC deterministic updates
  const _wRightHand = new THREE.Vector3();
  const _wLeftHand = new THREE.Vector3();
  const _wHeadTop = new THREE.Vector3();
  const _wEyeCenter = new THREE.Vector3();
  const _wChest = new THREE.Vector3();
  const _lookLocal = new THREE.Vector3();

  function update(opts = {}) {
    const {
      x = 0,
      y = 0,
      z = 0,
      scale = 1,
      yaw = 0,
      mood = "smug",
      pose = "idle",
      speaking = false,
      lookAt = null, // THREE.Vector3 or [x, y, z] in world space
      reaction = null,
      reactionSide = 1,
      t = 0,
    } = opts;

    root.position.set(x, y, z);
    root.rotation.set(0, yaw, 0);
    root.scale.setScalar(scale);

    // Deterministic breathing / rage jitter
    const bob =
      pose === "slump"
        ? Math.sin(t * 1.6) * 0.014
        : mood === "rage"
          ? Math.sin(t * 28) * 0.025
          : Math.sin(t * 3.1 + x * 0.7) * 0.024;

    // Reset neutral base
    bodyPivot.position.set(0, 1.02 + bob, 0);
    torsoPivot.rotation.set(0, 0, Math.sin(t * 1.6 + x) * 0.018);
    leftLeg.hip.position.set(-0.22, 1.04, 0);
    rightLeg.hip.position.set(0.22, 1.04, 0);
    leftLeg.hip.rotation.set(0, 0, 0.06);
    rightLeg.hip.rotation.set(0, 0, -0.06);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);

    // Default idle arms
    leftArm.shoulder.rotation.set(0.08, 0, -0.22);
    leftArm.elbow.rotation.set(-0.25, 0, 0.12);
    rightArm.shoulder.rotation.set(0.08, 0, 0.22);
    rightArm.elbow.rotation.set(-0.25, 0, -0.12);

    let headPitchOffset = 0;
    let headRollOffset = 0;

    // Pose choreography (true 3D articulated kinematics!)
    if (pose === "smug_point") {
      torsoPivot.rotation.x = -0.14; // chest puffed out arrogantly!
      torsoPivot.rotation.z = -0.06;
      // Left hand cockily on hip
      leftArm.shoulder.rotation.set(0.15, 0, -0.68);
      leftArm.elbow.rotation.set(-0.1, 0, 1.15);
      // Right arm pointing high/forward (holding megaphone!)
      rightArm.shoulder.rotation.set(-1.35 + Math.sin(t * 5) * 0.08, 0.22, 0.35);
      rightArm.elbow.rotation.set(-0.42, 0, -0.15);
      headPitchOffset = -0.08;
    } else if (pose === "facepalm") {
      torsoPivot.rotation.x = 0.15;
      headPitchOffset = 0.24;
      leftArm.shoulder.rotation.set(0.14, 0, -0.25);
      leftArm.elbow.rotation.set(-0.25, 0, 0.15);
      // Right hand rises high & slaps right onto forehead/brow!
      rightArm.shoulder.rotation.set(-2.32, 0.32, -0.35);
      rightArm.elbow.rotation.set(-0.98, 0.28, -0.68);
    } else if (pose === "shrug") {
      const sh = Math.sin(t * 4.2) * 0.07;
      torsoPivot.rotation.x = 0.04;
      leftArm.shoulder.rotation.set(-0.45, 0, -0.88 - sh);
      leftArm.elbow.rotation.set(-1.05, 0, -0.35);
      rightArm.shoulder.rotation.set(-0.45, 0, 0.88 + sh);
      rightArm.elbow.rotation.set(-1.05, 0, 0.35);
      headRollOffset = 0.12;
    } else if (pose === "mic_drop") {
      torsoPivot.rotation.x = -0.06;
      torsoPivot.rotation.y = -0.16;
      // Right hand cockily on hip; LEFT (inner center-stage!) arm extends out dropping the golden mic!
      rightArm.shoulder.rotation.set(0.1, 0, 0.58);
      rightArm.elbow.rotation.set(-0.1, 0, -1.0);
      leftArm.shoulder.rotation.set(-1.12, -0.12, -0.52);
      leftArm.elbow.rotation.set(-0.18, 0, 0.08);
    } else if (pose === "flex") {
      const pulse = Math.sin(t * 5.2) * 0.08;
      torsoPivot.rotation.x = -0.14;
      leftArm.shoulder.rotation.set(-0.55, 0, -1.15 - pulse);
      leftArm.elbow.rotation.set(-0.45, 0, -1.25);
      // Right arm lifted proudly up holding the golden mic cleanly above desk height!
      rightArm.shoulder.rotation.set(-1.95, 0.22, 0.42 + pulse);
      rightArm.elbow.rotation.set(-0.55, 0, -0.2);
    } else if (pose === "offer") {
      torsoPivot.rotation.x = 0.08;
      rightArm.shoulder.rotation.set(0.08, 0, 0.24);
      rightArm.elbow.rotation.set(-0.22, 0, -0.1);
      // Left (inner!) hand extended forward presenting the empty wallet cleanly toward center!
      leftArm.shoulder.rotation.set(-1.18, 0.2, -0.22);
      leftArm.elbow.rotation.set(-0.36, 0, 0.14);
    } else if (pose === "receive" || pose === "hold") {
      leftArm.shoulder.rotation.set(-0.9, 0.25, -0.18);
      leftArm.elbow.rotation.set(-0.65, 0, 0.3);
      rightArm.shoulder.rotation.set(-0.9, -0.25, 0.18);
      rightArm.elbow.rotation.set(-0.65, 0, -0.3);
    } else if (pose === "phone") {
      rightArm.shoulder.rotation.set(-1.45, -0.25, 0.25);
      rightArm.elbow.rotation.set(-1.35, 0, -0.25);
    } else if (pose === "slump") {
      // Lounging lazily on the 3D sofa at 23:59 scrolling phone!
      bodyPivot.position.set(0, 0.78 + bob, -0.08);
      torsoPivot.rotation.x = -0.36;
      torsoPivot.rotation.z = 0.08;
      leftLeg.hip.position.set(-0.22, 0.82, 0.05);
      rightLeg.hip.position.set(0.22, 0.82, 0.05);
      leftLeg.hip.rotation.set(-1.32, 0.14, 0.05);
      rightLeg.hip.rotation.set(-1.25, -0.18, -0.05);
      leftLeg.knee.rotation.set(1.08, 0, 0);
      rightLeg.knee.rotation.set(0.96, 0, 0);
      // Left arm draped lazily on sofa back, right arm holding buzzing phone
      leftArm.shoulder.rotation.set(0.25, 0, -1.05);
      leftArm.elbow.rotation.set(-0.4, 0, 0.35);
      rightArm.shoulder.rotation.set(-0.92, -0.22, 0.18);
      rightArm.elbow.rotation.set(-0.85, 0, -0.2);
      headPitchOffset = 0.22;
    } else if (pose === "celebrate") {
      const wave = Math.sin(t * 7.5) * 0.18;
      leftArm.shoulder.rotation.set(-2.5 + wave, 0, -0.5);
      leftArm.elbow.rotation.set(-0.2, 0, 0.15);
      rightArm.shoulder.rotation.set(-2.5 - wave, 0, 0.5);
      rightArm.elbow.rotation.set(-0.2, 0, -0.15);
    }

    // ---- Head Gaze & Eye LookAt ----
    let headYaw = 0;
    let headPitch = headPitchOffset;
    let eyeYaw = 0;
    let eyePitch = 0;

    if (lookAt) {
      const lx = Array.isArray(lookAt) ? lookAt[0] : lookAt.x;
      const ly = Array.isArray(lookAt) ? lookAt[1] : lookAt.y;
      const lz = Array.isArray(lookAt) ? lookAt[2] : lookAt.z;
      _lookLocal.set(lx - x, ly - (y + 2.55 * scale), lz - z);
      _lookLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
      const rawYaw = Math.atan2(_lookLocal.x, Math.max(0.4, _lookLocal.z));
      const rawPitch = -Math.atan2(_lookLocal.y, Math.hypot(_lookLocal.x, _lookLocal.z) + 0.1);
      headYaw = clamp(rawYaw * 0.55, -0.45, 0.45);
      headPitch += clamp(rawPitch * 0.45, -0.28, 0.25);
      eyeYaw = clamp(rawYaw * 0.35, -0.35, 0.35);
      eyePitch = clamp(rawPitch * 0.3, -0.25, 0.25);
    }

    if (mood === "side_eye") {
      eyeYaw = 0.42 * (yaw >= 0 ? -1 : 1);
      eyePitch = -0.06;
    } else if (mood === "eyeroll") {
      eyeYaw = 0.16;
      eyePitch = -0.42;
    }

    headPivot.rotation.set(headPitch, headYaw, headRollOffset);
    leftEye.pupilPivot.rotation.set(eyePitch, eyeYaw, 0);
    rightEye.pupilPivot.rotation.set(eyePitch, eyeYaw, 0);

    // ---- Eyelids (deterministic blink + cynical half-closed lids) ----
    const blink = ((t + (cfg.glasses ? 0.55 : 1.95)) % 3.9) > 3.78;
    let lidAngle = -0.58; // open
    if (blink) lidAngle = 1.48;
    else if (mood === "deadpan" || mood === "side_eye") lidAngle = 0.32;
    else if (mood === "smug") lidAngle = 0.18;
    else if (mood === "eyeroll") lidAngle = 0.12;
    else if (mood === "jaw_drop" || mood === "rage") lidAngle = -0.78;

    leftEye.eyelidPivot.rotation.x = lidAngle;
    rightEye.eyelidPivot.rotation.x = lidAngle;

    const pupilScale = mood === "jaw_drop" ? 0.68 : 1.0;
    leftEye.pupil.scale.setScalar(pupilScale);
    rightEye.pupil.scale.setScalar(pupilScale);

    // ---- Asymmetric Satirical Eyebrows ----
    if (mood === "smug" || mood === "side_eye") {
      leftBrow.position.y = 0.20;
      leftBrow.rotation.z = Math.PI / 2 - 0.1;
      rightBrow.position.y = 0.255;
      rightBrow.rotation.z = Math.PI / 2 + 0.26; // classic cocked eyebrow!
    } else if (mood === "rage") {
      leftBrow.position.y = 0.21;
      leftBrow.rotation.z = Math.PI / 2 - 0.38;
      rightBrow.position.y = 0.21;
      rightBrow.rotation.z = Math.PI / 2 + 0.38;
    } else if (mood === "nervous") {
      leftBrow.position.y = 0.23;
      leftBrow.rotation.z = Math.PI / 2 + 0.28;
      rightBrow.position.y = 0.23;
      rightBrow.rotation.z = Math.PI / 2 - 0.28;
    } else if (mood === "deadpan") {
      leftBrow.position.y = 0.195;
      leftBrow.rotation.z = Math.PI / 2;
      rightBrow.position.y = 0.195;
      rightBrow.rotation.z = Math.PI / 2;
    } else {
      leftBrow.position.y = 0.235;
      leftBrow.rotation.z = Math.PI / 2 + 0.06;
      rightBrow.position.y = 0.235;
      rightBrow.rotation.z = Math.PI / 2 - 0.06;
    }

    // ---- Expressive 3D Mouth + Speaking Chatter ----
    const talk = speaking ? Math.max(0, Math.sin(t * 18) * 0.5 + 0.5) : 0;
    mouthSmug.visible = false;
    mouthGrin.visible = false;
    mouthDeadpan.visible = false;
    mouthNervous.visible = false;
    mouthOpen.visible = false;

    if (mood === "smug") {
      if (speaking && talk > 0.45) {
        mouthOpen.visible = true;
        mouthOpen.scale.set(0.92, 0.55 + talk * 0.5, 1.0);
      } else {
        mouthSmug.visible = true;
      }
    } else if (mood === "fake_smile" || mood === "happy") {
      mouthGrin.visible = true;
      mouthGrin.scale.set(1, 0.92 + talk * 0.28, 1);
    } else if (mood === "deadpan" || mood === "side_eye" || mood === "eyeroll") {
      if (speaking && talk > 0.55) {
        mouthOpen.visible = true;
        mouthOpen.scale.set(0.75, 0.42 + talk * 0.42, 1.0);
      } else {
        mouthDeadpan.visible = true;
      }
    } else if (mood === "nervous") {
      mouthNervous.visible = true;
      mouthNervous.position.x = Math.sin(t * 28) * 0.012;
    } else if (mood === "jaw_drop" || mood === "rage") {
      mouthOpen.visible = true;
      mouthOpen.scale.set(1.08, 1.05 + talk * 0.35, 1.0);
    }

    // ---- Embedded 3D Comic Reaction ----
    reactionRig.group.position.x = 0.68 * reactionSide;
    reactionRig.update(reaction, t);

    // Refresh world matrices & export exact 3D anchors!
    root.updateMatrixWorld(true);
    rightArm.handAnchor.getWorldPosition(_wRightHand);
    leftArm.handAnchor.getWorldPosition(_wLeftHand);
    headTopAnchor.getWorldPosition(_wHeadTop);
    headCenter.getWorldPosition(_wEyeCenter);
    chestAnchor.getWorldPosition(_wChest);

    return {
      rightHand: _wRightHand.clone(),
      leftHand: _wLeftHand.clone(),
      headTop: _wHeadTop.clone(),
      eyeCenter: _wEyeCenter.clone(),
      chest: _wChest.clone(),
    };
  }

  return { group: root, update };
}

// ---------------------------------------------------------------------------
// 5. 3D Floating Satirical Reactions (vein | dots | sweat_flood | question_rain | spark_fake)
// ---------------------------------------------------------------------------

export function createSatire3DReaction() {
  const group = new THREE.Group();

  // 1. Red pulsing comic anger vein
  const vein = new THREE.Group();
  const veinMat = new THREE.MeshStandardMaterial({ color: "#EF4444", emissive: "#DC2626", emissiveIntensity: 0.35 });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.rotation.z = i * (Math.PI / 2);
    const bar1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 8), veinMat);
    bar1.position.set(0.08, 0.14, 0);
    const bar2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 8), veinMat);
    bar2.rotation.z = Math.PI / 2;
    bar2.position.set(0.14, 0.08, 0);
    seg.add(bar1, bar2);
    vein.add(seg);
  }
  group.add(vein);

  // 2. Deadpan "..." pill
  const dots = new THREE.Group();
  const pill = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.32, 8, 14),
    makeVinylMat("#FFFDF7", { roughness: 0.35 })
  );
  pill.rotation.z = Math.PI / 2;
  pill.scale.set(1, 1, 0.55);
  addInkOutline(pill, 0.09);
  dots.add(pill);
  const dotSpheres = [];
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), makeVinylMat("#111827"));
    d.position.set((i - 1) * 0.14, 0, 0.075);
    dots.add(d);
    dotSpheres.push(d);
  }
  group.add(dots);

  // 3. Glossy cyan sweat teardrops
  const sweat = new THREE.Group();
  const drops = [];
  const dropMat = makeVinylMat("#38BDF8", { roughness: 0.12, clearcoat: 0.9, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 3; i++) {
    const drop = new THREE.Group();
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), dropMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.14, 12), dropMat);
    tip.position.y = 0.085;
    drop.add(bulb, tip);
    drop.position.x = (i - 1) * 0.16;
    sweat.add(drop);
    drops.push(drop);
  }
  group.add(sweat);

  // 4. Floating red "???" emblems
  const qRain = new THREE.Group();
  const qMarks = [];
  const qTex = (() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    g.font = "900 96px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 14;
    g.strokeStyle = "#111827";
    g.strokeText("?", 64, 68);
    g.fillStyle = "#EF4444";
    g.fillText("?", 64, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  for (let i = 0; i < 3; i++) {
    const q = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.28),
      new THREE.MeshBasicMaterial({ map: qTex, transparent: true, side: THREE.DoubleSide })
    );
    q.position.set((i - 1) * 0.2, (i === 1 ? 0.12 : 0), i * 0.02);
    qRain.add(q);
    qMarks.push(q);
  }
  group.add(qRain);

  // 5. Rotating fake golden sparkle star
  const spark = new THREE.Group();
  const starMat = new THREE.MeshStandardMaterial({
    color: "#FACC15",
    emissive: "#FACC15",
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.4,
  });
  const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat);
  s1.scale.set(0.45, 1.35, 0.45);
  const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), starMat);
  s2.scale.set(1.35, 0.45, 0.45);
  addInkOutline(s1, 0.12);
  addInkOutline(s2, 0.12);
  spark.add(s1, s2);
  group.add(spark);

  function update(kind, t = 0) {
    vein.visible = kind === "vein";
    dots.visible = kind === "dots";
    sweat.visible = kind === "sweat_flood";
    qRain.visible = kind === "question_rain";
    spark.visible = kind === "spark_fake";

    if (kind === "vein") {
      const p = 1 + Math.sin(t * 14) * 0.16;
      vein.scale.setScalar(p);
    } else if (kind === "dots") {
      dotSpheres.forEach((d, i) => {
        d.position.y = Math.sin(t * 6.5 - i * 0.75) * 0.04;
      });
    } else if (kind === "sweat_flood") {
      drops.forEach((d, i) => {
        const p = (t * 1.65 + i * 0.33) % 1;
        d.position.y = 0.22 - p * 0.62;
        d.scale.setScalar(1 - p * 0.38);
      });
    } else if (kind === "question_rain") {
      qMarks.forEach((q, i) => {
        q.position.y = (i === 1 ? 0.14 : 0) + Math.sin(t * 7 + i * 1.1) * 0.08;
      });
    } else if (kind === "spark_fake") {
      const p = 0.8 + Math.sin(t * 8) * 0.24;
      spark.scale.setScalar(p);
      spark.rotation.y = t * 2.4;
    }
  }

  update(null, 0);
  return { group, update };
}

// ---------------------------------------------------------------------------
// 6. Full 3D Satirical Prop Library
// ---------------------------------------------------------------------------

function makeChartBoardTexture(label = "THÁNG SAU X10!") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const g = c.getContext("2d");
  g.fillStyle = "#FFFDF7";
  g.fillRect(0, 0, 512, 384);

  // Subtle chart grid
  g.strokeStyle = "rgba(17, 24, 39, 0.12)";
  g.lineWidth = 2;
  for (let x = 48; x < 512; x += 64) {
    g.beginPath();
    g.moveTo(x, 86);
    g.lineTo(x, 356);
    g.stroke();
  }
  for (let y = 110; y < 384; y += 54) {
    g.beginPath();
    g.moveTo(24, y);
    g.lineTo(488, y);
    g.stroke();
  }

  // Yellow header tape
  g.fillStyle = "#FACC15";
  g.fillRect(0, 0, 512, 82);
  g.strokeStyle = "#111827";
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(0, 82);
  g.lineTo(512, 82);
  g.stroke();

  g.fillStyle = "#111827";
  g.font = "900 38px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 256, 44);

  // Axes
  g.strokeStyle = "#111827";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(48, 108);
  g.lineTo(48, 344);
  g.lineTo(476, 344);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLaptopScreenTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#0F172A";
  g.fillRect(0, 0, 512, 320);

  // Alert top strip
  g.fillStyle = "#EF4444";
  g.fillRect(0, 0, 512, 54);
  g.fillStyle = "#FFFDF7";
  g.font = "900 28px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("⚠ CRITICAL URGENT", 256, 28);

  g.fillStyle = "#FACC15";
  g.font = "900 78px monospace";
  g.fillText("OT 23:59", 256, 158);

  g.fillStyle = "#94A3B8";
  g.font = "700 24px monospace";
  g.fillText("SLIDE_FINAL_v99_FIX.pptx", 256, 252);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeClockTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#FFFDF7";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#111827";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 7 : 3;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    g.stroke();
  }
  g.fillStyle = "#EF4444";
  g.font = "900 34px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("23:59", 128, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePhoneTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 440;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 440);
  grad.addColorStop(0, "#0EA5E9");
  grad.addColorStop(1, "#1E293B");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 440);

  g.fillStyle = "#FFFDF7";
  g.font = "900 44px monospace";
  g.textAlign = "center";
  g.fillText("23:59", 128, 110);

  // Red notification pills
  g.fillStyle = "#EF4444";
  g.beginPath();
  g.roundRect(28, 165, 200, 68, 16);
  g.fill();
  g.fillStyle = "#FFFDF7";
  g.font = "900 22px Arial, sans-serif";
  g.fillText("THỨ HAI LÀM!", 128, 206);

  g.fillStyle = "#FACC15";
  g.beginPath();
  g.roundRect(28, 258, 200, 62, 16);
  g.fill();
  g.fillStyle = "#111827";
  g.fillText("LƯỚT REELS 99+", 128, 296);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBombDecalTexture(label = "DEADLINE") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#EF4444";
  g.beginPath();
  g.roundRect(10, 18, 236, 92, 16);
  g.fill();
  g.strokeStyle = "#FACC15";
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = "#FFFDF7";
  g.font = "900 38px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a sculpted 3D satirical prop with deterministic `update(t, opts)`.
 * Kinds: "fake_chart" | "megaphone" | "empty_wallet" | "desk" | "laptop_fire"
 *      | "deadline_bomb" | "golden_mic" | "sofa" | "phone_buzz" | "clock_midnight"
 */
export function createSatire3DProp(kind, initOpts = {}) {
  const group = new THREE.Group();
  let updateFn = () => {};

  if (kind === "fake_chart") {
    const legMat = makeVinylMat("#1E293B", { roughness: 0.55 });
    const frameMat = makeVinylMat("#111827", { roughness: 0.45 });
    const boardTex = makeChartBoardTexture(initOpts.label || "THÁNG SAU X10!");

    // 3D A-frame easel legs tucked cleanly BEHIND the chart board (never clipping chart face!)
    for (const sx of [-0.74, 0.74]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 2.38, 10), legMat);
      leg.position.set(sx, 1.14, -0.14);
      leg.rotation.z = sx > 0 ? 0.14 : -0.14;
      leg.rotation.x = 0.08;
      group.add(leg);
    }
    const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 2.28, 10), legMat);
    backLeg.position.set(0, 1.08, -0.68);
    backLeg.rotation.x = 0.36;
    group.add(backLeg);

    // Chart board mounted cleanly in FRONT of the easel legs
    const boardPivot = new THREE.Group();
    boardPivot.position.set(0, 2.15, 0.08);
    boardPivot.rotation.x = -0.07;
    group.add(boardPivot);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 1.62, 0.1),
      [
        frameMat,
        frameMat,
        frameMat,
        frameMat,
        new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 }),
        frameMat,
      ]
    );
    addInkEdges(board);
    boardPivot.add(board);

    // Marker tray shelf
    const tray = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.08, 0.22), frameMat);
    tray.position.set(0, -0.84, 0.06);
    boardPivot.add(tray);

    // Physical 3D Red Rocket Arrow bursting RIGHT OUT OF THE BOARD into 3D space!
    const arrowMat = new THREE.MeshStandardMaterial({
      color: "#EF4444",
      emissive: "#991B1B",
      emissiveIntensity: 0.22,
      roughness: 0.32,
    });
    const curvePts = [
      new THREE.Vector3(-0.78, -0.54, 0.08),
      new THREE.Vector3(-0.22, -0.44, 0.10),
      new THREE.Vector3(0.32, -0.02, 0.14),
      new THREE.Vector3(0.84, 0.56, 0.22),
      new THREE.Vector3(1.26, 1.18, 0.34),
    ];
    const arrowCurve = new THREE.CatmullRomCurve3(curvePts);
    const segCount = 24;
    const beads = [];
    for (let i = 0; i < segCount; i++) {
      const u = i / (segCount - 1);
      const pt = arrowCurve.getPoint(u);
      const tan = arrowCurve.getTangent(u);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.15, 10), arrowMat);
      seg.position.copy(pt);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      addInkOutline(seg, 0.11);
      boardPivot.add(seg);
      beads.push({ seg, u });
    }

    const headCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 14), arrowMat);
    addInkOutline(headCone, 0.08);
    boardPivot.add(headCone);

    updateFn = (t, opts = {}) => {
      const p = Easing.easeOutCubic(clamp(opts.progress ?? 1, 0.08, 1));
      for (const b of beads) {
        b.seg.visible = b.u <= p;
      }
      const tip = arrowCurve.getPoint(p);
      const tan = arrowCurve.getTangent(p);
      headCone.position.copy(tip).addScaledVector(tan, 0.1);
      headCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      const pulse = 1 + Math.sin(t * 9) * 0.06;
      headCone.scale.setScalar(p > 0.25 ? pulse : 0.6);
    };
  } else if (kind === "megaphone") {
    const hornMat = makeVinylMat("#FACC15", { roughness: 0.32, clearcoat: 0.35 });
    const redMat = makeVinylMat("#EF4444", { roughness: 0.35 });
    const gripMat = makeVinylMat("#111827", { roughness: 0.5 });

    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.09, 0.56, 20), hornMat);
    cone.rotation.z = -Math.PI / 2;
    cone.position.x = 0.22;
    addInkOutline(cone, 0.06);
    group.add(cone);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 10, 24), redMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = 0.5;
    addInkOutline(rim, 0.09);
    group.add(rim);

    const backCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), redMat);
    backCap.position.x = -0.06;
    group.add(backCap);

    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.2, 6, 10), gripMat);
    handle.position.set(0.05, -0.18, 0);
    handle.rotation.z = -0.22;
    group.add(handle);

    // Expanding 3D comic soundwave rings!
    const waves = [];
    for (let i = 0; i < 3; i++) {
      const wMat = new THREE.MeshBasicMaterial({ color: "#EF4444", transparent: true, opacity: 0.8 });
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 8, 24), wMat);
      w.rotation.y = Math.PI / 2;
      group.add(w);
      waves.push({ mesh: w, mat: wMat, idx: i });
    }

    updateFn = (t) => {
      for (const w of waves) {
        const p = (t * 1.4 + w.idx / 3) % 1;
        w.mesh.position.x = 0.58 + p * 0.85;
        w.mesh.scale.setScalar(0.75 + p * 1.35);
        w.mat.opacity = (1 - p) * 0.85;
      }
    };
  } else if (kind === "empty_wallet") {
    const leatherMat = makeVinylMat("#7C4A26", { roughness: 0.58 });
    const trimMat = makeVinylMat("#5C3418", { roughness: 0.7 });
    const insideMat = makeVinylMat("#1C0E06", { roughness: 0.9 });

    // Classic opened comic leather wallet tilted slightly open at top so dark hollow interior shows cleanly!
    const backFlap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.40, 0.05), leatherMat);
    backFlap.position.set(0, 0.03, -0.09);
    backFlap.rotation.x = -0.22;
    addInkEdges(backFlap);
    group.add(backFlap);

    const frontFlap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.05), leatherMat);
    frontFlap.position.set(0, 0.0, 0.09);
    frontFlap.rotation.x = 0.24;
    addInkEdges(frontFlap);
    group.add(frontFlap);

    // Bottom leather fold spine & clasp tab
    const spine = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.52, 6, 12), trimMat);
    spine.rotation.z = Math.PI / 2;
    spine.position.set(0, -0.17, 0);
    addInkOutline(spine, 0.07);
    group.add(spine);

    const darkHollow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.14), insideMat);
    darkHollow.position.set(0, 0.02, 0);
    group.add(darkHollow);

    // Buzzing 3D comic fly looping right out of the empty wallet!
    const fly = new THREE.Group();
    const flyBody = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), makeVinylMat("#111827", { roughness: 0.2 }));
    flyBody.scale.set(1.25, 0.9, 0.9);
    fly.add(flyBody);
    const wingMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    const wingL = new THREE.Mesh(new THREE.CircleGeometry(0.072, 12), wingMat);
    wingL.position.set(-0.02, 0.06, 0.05);
    const wingR = new THREE.Mesh(new THREE.CircleGeometry(0.072, 12), wingMat);
    wingR.position.set(-0.02, 0.06, -0.05);
    fly.add(wingL, wingR);
    group.add(fly);

    // Dotted 3D trail beads behind the fly
    const trailDots = [];
    const dotMat = new THREE.MeshBasicMaterial({ color: "#111827", transparent: true, opacity: 0.55 });
    for (let i = 0; i < 6; i++) {
      const td = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), dotMat);
      group.add(td);
      trailDots.push(td);
    }

    const flyPosAt = (sec) =>
      new THREE.Vector3(
        Math.sin(sec * 4.4) * 0.34,
        0.52 + Math.cos(sec * 6.2) * 0.16,
        0.14 + Math.cos(sec * 4.4) * 0.2
      );

    updateFn = (t) => {
      const p = flyPosAt(t);
      fly.position.copy(p);
      fly.rotation.y = Math.atan2(Math.cos(t * 4.4), -Math.sin(t * 4.4));
      const flap = Math.sin(t * 48) * 0.65;
      wingL.rotation.x = 0.5 + flap;
      wingR.rotation.x = -0.5 - flap;
      trailDots.forEach((td, i) => {
        td.position.copy(flyPosAt(t - (i + 1) * 0.09));
      });
    };
  } else if (kind === "desk") {
    const topMat = makeVinylMat("#D4A373", { roughness: 0.56 });
    const legMat = makeVinylMat("#1E293B", { roughness: 0.42, metalness: 0.3 });

    const top = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 1.3), topMat);
    top.position.y = 1.02;
    addInkEdges(top);
    group.add(top);

    for (const sx of [-1.15, 1.15]) {
      for (const sz of [-0.5, 0.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.11), legMat);
        leg.position.set(sx, 0.48, sz);
        addInkEdges(leg);
        group.add(leg);
      }
    }
    // Cross privacy modesty panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 0.06), makeVinylMat("#9C6639", { roughness: 0.65 }));
    panel.position.set(0, 0.64, -0.45);
    addInkEdges(panel);
    group.add(panel);
  } else if (kind === "laptop_fire") {
    const bodyMat = makeVinylMat("#475569", { roughness: 0.35, metalness: 0.45 });
    const keyMat = makeVinylMat("#1E293B", { roughness: 0.65 });
    const screenTex = makeLaptopScreenTexture();

    // Base deck
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.72), bodyMat);
    base.position.y = 0.03;
    addInkEdges(base);
    group.add(base);

    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.42), keyMat);
    keys.position.set(0, 0.068, -0.05);
    group.add(keys);

    // Open screen lid
    const lid = new THREE.Group();
    lid.position.set(0, 0.06, -0.34);
    lid.rotation.x = -0.22;
    group.add(lid);

    const shell = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.7, 0.05), bodyMat);
    shell.position.set(0, 0.35, 0);
    addInkEdges(shell);
    lid.add(shell);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.94, 0.58),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 0.35, 0.029);
    lid.add(screen);

    // Sculpted organic teardrop 3D comic flames (LatheGeometry) + bright yellow cores + embers + flickering fire light!
    const flameProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.14, 0.05),
      new THREE.Vector2(0.18, 0.18),
      new THREE.Vector2(0.14, 0.36),
      new THREE.Vector2(0.07, 0.54),
      new THREE.Vector2(0.001, 0.72),
    ];
    const flameGeo = new THREE.LatheGeometry(flameProfile, 14);
    const outerFlameMat = new THREE.MeshBasicMaterial({ color: "#EF4444" });
    const midFlameMat = new THREE.MeshBasicMaterial({ color: "#F97316" });
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: "#FACC15" });
    const flames = [];
    const flameSpecs = [
      [-0.31, 0.68, -0.34, 0.85, 0.92, 0.0],
      [0.0, 0.71, -0.36, 1.15, 1.24, 1.4],
      [0.31, 0.68, -0.32, 0.88, 0.96, 2.7],
      [-0.16, 0.69, -0.28, 0.72, 0.82, 4.1],
      [0.17, 0.69, -0.28, 0.76, 0.86, 5.2],
    ];
    for (const [fx, fy, fz, sw, sh, phase] of flameSpecs) {
      const fGroup = new THREE.Group();
      fGroup.position.set(fx, fy, fz);
      const outer = new THREE.Mesh(flameGeo, outerFlameMat);
      outer.scale.set(sw, sh, sw * 0.55);
      addInkOutline(outer, 0.08);
      const mid = new THREE.Mesh(flameGeo, midFlameMat);
      mid.scale.set(sw * 0.72, sh * 0.76, sw * 0.42);
      mid.position.set(0, 0.01, sw * 0.11);
      const inner = new THREE.Mesh(flameGeo, innerFlameMat);
      inner.scale.set(sw * 0.44, sh * 0.5, sw * 0.28);
      inner.position.set(0, 0.02, sw * 0.18);
      fGroup.add(outer, mid, inner);
      group.add(fGroup);
      flames.push({ fGroup, phase });
    }

    const embers = [];
    for (let i = 0; i < 6; i++) {
      const em = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), innerFlameMat);
      group.add(em);
      embers.push({ em, idx: i });
    }

    const fireLight = new THREE.PointLight(0xff6b1a, 2.8, 5.5);
    fireLight.position.set(0, 1.05, 0.15);
    group.add(fireLight);

    updateFn = (t) => {
      for (const f of flames) {
        const stretch = 0.82 + Math.sin(t * 15 + f.phase) * 0.26;
        f.fGroup.scale.set(1.0 - (stretch - 1) * 0.25, stretch, 1.0);
        f.fGroup.rotation.z = Math.sin(t * 11 + f.phase) * 0.16;
      }
      for (const e of embers) {
        const p = (t * 1.55 + e.idx / 6) % 1;
        e.em.position.set(
          Math.sin(e.idx * 2.1 + t * 4) * 0.36,
          0.95 + p * 0.85,
          -0.28 + Math.cos(e.idx * 1.7 + t * 3) * 0.14
        );
        e.em.scale.setScalar(Math.max(0.05, 1 - p));
      }
      fireLight.intensity = 2.4 + Math.sin(t * 21) * 0.65;
    };
  } else if (kind === "deadline_bomb") {
    const bombBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 22, 18),
      makeVinylMat("#111827", { roughness: 0.24, metalness: 0.35, clearcoat: 0.55 })
    );
    bombBody.position.y = 0.36;
    addInkOutline(bombBody, 0.06);
    group.add(bombBody);

    // Front "DEADLINE" warning decal badge
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.24),
      new THREE.MeshBasicMaterial({ map: makeBombDecalTexture(initOpts.label || "DEADLINE"), transparent: true })
    );
    decal.position.set(0, 0.38, 0.37);
    group.add(decal);

    // Metallic fuse collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.1, 16),
      makeVinylMat("#94A3B8", { metalness: 0.7, roughness: 0.28 })
    );
    collar.position.y = 0.72;
    group.add(collar);

    // Curved 3D fuse cord
    const fuseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.76, 0),
      new THREE.Vector3(0.09, 0.96, 0.03),
      new THREE.Vector3(0.28, 1.0, 0.06),
    ]);
    const fuse = new THREE.Mesh(
      new THREE.TubeGeometry(fuseCurve, 12, 0.026, 8, false),
      makeVinylMat("#D4A373", { roughness: 0.85 })
    );
    group.add(fuse);

    // Crackling 3D starburst spark!
    const sparkGroup = new THREE.Group();
    sparkGroup.position.set(0.3, 1.0, 0.06);
    const sparkCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: "#FACC15" })
    );
    const sparkHalo = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: "#EF4444", transparent: true, opacity: 0.75 })
    );
    sparkGroup.add(sparkCore, sparkHalo);
    group.add(sparkGroup);

    const sparkLight = new THREE.PointLight(0xfacc15, 1.8, 3.2);
    sparkLight.position.copy(sparkGroup.position);
    group.add(sparkLight);

    updateFn = (t) => {
      const pulse = 1 + Math.sin(t * 14) * 0.055;
      bombBody.scale.setScalar(pulse);
      sparkGroup.rotation.set(t * 9, t * 11, t * 7);
      sparkGroup.scale.setScalar(0.85 + Math.sin(t * 26) * 0.35);
      sparkLight.intensity = 1.4 + Math.sin(t * 26) * 0.7;
    };
  } else if (kind === "golden_mic") {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.038, 0.42, 14),
      makeVinylMat("#111827", { roughness: 0.35, metalness: 0.3 })
    );
    handle.position.y = -0.18;
    addInkOutline(handle, 0.09);
    group.add(handle);

    const grille = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 18, 16),
      makeVinylMat("#FACC15", { roughness: 0.22, metalness: 0.72, clearcoat: 0.5 })
    );
    grille.position.y = 0.09;
    addInkOutline(grille, 0.075);
    group.add(grille);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.136, 0.018, 8, 22),
      makeVinylMat("#111827", { roughness: 0.4 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.09;
    group.add(band);
  } else if (kind === "sofa") {
    const darkSlate = makeVinylMat("#475569", { roughness: 0.75 });
    const cushionMat = makeVinylMat("#64748B", { roughness: 0.72 });
    const armMat = makeVinylMat("#334155", { roughness: 0.75 });
    const footMat = makeVinylMat("#7C4A26", { roughness: 0.65 });

    // Wooden legs
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.22, 10), footMat);
        leg.position.set(sx, 0.11, sz);
        group.add(leg);
      }
    }
    // Main base
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.36, 1.18), armMat);
    base.position.set(0, 0.36, 0);
    addInkEdges(base);
    group.add(base);

    // Sculpted back rest
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.94, 0.32), darkSlate);
    back.position.set(0, 0.96, -0.44);
    addInkEdges(back);
    group.add(back);

    // Twin plush seat cushions
    for (const cx of [-0.58, 0.58]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.88), cushionMat);
      seat.position.set(cx, 0.64, 0.12);
      addInkEdges(seat);
      group.add(seat);
    }
    // Rounded chunky armrests
    for (const ax of [-1.28, 1.28]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.94, 8, 14), armMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(ax, 0.78, 0.04);
      addInkOutline(arm, 0.06);
      group.add(arm);
    }
  } else if (kind === "phone_buzz") {
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.44, 0.045),
      makeVinylMat("#111827", { roughness: 0.25, metalness: 0.4 })
    );
    addInkEdges(phoneBody);
    group.add(phoneBody);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.38),
      new THREE.MeshBasicMaterial({ map: makePhoneTexture() })
    );
    screen.position.z = 0.026;
    group.add(screen);

    // Glowing yellow comic buzz arcs beside phone
    const arcMat = new THREE.MeshBasicMaterial({ color: "#FACC15" });
    const arcL = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 8, 16, Math.PI * 0.7), arcMat);
    arcL.position.set(-0.18, 0.06, 0);
    arcL.rotation.z = Math.PI * 0.65;
    const arcR = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 8, 16, Math.PI * 0.7), arcMat);
    arcR.position.set(0.18, 0.06, 0);
    arcR.rotation.z = -Math.PI * 0.35;
    group.add(arcL, arcR);

    updateFn = (t) => {
      phoneBody.rotation.z = Math.sin(t * 32) * 0.12;
      screen.rotation.z = phoneBody.rotation.z;
      const sc = 0.85 + Math.sin(t * 24) * 0.2;
      arcL.scale.setScalar(sc);
      arcR.scale.setScalar(sc);
    };
  } else if (kind === "clock_midnight") {
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.12, 28),
      makeVinylMat("#111827", { roughness: 0.35 })
    );
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.41, 28),
      new THREE.MeshBasicMaterial({ map: makeClockTexture() })
    );
    face.position.z = 0.064;
    group.add(face);

    const handMat = makeVinylMat("#111827");
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.02), handMat);
    hourHand.position.set(0, 0.08, 0.075);
    const minPivot = new THREE.Group();
    minPivot.position.set(0, 0, 0.08);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.31, 0.02), makeVinylMat("#EF4444"));
    minHand.position.y = 0.12;
    minPivot.add(minHand);
    group.add(hourHand, minPivot);

    updateFn = (t) => {
      // Ticks nervously right around 23:59!
      minPivot.rotation.z = 0.12 + Math.sin(t * 6.28) * 0.035;
    };
  }

  enableShadows(group, true, true);
  return { group, update: updateFn };
}

// ---------------------------------------------------------------------------
// 7. Clamped 3D-Tracked Comic Speech Bubble Helper
// ---------------------------------------------------------------------------

/**
 * Projects a 3D world anchor (e.g. `char.headTop`) onto the 2D canvas and draws a crisp
 * comic speech bubble safely clamped inside `stage.safe` away from header and captions!
 */
export function drawTrackedComicBubble(st, world, anchorVec3, text, opts = {}) {
  const proj = world.project(st, anchorVec3);
  if (!proj.visible) return;
  const { safe, isPortrait } = st;
  const offsetX = opts.offsetX ?? (opts.tailSide === "right" ? -42 : 42);
  const offsetY = opts.offsetY ?? (isPortrait ? -76 : -64);

  const minX = safe.left + (isPortrait ? 205 : 230);
  const maxX = safe.right - (isPortrait ? 205 : 230);
  const minY = isPortrait ? 295 : 178;
  const maxY = isPortrait ? 1310 : 790;

  const bx = clamp(proj.x + offsetX, minX, maxX);
  const by = clamp(proj.y + offsetY, minY, maxY);

  drawComicBubble(st, text, bx, by, {
    bg: opts.bg ?? SATIRE_COLORS.yellow,
    color: opts.color ?? SATIRE_COLORS.ink,
    tailSide: opts.tailSide ?? "left",
    alpha: opts.alpha ?? 1,
    size: opts.size ?? (isPortrait ? 25 : 22),
    maxW: opts.maxW ?? (isPortrait ? 450 : 480),
  });
}
