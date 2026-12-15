// scene-painters.js — six hand-built procedural worlds.
// Each scene is a backdrop (sky, silhouettes, dense seeded decoration)
// plus a set of "anchor" objects sitting on perches: stall counters,
// dock planks, greenhouse benches, rooftops, bakery shelves, observatory
// ledges. Both twin panels run this exact pipeline; only the planted
// mutations from difference-injector.js differ, so the hunt is fair.

export const PANEL_W = 600;
export const PANEL_H = 500;

export const ANCHOR_PALETTE = [
  "#ff5964", "#ffb52e", "#ffe74c", "#6bf178", "#35a7ff",
  "#9d7bff", "#ff8fab", "#4ecdc4", "#f4845f", "#c3f584",
];

export const SCENES = [
  {
    id: "night-market", name: "Night Market", place: "Lantern Row", awning: true,
    sky: ["#1b1440", "#4a2d82"], ground: "#2a1c4e", accent: "#ffd76a",
    kinds: ["lantern", "crate", "jar", "fruit", "cup", "sign", "hat", "bottle", "flag", "candle"],
    perches: [[150, 40, 560], [262, 30, 570], [372, 40, 560], [462, 30, 570]],
    diffs: 7, seconds: 130, tierMix: "T1-heavy warm-up",
  },
  {
    id: "harbour-dusk", name: "Harbour at Dusk", place: "Low-Tide Dock",
    sky: ["#2b1b4d", "#c65d3b"], ground: "#173a5e", accent: "#ffd9a0",
    kinds: ["boat", "lantern", "crate", "fish", "shell", "flag", "bottle", "bird", "cup", "sign"],
    perches: [[168, 40, 560], [286, 30, 570], [392, 40, 560], [466, 30, 570]],
    diffs: 8, seconds: 125, tierMix: "T1 + T2 swaps",
  },
  {
    id: "greenhouse", name: "The Greenhouse", place: "Fern Gallery",
    sky: ["#0d3b2e", "#2e7d5b"], ground: "#17452f", accent: "#c3f584",
    kinds: ["flower", "mushroom", "jar", "bird", "cup", "lantern", "fruit", "book", "candle", "hat"],
    perches: [[158, 40, 560], [272, 30, 570], [380, 40, 560], [464, 30, 570]],
    diffs: 9, seconds: 120, tierMix: "T2 swaps creep in",
  },
  {
    id: "mountain-village", name: "Mountain Village", place: "Snowline Roofs",
    sky: ["#16264d", "#5b7fb8"], ground: "#e8eef7", accent: "#ffb52e",
    kinds: ["window", "lantern", "flag", "bird", "crate", "sign", "hat", "candle", "star", "cup"],
    perches: [[150, 40, 560], [264, 30, 570], [374, 40, 560], [464, 30, 570]],
    diffs: 10, seconds: 115, tierMix: "T2/T3 mix",
  },
  {
    id: "bakery-dawn", name: "Bakery at Dawn", place: "Crumb & Ember", awning: true,
    sky: ["#4d2438", "#e08a4c"], ground: "#5e3421", accent: "#ffe3ae",
    kinds: ["cup", "jar", "fruit", "candle", "book", "flower", "bottle", "hat", "sign", "lantern"],
    perches: [[154, 40, 560], [268, 30, 570], [378, 40, 560], [464, 30, 570]],
    diffs: 11, seconds: 110, tierMix: "T3 property-only heavy",
  },
  {
    id: "observatory", name: "The Observatory", place: "Comet Terrace",
    sky: ["#070b26", "#1d2a5e"], ground: "#131a3d", accent: "#b8ffd9",
    kinds: ["star", "book", "lantern", "window", "bird", "flag", "jar", "candle", "sign", "cup"],
    perches: [[146, 40, 560], [260, 30, 570], [372, 40, 560], [462, 30, 570]],
    diffs: 12, seconds: 105, tierMix: "T3-heavy finale",
  },
];

