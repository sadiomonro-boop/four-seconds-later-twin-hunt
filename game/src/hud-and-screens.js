// hud-and-screens.js — the readable frame around the hunt.
// Big found/remain counter, reddening clock, tier challenge chip,
// score/streak/seed chips, the scene-select wall, the level-complete
// card with stars, and the "what changed" toast after each find.

import { SCENES } from "./scene-painters.js";
import { tierChipText } from "./difference-injector.js";
import { VIEW } from "./twin-renderer.js";

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function grabHud() {
  return {
    sceneLine: document.getElementById("scene-line"),
    found: document.getElementById("found-count"),
    remain: document.getElementById("remain-count"),
    clock: document.getElementById("clock"),
    clockBar: document.getElementById("clock-bar"),
    tierChip: document.getElementById("tier-chip"),
    scoreChip: document.getElementById("score-chip"),
    streakChip: document.getElementById("streak-chip"),
    seedChip: document.getElementById("seed-chip"),
    hintButton: document.getElementById("hint-button"),
  };
}

export function refreshHud(hud, state) {
  const found = state.differences.filter((d) => d.found).length;
  const total = state.differences.length;
  hud.sceneLine.textContent =
    `Scene ${state.sceneIndex + 1}/6 · ${state.scene.name} — what changed in 4 seconds?`;
  hud.found.textContent = `${found} of ${total} found`;
  hud.remain.textContent = total - found === 1 ? "1 remains" : `${total - found} remain`;
  hud.clock.textContent = formatClock(state.secondsLeft);
  // Time pressure you can feel: amber under 40% left, red under 20s.
  const pressure = state.secondsLeft <= 20 ? "low"
    : state.secondsLeft <= state.scene.seconds * 0.4 ? "warn" : "";
  hud.clock.className = pressure;
  hud.clockBar.className = pressure;
  hud.clockBar.style.width = `${Math.max(0, (state.secondsLeft / state.scene.seconds) * 100)}%`;
  hud.tierChip.textContent =
    `${tierChipText(state.sceneIndex, total)} · ${state.scene.tierMix}`;
  hud.scoreChip.textContent = `Score ${state.score}`;
  hud.streakChip.textContent = state.streak > 1
    ? `Streak ×${state.streak}${state.hintsUsed === 0 ? " · hint-free run!" : ""}`
    : "Streak ×1";
  hud.seedChip.textContent = `Seed ${state.seedText} · replayable`;
  hud.hintButton.textContent = state.hintsLeft > 0
    ? `Sonar hint (−8s) · ${state.hintsLeft} left`
    : "Sonar hint · none left";
  hud.hintButton.disabled = state.hintsLeft <= 0 || state.screen !== "hunt";
}

function dimStage(ctx) {
  ctx.fillStyle = "rgba(8,5,24,0.72)";
  ctx.fillRect(0, 0, VIEW.canvasW, VIEW.canvasH);
}

function card(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fill();
  ctx.restore();
}

function centred(ctx, text, x, y, font, color) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Scene-select wall: six hunts, rising counts, tier mix on each card.
export function drawSceneSelect(ctx, state) {
  dimStage(ctx);
  centred(ctx, "CHOOSE YOUR FOUR SECONDS", VIEW.canvasW / 2, 66,
    "800 38px 'Trebuchet MS', Verdana, sans-serif", "#ffd76a");
  centred(ctx, "Same place, two slices of time. Click what changed — on either panel.",
    VIEW.canvasW / 2, 98, "600 18px 'Trebuchet MS', Verdana, sans-serif", "#cfc6ff");
  const cardW = 372, cardH = 168, gap = 22;
  const x0 = (VIEW.canvasW - cardW * 3 - gap * 2) / 2;
  SCENES.forEach((scene, i) => {
    const x = x0 + (i % 3) * (cardW + gap);
    const y = 126 + Math.floor(i / 3) * (cardH + gap);
    const grad = ctx.createLinearGradient(x, y, x, y + cardH);
    grad.addColorStop(0, scene.sky[1]);
    grad.addColorStop(1, scene.sky[0]);
    card(ctx, x, y, cardW, cardH, grad);
    ctx.strokeStyle = i === state.sceneIndex ? "#ffd76a" : "rgba(255,255,255,0.35)";
    ctx.lineWidth = i === state.sceneIndex ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 20); ctx.stroke();
    const stars = state.starsByScene[i] || 0;
    centred(ctx, `${i + 1}. ${scene.name}`, x + cardW / 2, y + 44,
      "800 26px 'Trebuchet MS', Verdana, sans-serif", "#ffffff");
    centred(ctx, scene.place, x + cardW / 2, y + 72,
      "600 16px 'Trebuchet MS', Verdana, sans-serif", scene.accent);
    centred(ctx, `${scene.diffs} differences · ${formatClock(scene.seconds)} on the clock`,
      x + cardW / 2, y + 104, "700 17px 'Trebuchet MS', Verdana, sans-serif", "#efeaff");
    centred(ctx, scene.tierMix, x + cardW / 2, y + 130,
      "600 15px 'Trebuchet MS', Verdana, sans-serif", "#cfc6ff");
    centred(ctx, stars ? "★".repeat(stars) + "☆".repeat(3 - stars) : "☆☆☆  not cleared yet",
      x + cardW / 2, y + 156, "700 17px 'Trebuchet MS', Verdana, sans-serif", "#ffd76a");
  });
  centred(ctx, "Click a card (or press 1–6). Every seed replays exactly — share yours.",
    VIEW.canvasW / 2, VIEW.canvasH - 18,
    "600 16px 'Trebuchet MS', Verdana, sans-serif", "#9d94c8");
}

