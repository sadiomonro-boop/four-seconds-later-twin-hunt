// twin-renderer.js — draws the two time slices and everything that
// lives on top of them: mirrored find-rings with an overshoot pop,
// the linked loupe (one magnifier, both panels at once), the sonar
// quadrant sweep, particle bursts, wrong-click shake, the keyboard
// cursor and the hold-Space blink comparison.

import { PANEL_W, PANEL_H, paintPanel } from "./scene-painters.js";

export const VIEW = {
  canvasW: 1240,
  canvasH: 548,
  panelY: 38,
  panelW: 596,
  panelH: 497,
  leftX: 16,
  rightX: 628,
};

export function panelScale() { return VIEW.panelW / PANEL_W; }

// Canvas pixel -> panel coordinates, or null outside both panels.
export function locatePanelPoint(px, py) {
  const scale = panelScale();
  for (const [side, ox] of [["left", VIEW.leftX], ["right", VIEW.rightX]]) {
    const x = (px - ox) / scale;
    const y = (py - VIEW.panelY) / scale;
    if (x >= 0 && x <= PANEL_W && y >= 0 && y <= PANEL_H) return { side, x, y };
  }
  return null;
}

export function makePanelCanvas() {
  const c = document.createElement("canvas");
  c.width = PANEL_W;
  c.height = PANEL_H;
  return c;
}

// Repaint the two offscreen slices (only when scene/seed changes).
export function renderSlices(state) {
  paintPanel(state.leftCanvas.getContext("2d"), state.scene, state.deco, state.before);
  paintPanel(state.rightCanvas.getContext("2d"), state.scene, state.deco, state.later);
}

