// game-loop.js — state, clock, scoring, input and procedural sound.
// The hunt: two slices of one place, t and t+4s. Click either panel
// where time changed something; rings mirror on both panels, the
// counter ticks down, streaks pay, misclicks cost 5 seconds, sonar
// hints sweep a quadrant for 8 seconds and never pinpoint. Seeded
// scenes replay exactly, so every hunt can be shared and retried.

import { makeRng, dailySeedText, randomSeedText } from "./seeded-rng.js";
import { SCENES, PANEL_W, PANEL_H, buildSceneAnchors, buildDecoration } from "./scene-painters.js";
import { plantDifferences, differenceAt, sonarQuadrant, TIER_NAMES } from "./difference-injector.js";
import {
  VIEW, locatePanelPoint, makePanelCanvas, renderSlices, drawTwinFrame, burstAt,
} from "./twin-renderer.js";
import {
  grabHud, refreshHud, drawSceneSelect, sceneCardAt, drawEndCard,
  drawFindToast, starsForRun,
} from "./hud-and-screens.js";

const canvas = document.getElementById("twin-canvas");
const ctx = canvas.getContext("2d");
const hud = grabHud();
const params = new URLSearchParams(location.search);

const state = {
  screen: "hunt", // hunt | select | complete | timeup
  sceneIndex: 0,
  scene: SCENES[0],
  seedText: params.get("seed") || dailySeedText(),
  before: [], later: [], deco: [], differences: [],
  secondsLeft: SCENES[0].seconds,
  score: 0, streak: 1, clicks: 0, misses: 0,
  hintsLeft: 3, hintsUsed: 0,
  loupe: null, keyboardCursor: null, blinking: false,
  sonar: null, particles: [], lastMiss: null, toast: null,
  shakeUntil: 0, starsByScene: {}, demo: params.get("demo") || "",
  leftCanvas: makePanelCanvas(), rightCanvas: makePanelCanvas(),
};

// ---------- procedural WebAudio: chime, thud, ping, fanfare ----------
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function tone(freq, at, dur, type = "sine", gain = 0.16) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + at;
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
function playFindChime(streak) {
  const base = 660 + Math.min(streak, 8) * 55;
  tone(base, 0, 0.28, "triangle", 0.2);
  tone(base * 1.5, 0.07, 0.34, "triangle", 0.16);
  tone(base * 2, 0.14, 0.4, "sine", 0.12);
}
function playMissThud() { tone(120, 0, 0.22, "sine", 0.28); tone(84, 0.02, 0.26, "triangle", 0.2); }
function playSonarPing() {
  tone(1180, 0, 0.5, "sine", 0.14);
  tone(1180, 0.34, 0.5, "sine", 0.09);
}
function playFanfare() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.5, "triangle", 0.18));
  tone(1319, 0.55, 0.8, "sine", 0.14);
}

// ---------- scene setup ----------
function startScene(sceneIndex, seedText) {
  state.sceneIndex = ((sceneIndex % SCENES.length) + SCENES.length) % SCENES.length;
  state.scene = SCENES[state.sceneIndex];
  if (seedText) state.seedText = seedText;
  const rng = makeRng(`${state.seedText}:${state.scene.id}`);
  const anchors = buildSceneAnchors(state.scene, rng, 34 + state.sceneIndex * 3);
  state.deco = buildDecoration(state.scene, rng, 150 + state.sceneIndex * 22);
  const planted = plantDifferences(state.scene, state.sceneIndex, anchors, rng);
  state.before = planted.before;
  state.later = planted.later;
  state.differences = planted.differences;
  state.secondsLeft = state.scene.seconds;
  state.clicks = 0;
  state.misses = 0;
  state.hintsLeft = 3;
  state.hintsUsed = 0;
  state.streak = 1;
  state.sonar = null;
  state.lastMiss = null;
  state.toast = null;
  state.particles = [];
  state.screen = "hunt";
  renderSlices(state);
  refreshHud(hud, state);
}

function foundCount() { return state.differences.filter((d) => d.found).length; }

function finishScene(won) {
  state.screen = won ? "complete" : "timeup";
  if (won) {
    state.score += Math.round(state.secondsLeft) * 10;
    const stars = starsForRun(state);
    state.starsByScene[state.sceneIndex] =
      Math.max(state.starsByScene[state.sceneIndex] || 0, stars);
    playFanfare();
  }
  refreshHud(hud, state);
}