// Which scene card is under a canvas point, for clicks on the wall.
export function sceneCardAt(px, py) {
  const cardW = 372, cardH = 168, gap = 22;
  const x0 = (VIEW.canvasW - cardW * 3 - gap * 2) / 2;
  for (let i = 0; i < SCENES.length; i++) {
    const x = x0 + (i % 3) * (cardW + gap);
    const y = 126 + Math.floor(i / 3) * (cardH + gap);
    if (px >= x && px <= x + cardW && py >= y && py <= y + cardH) return i;
  }
  return -1;
}

export function starsForRun(state) {
  let stars = 1;
  if (state.secondsLeft >= state.scene.seconds * 0.25 && state.misses <= 3) stars = 2;
  if (state.secondsLeft >= state.scene.seconds * 0.45 && state.misses <= 1 && state.hintsUsed === 0) stars = 3;
  return stars;
}

// Level-complete / time-up card over the still-visible twins.
export function drawEndCard(ctx, state) {
  dimStage(ctx);
  const won = state.screen === "complete";
  const w = 620, h = 348;
  const x = (VIEW.canvasW - w) / 2, y = (VIEW.canvasH - h) / 2;
  card(ctx, x, y, w, h, won ? "#fff6d8" : "#2a2148");
  ctx.strokeStyle = won ? "#ffb52e" : "#ff6b5e";
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.stroke();
  const ink = won ? "#3a2405" : "#efeaff";
  const soft = won ? "#8a5a10" : "#cfc6ff";
  centred(ctx, won ? "TIME, CAUGHT!" : "THE MOMENT SLIPPED AWAY",
    VIEW.canvasW / 2, y + 62, "800 38px 'Trebuchet MS', Verdana, sans-serif", ink);
  centred(ctx, `${state.scene.name} · seed ${state.seedText}`,
    VIEW.canvasW / 2, y + 94, "600 17px 'Trebuchet MS', Verdana, sans-serif", soft);
  if (won) {
    const stars = starsForRun(state);
    centred(ctx, "★".repeat(stars) + "☆".repeat(3 - stars),
      VIEW.canvasW / 2, y + 152, "800 54px 'Trebuchet MS', Verdana, sans-serif", "#ffb52e");
  }
  const found = state.differences.filter((d) => d.found).length;
  const accuracy = state.clicks ? Math.round((found / state.clicks) * 100) : 100;
  const byTier = ["T1", "T2", "T3"].map((tier) => {
    const got = state.differences.filter((d) => d.tier === tier && d.found).length;
    const all = state.differences.filter((d) => d.tier === tier).length;
    return `${tier} ${got}/${all}`;
  }).join(" · ");
  const lines = [
    `Found ${found} of ${state.differences.length} differences (${byTier})`,
    `Time left ${formatClock(state.secondsLeft)} · accuracy ${accuracy}% · misses ${state.misses}`,
    `Sonar hints used ${state.hintsUsed} · score ${state.score}`,
  ];
  lines.forEach((line, i) => {
    centred(ctx, line, VIEW.canvasW / 2, y + 196 + i * 32,
      "700 19px 'Trebuchet MS', Verdana, sans-serif", ink);
  });
  centred(ctx, won
    ? "Press Enter for the next scene · R replays this seed"
    : "Press R to retry this seed · Enter picks another scene",
    VIEW.canvasW / 2, y + h - 26, "700 16px 'Trebuchet MS', Verdana, sans-serif", soft);
}

// Small toast naming the change just found ("the lantern went dark").
export function drawFindToast(ctx, state, now) {
  const toast = state.toast;
  if (!toast || now - toast.at > 2200) return;
  const fade = Math.min(1, (2200 - (now - toast.at)) / 500);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = "800 19px 'Trebuchet MS', Verdana, sans-serif";
  const w = ctx.measureText(toast.text).width + 44;
  const x = (VIEW.canvasW - w) / 2;
  ctx.fillStyle = "rgba(20,14,48,0.92)";
  ctx.beginPath(); ctx.roundRect(x, VIEW.canvasH - 52, w, 40, 12); ctx.fill();
  ctx.strokeStyle = "#ffd76a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  ctx.textAlign = "center";
  ctx.fillText(toast.text, VIEW.canvasW / 2, VIEW.canvasH - 25);
  ctx.restore();
}