function drawPanelFrame(ctx, x, label, sub, accent) {
  ctx.save();
  ctx.fillStyle = "rgba(10,7,28,0.88)";
  ctx.beginPath();
  ctx.roundRect(x - 4, VIEW.panelY - 4, VIEW.panelW + 8, VIEW.panelH + 8, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = "800 21px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 2, 27);
  ctx.fillStyle = "#cfc6ff";
  ctx.font = "600 15px 'Trebuchet MS', Verdana, sans-serif";
  ctx.fillText(sub, x + 64, 27);
  ctx.restore();
}

function drawFindRing(ctx, ox, d, now) {
  const scale = panelScale();
  const cx = ox + d.x * scale;
  const cy = VIEW.panelY + d.y * scale;
  const age = Math.min(1, (now - d.foundAt) / 420);
  const pop = 1 + Math.sin(age * Math.PI) * 0.45 * (1 - age * 0.6);
  const r = d.radius * scale * pop;
  ctx.save();
  ctx.shadowColor = "rgba(255,215,106,0.95)";
  ctx.shadowBlur = 16;
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ff5964";
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath(); ctx.arc(cx, cy - r - 6, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSonar(ctx, state, now) {
  const hint = state.sonar;
  if (!hint) return;
  const age = (now - hint.startedAt) / 2600;
  if (age >= 1) { state.sonar = null; return; }
  const scale = panelScale();
  for (const ox of [VIEW.leftX, VIEW.rightX]) {
    const qx = ox + hint.col * (PANEL_W / 2) * scale;
    const qy = VIEW.panelY + hint.row * (PANEL_H / 2) * scale;
    const qw = (PANEL_W / 2) * scale;
    const qh = (PANEL_H / 2) * scale;
    ctx.save();
    ctx.beginPath(); ctx.rect(qx, qy, qw, qh); ctx.clip();
    ctx.fillStyle = `rgba(78,205,196,${0.16 * (1 - age)})`;
    ctx.fillRect(qx, qy, qw, qh);
    // sweeping sonar line across the quadrant — a zone, never a pin
    const sweepX = qx + ((age * 1.6) % 1) * qw;
    const grad = ctx.createLinearGradient(sweepX - 70, 0, sweepX, 0);
    grad.addColorStop(0, "rgba(78,205,196,0)");
    grad.addColorStop(1, "rgba(140,255,240,0.75)");
    ctx.fillStyle = grad;
    ctx.fillRect(sweepX - 70, qy, 70, qh);
    ctx.strokeStyle = "rgba(140,255,240,0.9)";
    ctx.lineWidth = 3;
    ctx.strokeRect(qx + 2, qy + 2, qw - 4, qh - 4);
    ctx.restore();
  }
}

function drawLoupe(ctx, state) {
  const at = state.loupe;
  if (!at || state.screen !== "hunt") return;
  const scale = panelScale();
  // Teal/white and smaller than a find-ring's reach, so the lens can
  // never be mistaken for one of the gold/red found markers.
  const radius = 60;
  const zoom = 2.3;
  for (const [ox, slice] of [[VIEW.leftX, state.leftCanvas], [VIEW.rightX, state.rightCanvas]]) {
    const cx = ox + at.x * scale;
    const cy = VIEW.panelY + at.y * scale;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip();
    const srcW = (radius * 2) / (zoom * scale);
    ctx.drawImage(
      slice,
      at.x - srcW / 2, at.y - srcW / 2, srcW, srcW,
      cx - radius, cy - radius, radius * 2, radius * 2,
    );
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "#4ecdc4";
    ctx.lineWidth = 4;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2); ctx.stroke();
    // white crosshair with a dark under-stroke, readable on any scene
    for (const [style, width] of [["rgba(10,7,28,0.8)", 4], ["#ffffff", 2]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 12);
      ctx.stroke();
    }
    // inner glass highlight so the lens reads as glass, not a hole
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, radius - 9, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    // Label on its own dark pill, clear of the lens rim.
    ctx.font = "800 13px 'Trebuchet MS', Verdana, sans-serif";
    const label = "LOUPE ×2.3";
    const pillW = ctx.measureText(label).width + 20;
    const pillX = Math.min(VIEW.canvasW - pillW / 2 - 4, Math.max(pillW / 2 + 4, cx));
    const above = cy - radius - 26 >= VIEW.panelY + 2;
    const pillY = above ? cy - radius - 26 : cy + radius + 6;
    ctx.fillStyle = "rgba(10,7,28,0.88)";
    ctx.beginPath(); ctx.roundRect(pillX - pillW / 2, pillY, pillW, 20, 10); ctx.fill();
    ctx.strokeStyle = "#4ecdc4"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#b8fff6";
    ctx.textAlign = "center";
    ctx.fillText(label, pillX, pillY + 14.5);
    ctx.restore();
  }
}

function drawParticles(ctx, state, now) {
  state.particles = state.particles.filter((p) => now - p.born < 650);
  for (const p of state.particles) {
    const t = (now - p.born) / 650;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * t * 60, p.y + p.vy * t * 60 + t * t * 46, 3.6 * (1 - t) + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function burstAt(state, panelPoint, now) {
  const scale = panelScale();
  const colors = ["#ffd76a", "#ff5964", "#6bf178", "#35a7ff", "#fff6d8"];
  for (const ox of [VIEW.leftX, VIEW.rightX]) {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      state.particles.push({
        x: ox + panelPoint.x * scale,
        y: VIEW.panelY + panelPoint.y * scale,
        vx: Math.cos(angle) * (0.7 + Math.random() * 0.9),
        vy: Math.sin(angle) * (0.7 + Math.random() * 0.9) - 0.4,
        color: colors[i % colors.length],
        born: now,
      });
    }
  }
}

function drawKeyboardCursor(ctx, state) {
  if (!state.keyboardCursor || state.screen !== "hunt") return;
  const scale = panelScale();
  for (const ox of [VIEW.leftX, VIEW.rightX]) {
    const cx = ox + state.keyboardCursor.x * scale;
    const cy = VIEW.panelY + state.keyboardCursor.y * scale;
    ctx.save();
    ctx.strokeStyle = "#6bf178";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy); ctx.lineTo(cx - 12, cy);
    ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 28, cy);
    ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy - 12);
    ctx.moveTo(cx, cy + 12); ctx.lineTo(cx, cy + 28);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMissMark(ctx, state, now) {
  const miss = state.lastMiss;
  if (!miss || now - miss.at > 700) return;
  const scale = panelScale();
  const ox = miss.side === "left" ? VIEW.leftX : VIEW.rightX;
  const cx = ox + miss.x * scale;
  const cy = VIEW.panelY + miss.y * scale;
  ctx.save();
  ctx.strokeStyle = "#ff3b30";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 13); ctx.lineTo(cx + 13, cy + 13);
  ctx.moveTo(cx + 13, cy - 13); ctx.lineTo(cx - 13, cy + 13);
  ctx.stroke();
  ctx.fillStyle = "#ff6b5e";
  ctx.font = "800 19px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("−5s", cx, cy - 22);
  ctx.restore();
}

// One full frame of the twin view.
export function drawTwinFrame(ctx, state, now) {
  ctx.clearRect(0, 0, VIEW.canvasW, VIEW.canvasH);
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.canvasH);
  bg.addColorStop(0, "#241b4a");
  bg.addColorStop(1, "#120e2a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.canvasW, VIEW.canvasH);

  const shake = state.shakeUntil > now
    ? Math.sin(now / 16) * 5 * ((state.shakeUntil - now) / 320)
    : 0;
  ctx.save();
  ctx.translate(shake, 0);

  drawPanelFrame(ctx, VIEW.leftX, "t", `${state.scene.name} — ${state.scene.place}`, "#ffd76a");
  drawPanelFrame(ctx, VIEW.rightX, "t + 4s", "the same place, four seconds later", "#4ecdc4");

  ctx.drawImage(state.leftCanvas, VIEW.leftX, VIEW.panelY, VIEW.panelW, VIEW.panelH);
  // Hold Space: blink the "before" slice over the "after" panel.
  const blinkSource = state.blinking ? state.leftCanvas : state.rightCanvas;
  ctx.drawImage(blinkSource, VIEW.rightX, VIEW.panelY, VIEW.panelW, VIEW.panelH);
  if (state.blinking) {
    ctx.save();
    ctx.fillStyle = "rgba(255,215,106,0.92)";
    ctx.beginPath();
    ctx.roundRect(VIEW.rightX + VIEW.panelW - 196, VIEW.panelY + 12, 182, 34, 9);
    ctx.fill();
    ctx.fillStyle = "#3a2405";
    ctx.font = "800 17px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BLINK: showing t", VIEW.rightX + VIEW.panelW - 105, VIEW.panelY + 35);
    ctx.restore();
  }

  drawSonar(ctx, state, now);
  for (const d of state.differences) {
    if (!d.found) continue;
    drawFindRing(ctx, VIEW.leftX, d, now);
    drawFindRing(ctx, VIEW.rightX, d, now);
  }
  drawMissMark(ctx, state, now);
  drawLoupe(ctx, state);
  drawKeyboardCursor(ctx, state);
  drawParticles(ctx, state, now);
  ctx.restore();
}