// Build one scene instance: anchors on perches + dense decoration.
// Deterministic for a given rng, so t and t+4s share every pixel that
// was not deliberately mutated.
export function buildSceneAnchors(scene, rng, anchorCount = 30) {
  const anchors = [];
  let guard = 0;
  while (anchors.length < anchorCount && guard++ < 4000) {
    const perch = scene.perches[rng.int(0, scene.perches.length - 1)];
    const x = rng.range(perch[1] + 24, perch[2] - 24);
    const y = perch[0] + rng.range(-4, 4);
    if (anchors.some((a) => Math.abs(a.x - x) < 50 && Math.abs(a.y - y) < 62)) continue;
    anchors.push({
      id: anchors.length,
      kind: rng.pick(scene.kinds),
      x, y,
      s: rng.range(30, 45),
      c: rng.pick(ANCHOR_PALETTE),
      flip: rng.chance(0.5) ? -1 : 1,
      rot: rng.range(-0.06, 0.06),
      dots: rng.int(1, 4),
      lit: rng.chance(0.75),
    });
  }
  return anchors;
}

export function buildDecoration(scene, rng, count = 130) {
  const deco = [];
  for (let i = 0; i < count; i++) {
    deco.push({
      x: rng.range(6, PANEL_W - 6),
      y: rng.range(8, PANEL_H - 8),
      s: rng.range(1.5, 5),
      a: rng.range(0.25, 0.95),
      warm: rng.chance(0.55),
      shape: rng.int(0, 2),
    });
  }
  return deco;
}

