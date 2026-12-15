// difference-injector.js — the grammar of what changed in 4 seconds.
// Every difference belongs to an explicit tier, shown to the player as
// the challenge chip so difficulty is legible, never arbitrary:
//   T1 add/remove      — an object appears or vanishes between slices
//   T2 same-silhouette — colour swap, flipped, lit/unlit, kind swap
//   T3 property-only   — count of dots, slight shift, shrink, tilt
// Fairness contract: each difference keeps an anchor cue (a unique
// edge, colour or shape), sits away from the border, and keeps at
// least 64px from every other difference. Coordinates are recorded at
// plant time, so hit-testing is exact on either panel. A mutation
// that would paint zero changed pixels on its host kind (dots on a
// painter with no dots, flipping a symmetric painter, recolouring an
// unlit glow) is remapped to a visible change of the same tier, so
// every planted difference can actually be seen and found.

import { ANCHOR_PALETTE, PANEL_W, PANEL_H } from "./scene-painters.js";

export const TIER_NAMES = {
  T1: "add/remove",
  T2: "swap",
  T3: "property-only",
};

const KIND_SWAPS = {
  lantern: "candle", candle: "lantern", jar: "bottle", bottle: "jar",
  cup: "fruit", fruit: "cup", crate: "book", book: "crate",
  bird: "fish", fish: "bird", flower: "mushroom", mushroom: "flower",
  hat: "shell", shell: "hat", flag: "sign", sign: "flag",
  star: "window", window: "star", boat: "crate",
};

function otherColor(rng, current) {
  const choices = ANCHOR_PALETTE.filter((c) => c !== current);
  return rng.pick(choices);
}

// Which painters actually draw the `dots` count. Mushroom spots are
// capped at four, so its count only shows while dots stays under 3
// (the mutation then adds one spot instead of hitting the cap).
const DOT_PAINTERS = new Set(["crate", "jar", "sign", "book", "fish"]);
function dotsPaint(anchor) {
  return DOT_PAINTERS.has(anchor.kind) ||
    (anchor.kind === "mushroom" && anchor.dots < 3);
}

// Which painters look different mirrored. Lantern, window, star,
// shell and bottle are symmetric; a lit candle is too (its smoke
// curl only shows unlit), and a jar's dot grid mirrors onto itself
// whenever the count is even.
function flipPaints(anchor) {
  if (["lantern", "window", "star", "shell", "bottle"].includes(anchor.kind)) return false;
  if (anchor.kind === "candle" && anchor.lit) return false;
  if (anchor.kind === "jar" && anchor.dots % 2 === 0) return false;
  return true;
}

// Glow kinds paint their colour only while lit; unlit they are grey,
// so a plain recolour of an unlit one would change no pixel.
function colourPaints(anchor) {
  return !(["lantern", "window", "star"].includes(anchor.kind) && !anchor.lit);
}

// Deterministic next palette colour: remaps must not consume RNG
// draws the original mode would not have, or every later difference
// in the scene would reshuffle for the same seed.
function nextColor(current) {
  const at = ANCHOR_PALETTE.indexOf(current);
  return ANCHOR_PALETTE[(at + 1) % ANCHOR_PALETTE.length];
}

function nearColor(hex) {
  // A T3 nudge: same family, visibly duller — fair under the loupe.
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * 0.55 + 40);
  const g = Math.round(((n >> 8) & 255) * 0.55 + 40);
  const b = Math.round((n & 255) * 0.55 + 70);
  return `rgb(${r},${g},${b})`;
}

// How many of each tier a scene plants, by scene index (0 = warm-up).
export function tierPlanForScene(sceneIndex, total) {
  const t3Share = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65][Math.min(sceneIndex, 5)];
  const t1Share = [0.45, 0.38, 0.3, 0.25, 0.2, 0.15][Math.min(sceneIndex, 5)];
  let t3 = Math.max(1, Math.round(total * t3Share));
  let t1 = Math.max(1, Math.round(total * t1Share));
  let t2 = total - t1 - t3;
  if (t2 < 1) { t2 = 1; t3 = total - t1 - t2; }
  return { T1: t1, T2: t2, T3: t3 };
}

export function tierChipText(sceneIndex, total) {
  const plan = tierPlanForScene(sceneIndex, total);
  return `Challenge: ${plan.T1}× T1 add/remove · ${plan.T2}× T2 swap · ${plan.T3}× T3 property-only`;
}