// ---------- hunting ----------
function huntAt(point, now) {
  if (state.screen !== "hunt" || !point) return;
  state.clicks++;
  const hit = differenceAt(state.differences, point.x, point.y);
  if (hit) {
    hit.found = true;
    hit.foundAt = now;
    const tierPay = { T1: 100, T2: 150, T3: 250 }[hit.tier];
    const gained = tierPay + (state.streak - 1) * 25;
    state.score += gained;
    state.toast = {
      text: `Found (${hit.tier} ${TIER_NAMES[hit.tier]}): ${hit.label} · +${gained}`,
      at: now,
    };
    burstAt(state, hit, now);
    playFindChime(state.streak);
    state.streak = Math.min(state.streak + 1, 9);
    if (foundCount() === state.differences.length) finishScene(true);
  } else {
    state.misses++;
    state.streak = 1;
    state.score = Math.max(0, state.score - 25);
    state.secondsLeft = Math.max(0, state.secondsLeft - 5);
    state.lastMiss = { side: point.side || "left", x: point.x, y: point.y, at: now };
    state.shakeUntil = now + 320;
    state.toast = { text: "Nothing changed there — 5 seconds gone.", at: now };
    playMissThud();
    if (state.secondsLeft <= 0) finishScene(false);
  }
  refreshHud(hud, state);
}

function fireSonar(now) {
  if (state.screen !== "hunt" || state.hintsLeft <= 0) return;
  const quadrant = sonarQuadrant(state.differences, Math.random);
  if (!quadrant) return;
  state.hintsLeft--;
  state.hintsUsed++;
  state.streak = 1;
  state.secondsLeft = Math.max(0, state.secondsLeft - 8);
  state.sonar = { ...quadrant, startedAt: now };
  state.toast = {
    text: `Sonar: a ${quadrant.tier} change hides in that quadrant (−8s).`,
    at: now,
  };
  playSonarPing();
  if (state.secondsLeft <= 0) finishScene(false);
  refreshHud(hud, state);
}

// ---------- pointer + keyboard ----------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: ((event.clientX - rect.left) / rect.width) * VIEW.canvasW,
    py: ((event.clientY - rect.top) / rect.height) * VIEW.canvasH,
  };
}

canvas.addEventListener("pointermove", (event) => {
  const { px, py } = canvasPoint(event);
  const at = locatePanelPoint(px, py);
  state.loupe = at ? { x: at.x, y: at.y } : null;
});
canvas.addEventListener("pointerleave", () => { state.loupe = null; });

canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  const { px, py } = canvasPoint(event);
  const now = performance.now();
  if (state.screen === "select") {
    const picked = sceneCardAt(px, py);
    if (picked >= 0) startScene(picked);
    return;
  }
  if (state.screen === "complete") { startScene(state.sceneIndex + 1); return; }
  if (state.screen === "timeup") { startScene(state.sceneIndex); return; }
  huntAt(locatePanelPoint(px, py), now);
});

window.addEventListener("keydown", (event) => {
  const now = performance.now();
  if (event.code === "Space") {
    state.blinking = true;
    event.preventDefault();
    return;
  }
  ensureAudio();
  const key = event.key.toLowerCase();
  if (state.screen === "select" && key >= "1" && key <= "6") {
    startScene(Number(key) - 1);
    return;
  }
  if (key === "escape") { state.screen = "select"; refreshHud(hud, state); return; }
  if (key === "r") { startScene(state.sceneIndex); return; }
  if (key === "h") { fireSonar(now); return; }
  if (key === "enter") {
    if (state.screen === "complete") startScene(state.sceneIndex + 1);
    else if (state.screen === "timeup") state.screen = "select";
    else if (state.keyboardCursor) huntAt({ ...state.keyboardCursor, side: "left" }, now);
    refreshHud(hud, state);
    return;
  }
  const step = event.shiftKey ? 6 : 18;
  const moves = {
    arrowleft: [-step, 0], arrowright: [step, 0],
    arrowup: [0, -step], arrowdown: [0, step],
    a: [-step, 0], d: [step, 0], w: [0, -step], s: [0, step],
  };
  if (moves[key] && state.screen === "hunt") {
    if (!state.keyboardCursor) {
      state.keyboardCursor = { x: PANEL_W / 2, y: PANEL_H / 2 };
    }
    state.keyboardCursor.x = Math.min(PANEL_W - 8, Math.max(8, state.keyboardCursor.x + moves[key][0]));
    state.keyboardCursor.y = Math.min(PANEL_H - 8, Math.max(8, state.keyboardCursor.y + moves[key][1]));
    state.loupe = { ...state.keyboardCursor };
    event.preventDefault();
  }
});
window.addEventListener("keyup", (event) => {
  if (event.code === "Space") state.blinking = false;
});