function skyGradient(ctx, scene) {
  const g = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  g.addColorStop(0, scene.sky[0]);
  g.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function silhouetteRow(ctx, scene, baseY, heights, color) {
  ctx.fillStyle = color;
  let x = -10;
  let i = 0;
  while (x < PANEL_W + 10) {
    const w = 58 + ((i * 37) % 44);
    const h = heights[i % heights.length];
    ctx.fillRect(x, baseY - h, w, h);
    ctx.beginPath(); // roof cap
    ctx.moveTo(x - 4, baseY - h);
    ctx.lineTo(x + w / 2, baseY - h - 20);
    ctx.lineTo(x + w + 4, baseY - h);
    ctx.closePath();
    ctx.fill();
    // lit windows in the silhouette blocks (fixed pattern, both panels)
    for (let wy = baseY - h + 18; wy < baseY - 14; wy += 30) {
      for (let wx = x + 10; wx < x + w - 12; wx += 24) {
        const lit = ((wx * 7 + wy * 13) % 5) < 2;
        ctx.fillStyle = lit ? "rgba(255,215,106,0.75)" : "rgba(255,255,255,0.10)";
        ctx.fillRect(wx, wy, 11, 15);
      }
    }
    ctx.fillStyle = color;
    x += w + 6;
    i++;
  }
}

function perchShelves(ctx, scene) {
  for (const [y, x0, x1] of scene.perches) {
    // striped awning canopy above each counter row — market and
    // bakery stalls only; docks, benches and ledges stay bare
    for (let x = x0; scene.awning && x < x1; x += 44) {
      ctx.fillStyle = ((x / 44) | 0) % 2 ? "rgba(255,89,100,0.30)" : "rgba(255,246,216,0.26)";
      ctx.beginPath();
      ctx.moveTo(x, y - 58);
      ctx.lineTo(x + 44, y - 58);
      ctx.lineTo(x + 38, y - 40);
      ctx.lineTo(x + 6, y - 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x0, y + 16, x1 - x0, 7);
    ctx.fillStyle = scene.accent;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x0, y + 14, x1 - x0, 3);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (let x = x0 + 26; x < x1; x += 86) ctx.fillRect(x, y + 23, 7, 26);
  }
}

function paintBackdrop(ctx, scene, deco) {
  skyGradient(ctx, scene);
  // moon / low sun disc, same in both panels
  const sunX = scene.id === "harbour-dusk" || scene.id === "bakery-dawn" ? 478 : 96;
  const sunY = scene.id === "harbour-dusk" ? 196 : 74;
  ctx.fillStyle = scene.accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;

  if (scene.id === "mountain-village") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const [mx, mh] of [[40, 190], [210, 250], [390, 205], [520, 160]]) {
      ctx.beginPath();
      ctx.moveTo(mx - 130, 330); ctx.lineTo(mx, 330 - mh); ctx.lineTo(mx + 130, 330);
      ctx.closePath(); ctx.fill();
    }
  }
  if (scene.id === "greenhouse") {
    ctx.strokeStyle = "rgba(195,245,132,0.35)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(PANEL_W / 2, 520, 120 + i * 62, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (scene.id === "observatory") {
    ctx.strokeStyle = "rgba(184,255,217,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(452, 120, 74, Math.PI * 0.95, Math.PI * 2.02); ctx.stroke();
    ctx.fillStyle = "#232c5c";
    ctx.fillRect(392, 116, 122, 90);
    ctx.save();
    ctx.translate(452, 108); ctx.rotate(-0.62);
    ctx.fillStyle = "#cfd8ff"; ctx.fillRect(-8, -86, 16, 92);
    ctx.fillStyle = scene.accent; ctx.fillRect(-11, -96, 22, 14);
    ctx.restore();
  }

  silhouetteRow(ctx, scene, 332, [120, 168, 96, 148, 112, 176], "rgba(0,0,0,0.28)");
  silhouetteRow(ctx, scene, 428, [86, 128, 74, 116, 92, 140], "rgba(0,0,0,0.42)");

  // ground band
  ctx.fillStyle = scene.ground;
  ctx.fillRect(0, PANEL_H - 58, PANEL_W, 58);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  for (let x = 0; x < PANEL_W; x += 34) ctx.fillRect(x, PANEL_H - 58, 2, 58);

  if (scene.id === "harbour-dusk") {
    ctx.strokeStyle = "rgba(255,217,160,0.55)";
    ctx.lineWidth = 2.5;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      for (let x = 0; x <= PANEL_W; x += 12) {
        const y = PANEL_H - 46 + r * 11 + Math.sin(x / 26 + r * 1.7) * 3;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // dense seeded decoration: sparks, snow, pollen, embers, stars
  for (const d of deco) {
    ctx.globalAlpha = d.a;
    ctx.fillStyle = d.warm ? scene.accent : "#ffffff";
    if (d.shape === 0) { ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, Math.PI * 2); ctx.fill(); }
    else if (d.shape === 1) ctx.fillRect(d.x - d.s, d.y - 1, d.s * 2, 2);
    else ctx.fillRect(d.x - 1, d.y - d.s, 2, d.s * 2);
  }
  ctx.globalAlpha = 1;

  // Festoon string lights sagging across the top of market and bakery,
  // identical in both slices — clutter the eye must search through.
  if (scene.id === "night-market" || scene.id === "bakery-dawn") {
    for (const sagY of [26, 58]) {
      ctx.strokeStyle = "rgba(10,6,26,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, sagY);
      ctx.quadraticCurveTo(PANEL_W / 2, sagY + 56, PANEL_W + 6, sagY);
      ctx.stroke();
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const bx = -6 + t * (PANEL_W + 12);
        const by = sagY + 2 * t * (1 - t) * 56 + 7;
        ctx.fillStyle = ANCHOR_PALETTE[i % ANCHOR_PALETTE.length];
        ctx.beginPath(); ctx.arc(bx, by, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,246,200,0.85)";
        ctx.beginPath(); ctx.arc(bx - 1.6, by - 1.6, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  perchShelves(ctx, scene);
}

// ---- anchor painters: one small charming object per kind ----

function ink(ctx) { ctx.strokeStyle = "rgba(20,12,40,0.85)"; ctx.lineWidth = 2.4; }

function drawLantern(ctx, a) {
  ctx.fillStyle = a.lit ? a.c : "#5a5470";
  roundRect(ctx, -a.s * 0.42, -a.s * 0.62, a.s * 0.84, a.s * 1.1, a.s * 0.34);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "#2a1c4e";
  ctx.fillRect(-a.s * 0.3, -a.s * 0.78, a.s * 0.6, a.s * 0.18);
  ctx.fillRect(-a.s * 0.3, a.s * 0.48, a.s * 0.6, a.s * 0.16);
  ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.6;
  for (const fx of [-0.22, 0, 0.22]) {
    ctx.beginPath(); ctx.moveTo(a.s * fx, -a.s * 0.58); ctx.lineTo(a.s * fx, a.s * 0.44); ctx.stroke();
  }
  if (a.lit) {
    ctx.fillStyle = "rgba(255,246,200,0.9)";
    ctx.beginPath(); ctx.arc(0, -a.s * 0.06, a.s * 0.17, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCrate(ctx, a) {
  ctx.fillStyle = a.c;
  roundRect(ctx, -a.s * 0.55, -a.s * 0.5, a.s * 1.1, a.s, 3);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.strokeStyle = "rgba(20,12,40,0.55)"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.55, -a.s * 0.17); ctx.lineTo(a.s * 0.55, -a.s * 0.17);
  ctx.moveTo(-a.s * 0.55, a.s * 0.17); ctx.lineTo(a.s * 0.55, a.s * 0.17);
  ctx.moveTo(-a.s * 0.55, -a.s * 0.5); ctx.lineTo(a.s * 0.55, a.s * 0.5);
  ctx.stroke();
  ctx.fillStyle = "#fff6d8";
  for (let i = 0; i < a.dots; i++) {
    ctx.beginPath();
    ctx.arc(-a.s * 0.32 + i * a.s * 0.21, -a.s * 0.33, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJar(ctx, a) {
  ctx.fillStyle = a.c;
  roundRect(ctx, -a.s * 0.4, -a.s * 0.42, a.s * 0.8, a.s * 0.94, a.s * 0.22);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "#2a1c4e";
  roundRect(ctx, -a.s * 0.44, -a.s * 0.62, a.s * 0.88, a.s * 0.24, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < a.dots; i++) {
    ctx.beginPath();
    ctx.arc((i % 2 ? 1 : -1) * a.s * 0.16, -a.s * 0.1 + Math.floor(i / 2) * a.s * 0.3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFruit(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.arc(0, a.s * 0.08, a.s * 0.46, 0, Math.PI * 2); ctx.fill();
  ink(ctx); ctx.stroke();
  ctx.strokeStyle = "#5e3421"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -a.s * 0.34); ctx.quadraticCurveTo(a.s * 0.1, -a.s * 0.58, a.s * 0.24, -a.s * 0.62); ctx.stroke();
  ctx.fillStyle = "#3f9e4d";
  ctx.beginPath();
  ctx.ellipse(a.s * 0.3, -a.s * 0.5, a.s * 0.24, a.s * 0.11, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath(); ctx.arc(-a.s * 0.17, -a.s * 0.1, a.s * 0.11, 0, Math.PI * 2); ctx.fill();
}

function drawCup(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.46, -a.s * 0.34);
  ctx.lineTo(a.s * 0.46, -a.s * 0.34);
  ctx.lineTo(a.s * 0.34, a.s * 0.44);
  ctx.lineTo(-a.s * 0.34, a.s * 0.44);
  ctx.closePath(); ctx.fill(); ink(ctx); ctx.stroke();
  ctx.strokeStyle = a.c; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(a.s * 0.56, a.s * 0.02, a.s * 0.22, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = "#4a2c14";
  ctx.beginPath(); ctx.ellipse(0, -a.s * 0.34, a.s * 0.46, a.s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.14, -a.s * 0.52);
  ctx.quadraticCurveTo(-a.s * 0.24, -a.s * 0.7, -a.s * 0.1, -a.s * 0.86);
  ctx.stroke();
}

function drawSign(ctx, a) {
  ctx.fillStyle = "#5e4028";
  ctx.fillRect(-2.5, -a.s * 0.1, 5, a.s * 0.62);
  ctx.fillStyle = a.c;
  roundRect(ctx, -a.s * 0.58, -a.s * 0.66, a.s * 1.16, a.s * 0.62, 5);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "#241536";
  for (let i = 0; i < a.dots; i++) ctx.fillRect(-a.s * 0.42 + i * a.s * 0.24, -a.s * 0.44, a.s * 0.15, a.s * 0.2);
}

function drawBird(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.ellipse(0, a.s * 0.08, a.s * 0.5, a.s * 0.36, -0.25, 0, Math.PI * 2); ctx.fill();
  ink(ctx); ctx.stroke();
  ctx.beginPath(); ctx.arc(a.s * 0.38, -a.s * 0.3, a.s * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffb52e";
  ctx.beginPath();
  ctx.moveTo(a.s * 0.6, -a.s * 0.34); ctx.lineTo(a.s * 0.88, -a.s * 0.24); ctx.lineTo(a.s * 0.6, -a.s * 0.14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(20,12,40,0.55)";
  ctx.beginPath(); ctx.ellipse(-a.s * 0.08, a.s * 0.02, a.s * 0.3, a.s * 0.17, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14102a";
  ctx.beginPath(); ctx.arc(a.s * 0.44, -a.s * 0.36, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffb52e"; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.1, a.s * 0.42); ctx.lineTo(-a.s * 0.1, a.s * 0.58);
  ctx.moveTo(a.s * 0.14, a.s * 0.42); ctx.lineTo(a.s * 0.14, a.s * 0.58);
  ctx.stroke();
}

function drawFlower(ctx, a) {
  ctx.strokeStyle = "#2e7d4f"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, a.s * 0.58); ctx.quadraticCurveTo(a.s * 0.12, a.s * 0.1, 0, -a.s * 0.2); ctx.stroke();
  ctx.fillStyle = "#3f9e4d";
  ctx.beginPath(); ctx.ellipse(-a.s * 0.22, a.s * 0.3, a.s * 0.26, a.s * 0.11, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = a.c;
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(t) * a.s * 0.3, -a.s * 0.34 + Math.sin(t) * a.s * 0.3, a.s * 0.24, a.s * 0.15, t, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffe74c";
  ctx.beginPath(); ctx.arc(0, -a.s * 0.34, a.s * 0.19, 0, Math.PI * 2); ctx.fill();
  ink(ctx); ctx.stroke();
}

function drawBoat(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.72, a.s * 0.18);
  ctx.lineTo(a.s * 0.72, a.s * 0.18);
  ctx.lineTo(a.s * 0.44, a.s * 0.52);
  ctx.lineTo(-a.s * 0.44, a.s * 0.52);
  ctx.closePath(); ctx.fill(); ink(ctx); ctx.stroke();
  ctx.strokeStyle = "#3a2a18"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, a.s * 0.18); ctx.lineTo(0, -a.s * 0.78); ctx.stroke();
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath();
  ctx.moveTo(a.s * 0.05, -a.s * 0.76);
  ctx.lineTo(a.s * 0.58, a.s * 0.1);
  ctx.lineTo(a.s * 0.05, a.s * 0.1);
  ctx.closePath(); ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = a.c;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.05, -a.s * 0.62);
  ctx.lineTo(-a.s * 0.44, a.s * 0.1);
  ctx.lineTo(-a.s * 0.05, a.s * 0.1);
  ctx.closePath(); ctx.fill();
}

function drawBook(ctx, a) {
  ctx.fillStyle = a.c;
  roundRect(ctx, -a.s * 0.42, -a.s * 0.58, a.s * 0.84, a.s * 1.14, 4);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "#fff6d8";
  ctx.fillRect(a.s * 0.2, -a.s * 0.5, a.s * 0.14, a.s * 0.98);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(-a.s * 0.3, -a.s * 0.4, a.s * 0.4, a.s * 0.13);
  ctx.fillRect(-a.s * 0.3, -a.s * 0.16, a.s * 0.4, a.s * 0.13);
  for (let i = 0; i < a.dots; i++) {
    ctx.beginPath(); ctx.arc(-a.s * 0.2 + i * a.s * 0.18, a.s * 0.3, 2.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMushroom(ctx, a) {
  ctx.fillStyle = "#f3e5c8";
  roundRect(ctx, -a.s * 0.2, -a.s * 0.05, a.s * 0.4, a.s * 0.58, 6);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.arc(0, -a.s * 0.02, a.s * 0.58, Math.PI, Math.PI * 2); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  const spots = [[-0.3, -0.28], [0.05, -0.42], [0.34, -0.2], [-0.08, -0.16]];
  for (let i = 0; i < Math.min(a.dots + 1, spots.length); i++) {
    ctx.beginPath();
    ctx.arc(spots[i][0] * a.s, spots[i][1] * a.s, a.s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWindow(ctx, a) {
  ctx.fillStyle = "#3a2c50";
  roundRect(ctx, -a.s * 0.44, -a.s * 0.62, a.s * 0.88, a.s * 1.18, 5);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = a.lit ? a.c : "#232c4a";
  ctx.fillRect(-a.s * 0.34, -a.s * 0.52, a.s * 0.3, a.s * 0.46);
  ctx.fillRect(a.s * 0.04, -a.s * 0.52, a.s * 0.3, a.s * 0.46);
  ctx.fillRect(-a.s * 0.34, a.s * 0.02, a.s * 0.3, a.s * 0.44);
  ctx.fillRect(a.s * 0.04, a.s * 0.02, a.s * 0.3, a.s * 0.44);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.52, -a.s * 0.62);
  ctx.lineTo(0, -a.s * 0.86);
  ctx.lineTo(a.s * 0.52, -a.s * 0.62);
  ctx.closePath(); ctx.fill();
}

function drawStar(ctx, a) {
  ctx.fillStyle = a.lit ? a.c : "#4a5478";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? a.s * 0.58 : a.s * 0.25;
    const t = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = Math.cos(t) * r, py = Math.sin(t) * r;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.arc(0, 0, a.s * 0.12, 0, Math.PI * 2); ctx.fill();
}

function drawShell(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.arc(0, a.s * 0.3, a.s * 0.52, Math.PI, Math.PI * 2); ctx.closePath();
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.strokeStyle = "rgba(20,12,40,0.5)"; ctx.lineWidth = 2;
  for (const t of [-0.9, -0.45, 0, 0.45, 0.9]) {
    ctx.beginPath();
    ctx.moveTo(0, a.s * 0.3);
    ctx.lineTo(Math.sin(t) * a.s * 0.52, a.s * 0.3 - Math.cos(t) * a.s * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath(); ctx.arc(0, a.s * 0.3, a.s * 0.13, 0, Math.PI * 2); ctx.fill();
}

function drawCandle(ctx, a) {
  ctx.fillStyle = "#f6ecd4";
  roundRect(ctx, -a.s * 0.26, -a.s * 0.18, a.s * 0.52, a.s * 0.72, 4);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = a.c;
  ctx.fillRect(-a.s * 0.26, a.s * 0.12, a.s * 0.52, a.s * 0.16);
  if (a.lit) {
    ctx.fillStyle = "#ffb52e";
    ctx.beginPath();
    ctx.ellipse(0, -a.s * 0.42, a.s * 0.15, a.s * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath();
    ctx.ellipse(0, -a.s * 0.36, a.s * 0.07, a.s * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = "rgba(200,200,220,0.8)"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -a.s * 0.2);
    ctx.quadraticCurveTo(a.s * 0.16, -a.s * 0.44, a.s * 0.02, -a.s * 0.62);
    ctx.stroke();
  }
}

function drawHat(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.ellipse(0, a.s * 0.3, a.s * 0.66, a.s * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  ink(ctx); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.4, a.s * 0.3);
  ctx.quadraticCurveTo(-a.s * 0.34, -a.s * 0.52, a.s * 0.06, -a.s * 0.56);
  ctx.quadraticCurveTo(a.s * 0.42, -a.s * 0.4, a.s * 0.4, a.s * 0.3);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#241536";
  ctx.fillRect(-a.s * 0.4, a.s * 0.08, a.s * 0.8, a.s * 0.15);
  ctx.fillStyle = "#ffe74c";
  ctx.beginPath(); ctx.arc(a.s * 0.22, a.s * 0.15, a.s * 0.09, 0, Math.PI * 2); ctx.fill();
}

function drawFlag(ctx, a) {
  ctx.strokeStyle = "#e8e2d0"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-a.s * 0.4, a.s * 0.56); ctx.lineTo(-a.s * 0.4, -a.s * 0.66); ctx.stroke();
  ctx.fillStyle = a.c;
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.4, -a.s * 0.66);
  ctx.quadraticCurveTo(a.s * 0.1, -a.s * 0.8, a.s * 0.58, -a.s * 0.52);
  ctx.quadraticCurveTo(a.s * 0.1, -a.s * 0.34, -a.s * 0.4, -a.s * 0.24);
  ctx.closePath(); ctx.fill(); ink(ctx); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath(); ctx.arc(a.s * 0.02, -a.s * 0.5, a.s * 0.11, 0, Math.PI * 2); ctx.fill();
}

function drawFish(ctx, a) {
  ctx.fillStyle = a.c;
  ctx.beginPath(); ctx.ellipse(0, 0, a.s * 0.56, a.s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ink(ctx); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.5, 0);
  ctx.lineTo(-a.s * 0.86, -a.s * 0.34);
  ctx.lineTo(-a.s * 0.86, a.s * 0.34);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(20,12,40,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(a.s * 0.18, 0, a.s * 0.24, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = "#14102a";
  ctx.beginPath(); ctx.arc(a.s * 0.36, -a.s * 0.08, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < a.dots; i++) {
    ctx.beginPath();
    ctx.arc(-a.s * 0.1 + i * a.s * 0.16, a.s * 0.1, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBottle(ctx, a) {
  ctx.fillStyle = a.c;
  roundRect(ctx, -a.s * 0.3, -a.s * 0.12, a.s * 0.6, a.s * 0.68, a.s * 0.16);
  ctx.fill(); ink(ctx); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-a.s * 0.3, -a.s * 0.1);
  ctx.quadraticCurveTo(-a.s * 0.12, -a.s * 0.34, -a.s * 0.12, -a.s * 0.56);
  ctx.lineTo(a.s * 0.12, -a.s * 0.56);
  ctx.quadraticCurveTo(a.s * 0.12, -a.s * 0.34, a.s * 0.3, -a.s * 0.1);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c98d4b";
  ctx.fillRect(-a.s * 0.13, -a.s * 0.7, a.s * 0.26, a.s * 0.16);
  ctx.fillStyle = "#fff6d8";
  roundRect(ctx, -a.s * 0.2, a.s * 0.08, a.s * 0.4, a.s * 0.3, 3);
  ctx.fill();
}

const ANCHOR_PAINTERS = {
  lantern: drawLantern, crate: drawCrate, jar: drawJar, fruit: drawFruit,
  cup: drawCup, sign: drawSign, bird: drawBird, flower: drawFlower,
  boat: drawBoat, book: drawBook, mushroom: drawMushroom, window: drawWindow,
  star: drawStar, shell: drawShell, candle: drawCandle, hat: drawHat,
  flag: drawFlag, fish: drawFish, bottle: drawBottle,
};

export function drawAnchor(ctx, anchor) {
  const painter = ANCHOR_PAINTERS[anchor.kind] || drawLantern;
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(anchor.rot || 0);
  ctx.scale(anchor.flip || 1, 1);
  // soft contact shadow so objects sit on their perch
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath();
  ctx.ellipse(0, anchor.s * 0.58, anchor.s * 0.5, anchor.s * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  painter(ctx, anchor);
  ctx.restore();
}

// Paint one whole panel (backdrop + anchors) into any 2d context whose
// origin is the panel's top-left, at PANEL_W x PANEL_H logical units.
export function paintPanel(ctx, scene, deco, anchors) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PANEL_W, PANEL_H);
  ctx.clip();
  paintBackdrop(ctx, scene, deco);
  const ordered = anchors.slice().sort((p, q) => p.y - q.y);
  for (const anchor of ordered) drawAnchor(ctx, anchor);
  ctx.restore();
}