// Apply one mutation to a cloned anchor; returns a human label.
function mutateAnchor(rng, tier, anchor) {
  if (tier === "T1") {
    if (rng.chance(0.62)) return { removed: true, label: `the ${anchor.kind} vanished` };
    return { added: true, label: `a ${anchor.kind} appeared` };
  }
  if (tier === "T2") {
    const mode = rng.int(0, 3);
    if (mode === 0) {
      anchor.c = otherColor(rng, anchor.c);
      if (!colourPaints(anchor)) {
        // Unlit glow: light it (in its new colour) so the swap shows.
        anchor.lit = true;
        return { label: `the ${anchor.kind} lit up` };
      }
      return { label: `the ${anchor.kind} changed colour` };
    }
    if (mode === 1) {
      if (flipPaints(anchor)) {
        anchor.flip = -(anchor.flip || 1);
        return { label: `the ${anchor.kind} turned around` };
      }
      // Symmetric painter: a mirror would be pixel-identical, so the
      // swap becomes a colour change (or lighting an unlit glow).
      if (!colourPaints(anchor)) {
        anchor.lit = true;
        return { label: `the ${anchor.kind} lit up` };
      }
      anchor.c = nextColor(anchor.c);
      return { label: `the ${anchor.kind} changed colour` };
    }
    if (mode === 2 && ["lantern", "candle", "window", "star"].includes(anchor.kind)) {
      anchor.lit = !anchor.lit;
      return { label: anchor.lit ? `the ${anchor.kind} lit up` : `the ${anchor.kind} went dark` };
    }
    const swapped = KIND_SWAPS[anchor.kind] || "lantern";
    const before = anchor.kind;
    anchor.kind = swapped;
    return { label: `the ${before} became a ${swapped}` };
  }
  const mode = rng.int(0, 3);
  if (mode === 0) {
    if (dotsPaint(anchor)) {
      if (anchor.dots >= 4) {
        anchor.dots -= 2;
        return { label: `the ${anchor.kind} lost some marks` };
      }
      anchor.dots += 1;
      return { label: `the ${anchor.kind} gained a mark` };
    }
    // This painter shows no dot count, so the property change
    // becomes a shrink or a sideways shuffle instead (chosen by id,
    // no extra RNG draw, so the seed stream is unchanged).
    if (anchor.id % 2 === 0) {
      anchor.s = Math.round(anchor.s * 0.76);
      return { label: `the ${anchor.kind} shrank` };
    }
    anchor.x += anchor.x < PANEL_W / 2 ? 17 : -17;
    return { label: `the ${anchor.kind} shuffled sideways` };
  }
  if (mode === 1) {
    anchor.x += rng.chance(0.5) ? 17 : -17;
    return { label: `the ${anchor.kind} shuffled sideways` };
  }
  if (mode === 2) {
    anchor.s = Math.round(anchor.s * 0.76);
    return { label: `the ${anchor.kind} shrank` };
  }
  anchor.rot = (anchor.rot || 0) + (rng.chance(0.5) ? 0.24 : -0.24);
  anchor.c = nearColor(anchor.c.startsWith("#") ? anchor.c : "#ffb52e");
  return { label: `the ${anchor.kind} tilted and dulled` };
}

// Plant `total` differences: returns the t+4s anchor list plus the
// recorded difference list used for hit-testing, rings and hints.
export function plantDifferences(scene, sceneIndex, anchors, rng) {
  const total = scene.diffs;
  const plan = tierPlanForScene(sceneIndex, total);
  const tiers = [
    ...Array(plan.T1).fill("T1"),
    ...Array(plan.T2).fill("T2"),
    ...Array(plan.T3).fill("T3"),
  ];
  const candidates = rng.shuffle(anchors.filter(
    (a) => a.x > 44 && a.x < PANEL_W - 44 && a.y > 52 && a.y < PANEL_H - 40,
  ));
  const later = anchors.map((a) => ({ ...a }));
  const differences = [];
  for (const tier of tiers) {
    const host = candidates.find((a) =>
      !differences.some((d) => d.anchorId === a.id) &&
      differences.every((d) => Math.hypot(d.x - a.x, d.y - a.y) >= 64));
    if (!host) break;
    const target = later.find((a) => a.id === host.id);
    const result = mutateAnchor(rng, tier, target);
    if (result.removed) {
      const at = later.indexOf(target);
      later.splice(at, 1);
    }
    if (result.added) {
      // The t slice lacks it: hide it from the "before" panel instead.
      host.hiddenInBefore = true;
    }
    differences.push({
      id: differences.length,
      anchorId: host.id,
      tier,
      kind: host.kind,
      x: host.x,
      y: host.y,
      radius: Math.max(30, host.s * 1.05),
      label: result.label,
      found: false,
      foundAt: 0,
    });
  }
  const before = anchors.filter((a) => !a.hiddenInBefore).map((a) => ({ ...a }));
  for (const a of anchors) delete a.hiddenInBefore;
  return { before, later, differences, plan };
}

// Exact fair hit test: a click on either panel, in panel coordinates.
export function differenceAt(differences, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const d of differences) {
    if (d.found) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.radius && dist < bestDist) { best = d; bestDist = dist; }
  }
  return best;
}

// Sonar hint target: quadrant of an unfound difference. The hint
// sweeps a quadrant and never pinpoints the object itself.
export function sonarQuadrant(differences, rng) {
  const open = differences.filter((d) => !d.found);
  if (!open.length) return null;
  // Accept a seeded rng object or a plain () => [0,1) function.
  const roll = typeof rng === "function" ? rng() : rng.float();
  const d = open[Math.min(open.length - 1, Math.floor(roll * open.length))];
  return {
    col: d.x < PANEL_W / 2 ? 0 : 1,
    row: d.y < PANEL_H / 2 ? 0 : 1,
    tier: d.tier,
  };
}