document.getElementById("hint-button").addEventListener("click", () => {
  ensureAudio();
  fireSonar(performance.now());
});
document.getElementById("scene-button").addEventListener("click", () => {
  state.screen = "select";
  refreshHud(hud, state);
});
document.getElementById("seed-button").addEventListener("click", () => {
  state.score = 0;
  startScene(state.sceneIndex, randomSeedText());
});
document.getElementById("restart-button").addEventListener("click", () => {
  startScene(state.sceneIndex);
});

// ---------- deterministic demo frames for screenshots ----------
function applyDemo(mode) {
  const now = performance.now();
  const markFound = (count) => {
    // Spread the found rings across the panel for a readable cover.
    const sorted = state.differences.slice().sort((a, b) => a.x - b.x);
    const picks = [];
    for (let i = 0; i < count; i++) {
      picks.push(sorted[Math.floor(((i + 0.5) / count) * sorted.length)]);
    }
    for (const d of new Set(picks)) { d.found = true; d.foundAt = now - 900; }
    return picks.length;
  };
  if (mode === "cover") {
    startScene(0, "20261215");
    markFound(4);
    state.score = 1250;
    state.streak = 5;
    state.clicks = 5;
    state.secondsLeft = 47;
    const open = state.differences.find((d) => !d.found);
    state.loupe = open
      ? { x: Math.min(PANEL_W - 84, Math.max(84, open.x + 58)), y: Math.min(PANEL_H - 84, Math.max(96, open.y - 6)) }
      : { x: 420, y: 300 };
    state.toast = { text: "Found (T2 swap): the lantern went dark · +275", at: now };
  } else if (mode === "harbour") {
    startScene(1, "20261215");
    markFound(3);
    state.score = 860;
    state.streak = 4;
    state.clicks = 4;
    state.secondsLeft = 63;
    state.hintsLeft = 2;
    state.hintsUsed = 1;
    const quadrant = sonarQuadrant(state.differences, () => 0);
    state.sonar = { ...quadrant, startedAt: now - 700 };
    state.toast = { text: "Sonar: a T2 change hides in that quadrant (−8s).", at: now };
  } else if (mode === "complete") {
    startScene(2, "20261215");
    for (const d of state.differences) { d.found = true; d.foundAt = now - 900; }
    state.score = 2140;
    state.streak = 6;
    state.clicks = state.differences.length + 1;
    state.misses = 1;
    state.secondsLeft = 58;
    state.screen = "complete";
    state.starsByScene = { 0: 3, 1: 2, 2: 3 };
  } else if (mode === "select") {
    startScene(0, "20261215");
    state.starsByScene = { 0: 3, 1: 2 };
    state.screen = "select";
  }
  refreshHud(hud, state);
}

// ---------- main loop ----------
let lastTick = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  if (state.screen === "hunt" && !state.demo) {
    state.secondsLeft -= dt;
    if (state.secondsLeft <= 0) {
      state.secondsLeft = 0;
      finishScene(foundCount() === state.differences.length);
    }
    refreshHud(hud, state);
  }
  if (state.demo === "harbour" && state.sonar) {
    state.sonar.startedAt = now - 700; // hold the sweep for the shot
  }
  if (state.demo && state.toast) state.toast.at = now; // hold the toast too
  drawTwinFrame(ctx, state, now);
  if (state.screen === "select") drawSceneSelect(ctx, state);
  if (state.screen === "complete" || state.screen === "timeup") drawEndCard(ctx, state);
  drawFindToast(ctx, state, now);
  requestAnimationFrame(frame);
}

const startIndex = Math.min(5, Math.max(0, Number(params.get("scene") || 0) || 0));
if (state.demo) applyDemo(state.demo);
else startScene(startIndex);
requestAnimationFrame(frame);

// A tiny read-only handle so automated play-tests can verify the hunt
// (clicks on both panels, counter, timer, hint) without guessing pixels.
window.__fourSecondsLater = {
  state: () => ({
    screen: state.screen,
    scene: state.scene.id,
    found: foundCount(),
    total: state.differences.length,
    secondsLeft: Math.round(state.secondsLeft),
    score: state.score,
    hintsLeft: state.hintsLeft,
    differences: state.differences.map((d) => ({
      x: Math.round(d.x), y: Math.round(d.y), tier: d.tier, found: d.found,
    })),
  }),
};
