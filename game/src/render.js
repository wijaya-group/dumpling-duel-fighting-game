// DUMPLING DUEL — all drawing: night-market stage, the two dumpling fighters,
// hit sparks, HUD and banners. Canvas 2D only, no images, no fonts from the
// network — every pixel is drawn from code, so the game works fully offline.
import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, MAX_METER, COLORS, ROUND_TIME, FIGHTER_SCALE } from './config.js';
import { makeRng, range } from './rng.js';
import { STATE } from './fighters.js';

const rng = makeRng(20261129);
const STARS = Array.from({ length: 70 }, () => ({ x: rng() * VIEW_W, y: rng() * 260, r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2 }));
const STEAM_VENTS = Array.from({ length: 9 }, (_, i) => ({ x: 180 + i * 115 + range(rng, -30, 30), phase: rng() * Math.PI * 2, size: 14 + rng() * 14 }));
// Background steam wisps rising from the market stalls (deterministic).
const BG_STEAM = Array.from({ length: 6 }, (_, i) => ({ x: 90 + i * 210 + range(rng, -40, 40), phase: rng() * Math.PI * 2, size: 18 + rng() * 16 }));
// Crowd silhouettes watching from behind the steamer (deterministic).
const CROWD = Array.from({ length: 11 }, (_, i) => ({
  x: 70 + i * 112 + range(rng, -26, 26),
  y: 512 + range(rng, -14, 14),
  r: 20 + rng() * 7,
  arm: rng() > 0.62,
  lantern: rng() > 0.86,
}));
const LANTERNS = [
  { x: 150, y: 96, r: 34, sway: 0.9 },
  { x: 1130, y: 96, r: 34, sway: 1.1 },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900, outline = null) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = outline;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---- background: night sky, moon, market stalls, string lights, lanterns ----
export function drawBackground(ctx, frame) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars, gently twinkling.
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(frame * 0.03 + s.tw);
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Big warm moon.
  const moon = ctx.createRadialGradient(1080, 110, 10, 1080, 110, 90);
  moon.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  moon.addColorStop(0.5, 'rgba(255, 236, 170, 0.55)');
  moon.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1080, 110, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffedb0';
  ctx.beginPath(); ctx.arc(1080, 110, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230, 200, 130, 0.5)';
  ctx.beginPath(); ctx.arc(1066, 98, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1094, 122, 6, 0, Math.PI * 2); ctx.fill();

  // Distant buildings with warm lit windows, behind the stalls.
  ctx.fillStyle = '#33184e';
  const buildings = [[300, 350, 150, 130], [880, 345, 170, 135]];
  for (const [x, y, w, h] of buildings) {
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 12, y); ctx.lineTo(x + w / 2, y - 46); ctx.lineTo(x + w + 12, y); ctx.closePath();
    ctx.fillStyle = '#462264'; ctx.fill(); ctx.fillStyle = '#33184e';
    ctx.fillStyle = 'rgba(255, 196, 100, 0.95)';
    ctx.fillRect(x + 18, y + 34, 34, 30);
    ctx.fillRect(x + w - 52, y + 34, 34, 30);
    ctx.fillStyle = 'rgba(255, 170, 80, 0.7)';
    ctx.fillRect(x + 18, y + 84, 34, 26);
    ctx.fillRect(x + w - 52, y + 84, 34, 26);
    ctx.fillStyle = '#33184e';
  }

  // Two proper market stalls with striped awnings and warm light.
  drawMarketStall(ctx, 36, 336, 250, 'bao');
  drawMarketStall(ctx, 994, 336, 250, 'gyoza');

  // Rising steam wisps from the stalls.
  for (const v of BG_STEAM) {
    for (let k = 0; k < 2; k++) {
      const cyc = ((frame * 0.006 + v.phase + k * 0.5) % 1);
      const y = 470 - cyc * 170;
      const x = v.x + Math.sin(cyc * 4 + v.phase) * 12;
      ctx.fillStyle = `rgba(255, 240, 220, ${0.10 * (1 - cyc)})`;
      ctx.beginPath(); ctx.arc(x, y, v.size * (0.5 + cyc * 0.8), 0, Math.PI * 2); ctx.fill();
    }
  }

  // Crowd silhouettes behind the steamer, a few with a raised arm or lantern.
  for (const c of CROWD) {
    ctx.fillStyle = '#241433';
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + c.r + 16, c.r + 8, 22, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    if (c.arm) {
      ctx.strokeStyle = '#241433';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x + c.r - 2, c.y + c.r + 8); ctx.lineTo(c.x + c.r + 16, c.y - 6); ctx.stroke();
    }
    if (c.lantern) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(c.x, c.y - c.r - 14, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 179, 71, 0.3)';
      ctx.beginPath(); ctx.arc(c.x, c.y - c.r - 14, 15, 0, Math.PI * 2); ctx.fill();
    }
  }

  // String lights sagging across the sky. Resubmit: hung lower (y 235/270),
  // clear of the title above them and the fighters below them.
  ctx.strokeStyle = 'rgba(40, 20, 60, 0.9)';
  ctx.lineWidth = 2;
  for (const y0 of [235, 270]) {
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(VIEW_W / 2, y0 + 46, VIEW_W, y0 - 8);
    ctx.stroke();
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = t * VIEW_W;
      const y = y0 + 46 * 2 * t * (1 - t) + (y0 - 8 - y0) * t * t - 8 * t;
      const glow = (i % 2 === 0);
      ctx.fillStyle = glow ? '#ffd97a' : '#ff9d5c';
      ctx.beginPath(); ctx.arc(x, y + 6, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 217, 122, 0.25)';
      ctx.beginPath(); ctx.arc(x, y + 6, 11, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Paper lanterns, swaying slowly.
  for (const L of LANTERNS) {
    const sway = Math.sin(frame * 0.012 * L.sway) * 6;
    const x = L.x + sway;
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(L.x, 0); ctx.lineTo(x, L.y - L.r); ctx.stroke();
    const glow = ctx.createRadialGradient(x, L.y, 4, x, L.y, L.r + 26);
    glow.addColorStop(0, COLORS.lanternGlow);
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, L.y, L.r + 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.ellipse(x, L.y, L.r * 0.82, L.r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath(); ctx.ellipse(x, L.y, L.r * 0.6, L.r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160, 40, 20, 0.7)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.ellipse(x, L.y, L.r * 0.6, L.r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(x - 10, L.y - L.r - 6, 20, 8);
    ctx.fillRect(x - 10, L.y + L.r - 2, 20, 8);
  }
}

// ---- stage: the giant bamboo steamer the fight happens on ----
export function drawStage(ctx, frame) {
  // Warm pool of light under the steamer.
  const pool = ctx.createRadialGradient(640, GROUND_Y + 40, 20, 640, GROUND_Y + 40, 560);
  pool.addColorStop(0, 'rgba(255, 190, 100, 0.28)');
  pool.addColorStop(1, 'rgba(255, 190, 100, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, GROUND_Y - 60, VIEW_W, VIEW_H - GROUND_Y + 60);

  // Steamer body: stacked woven rings.
  ctx.fillStyle = COLORS.platform;
  ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 58, 560, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.bamboo;
  ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 34, 560, 54, 0, 0, Math.PI); ctx.fill();
  // Woven slats.
  ctx.strokeStyle = 'rgba(120, 70, 20, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const x = 110 + i * 76;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 8);
    ctx.quadraticCurveTo(x + 20, GROUND_Y + 52, x + 40, GROUND_Y + 44);
    ctx.stroke();
  }
  // Lid rim highlight + weave rings.
  ctx.strokeStyle = COLORS.bambooLight;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 30, 560, 50, 0, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(168, 116, 58, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 34, 470, 42, 0, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 34, 340, 30, 0, Math.PI, Math.PI * 2); ctx.stroke();

  // Rising steam: deterministic puffs from the vents, so screenshots are stable.
  for (const v of STEAM_VENTS) {
    for (let k = 0; k < 3; k++) {
      const cyc = ((frame * 0.008 + v.phase + k * 0.33) % 1);
      const y = GROUND_Y - 6 - cyc * 190;
      const x = v.x + Math.sin(cyc * 5 + v.phase) * 14;
      const r = v.size * (0.5 + cyc * 0.9);
      ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - cyc)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Side props: a basket of buns left, chili bowls right.
  drawBasket(ctx, 62, GROUND_Y + 8);
  drawBasket(ctx, 1218, GROUND_Y + 8);
  drawChiliBowl(ctx, 108, GROUND_Y + 22);
  drawChiliBowl(ctx, 1172, GROUND_Y + 22);
}

function drawBasket(ctx, x, y) {
  ctx.fillStyle = COLORS.bambooDark;
  ctx.beginPath(); ctx.ellipse(x, y, 42, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.bamboo;
  ctx.beginPath(); ctx.ellipse(x, y - 4, 42, 14, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  for (const dx of [-20, 0, 20]) {
    ctx.beginPath(); ctx.arc(x + dx, y - 14, 11, 0, Math.PI * 2); ctx.fill();
  }
}
function drawChiliBowl(ctx, x, y) {
  ctx.fillStyle = '#d9382b';
  ctx.beginPath(); ctx.ellipse(x, y, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff7a3c';
  for (const dx of [-10, 2, 12]) {
    ctx.beginPath(); ctx.arc(x + dx, y - 6, 5, 0, Math.PI * 2); ctx.fill();
  }
}

// A night-market stall: striped awning, warm glow, goods on the counter.
function drawMarketStall(ctx, x, y, w, kind) {
  const h = 150;
  // Warm glow spilling from the stall.
  const glow = ctx.createRadialGradient(x + w / 2, y + 70, 10, x + w / 2, y + 70, 170);
  glow.addColorStop(0, 'rgba(255, 190, 100, 0.30)');
  glow.addColorStop(1, 'rgba(255, 190, 100, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 60, y - 40, w + 120, h + 90);
  // Wooden counter and posts.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x, y + 96, w, 54);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x, y + 96, w, 10);
  ctx.fillRect(x + 6, y + 18, 10, 84);
  ctx.fillRect(x + w - 16, y + 18, 10, 84);
  // Striped awning: red and cream scallops.
  for (let i = 0; i < 6; i++) {
    const sx = x - 8 + (i * (w + 16)) / 6;
    ctx.fillStyle = i % 2 === 0 ? '#d9382b' : '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + (w + 16) / 6, y);
    ctx.lineTo(sx + (w + 16) / 6, y + 26);
    ctx.quadraticCurveTo(sx + (w + 16) / 12, y + 38, sx, y + 26);
    ctx.closePath();
    ctx.fill();
  }
  // Goods on the counter: steamed buns for Bao's stall, chili bowls for Gyoza's.
  if (kind === 'bao') {
    ctx.fillStyle = '#fff3d6';
    for (let i = 0; i < 4; i++) {
      const bx = x + 34 + i * 48;
      ctx.beginPath(); ctx.arc(bx, y + 84, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0d9a8';
      ctx.beginPath(); ctx.arc(bx, y + 88, 15, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fff3d6';
    }
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(x + w - 30, y + 40, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w - 52, y + 52, 7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#d9382b';
    for (let i = 0; i < 3; i++) {
      const bx = x + 44 + i * 62;
      ctx.beginPath(); ctx.ellipse(bx, y + 88, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath(); ctx.arc(bx - 8, y + 80, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bx + 8, y + 80, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9382b';
    }
    // Hanging chili strings.
    ctx.fillStyle = '#ff5a2a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(x + 30 + i * 18, y + 44 + i * 6, 6, 11, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Small hanging paper lantern under the awning.
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 56, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 56, 8, 17, 0, 0, Math.PI * 2); ctx.fill();
}

// ---- fighters ----
function drawBao(ctx, f, frame) {
  const squash = f.state === 'crouch' || f.state === 'block' ? 0.82 : f.state === 'jump' ? 1.08 : 1;
  const bob = f.state === 'idle' ? Math.sin(frame * 0.06) * 2 : 0;
  const hop = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * 5 : 0;
  ctx.save();
  ctx.translate(f.x, f.y - hop + bob);
  ctx.scale(f.facing, 1);
  if (f.state === 'ko') {
    ctx.rotate(1.35);
    ctx.translate(0, -18);
  }
  if (f.state === 'win') {
    ctx.translate(0, -Math.abs(Math.sin(frame * 0.12)) * 18);
  }
  ctx.scale(1, squash);
  if (f.flash > 0) ctx.globalAlpha = 0.85;
  // Shadow is drawn by the caller; body:
  ctx.fillStyle = f.def.body;
  ctx.beginPath(); ctx.arc(0, -72, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = f.def.bodyDark;
  ctx.beginPath(); ctx.arc(0, -58, 58, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  ctx.fillStyle = f.def.body;
  ctx.beginPath(); ctx.arc(0, -66, 52, 0, Math.PI * 2); ctx.fill();
  // Pleats on top, like a real bao.
  ctx.strokeStyle = f.def.bodyDark;
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12, -126);
    ctx.quadraticCurveTo(i * 14, -112, i * 9, -100);
    ctx.stroke();
  }
  // Feet.
  ctx.fillStyle = '#e8b06a';
  ctx.beginPath(); ctx.ellipse(-20, -6, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(20, -6, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Arms: a puff fist when jabbing, raised when doing the special.
  drawArm(ctx, f, 52, -78);
  // Face.
  const hitFace = f.state === 'hit' || f.state === 'ko';
  const eyeY = -82;
  if (hitFace) {
    // Dizzy X eyes.
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 4;
    for (const ex of [-20, 20]) {
      ctx.beginPath();
      ctx.moveTo(ex - 7, eyeY - 7); ctx.lineTo(ex + 7, eyeY + 7);
      ctx.moveTo(ex + 7, eyeY - 7); ctx.lineTo(ex - 7, eyeY + 7);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath(); ctx.arc(-20, eyeY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, eyeY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-18, eyeY - 2.5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(22, eyeY - 2.5, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Blush + smile (or wobbly mouth when hit).
  ctx.fillStyle = f.def.blush;
  ctx.globalAlpha = 0.75;
  ctx.beginPath(); ctx.ellipse(-34, -62, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(34, -62, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (hitFace) ctx.arc(0, -56, 10, 0.15 * Math.PI, 0.85 * Math.PI);
  else ctx.arc(0, -66, 12, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Dizzy stars circling after a big hit.
  if (f.dizzy > 0) drawDizzyStars(ctx, 0, -140, frame);
  ctx.restore();
  // Wok-block lid: a bamboo lid shield held in front while blocking.
  if (f.state === 'block') drawLidShield(ctx, f);
}

function drawArm(ctx, f, reach, y) {
  // A small puff fist that extends during jab / kick / special.
  let ext = 0;
  if (f.state === 'jab' && f.attackIsLive()) ext = 34;
  else if (f.state === 'kick' && f.attackIsLive()) ext = 46;
  else if (f.state === 'special') ext = 18;
  const ax = 46 + ext;
  if (f.state === 'kick' && f.attackIsLive()) {
    // A sweeping leg: a bar from the body out to a stomping foot.
    ctx.fillStyle = f.def.body;
    rr(ctx, 18, y + 2, ax - 18, 22, 11);
    ctx.fill();
    ctx.strokeStyle = f.def.bodyDark;
    ctx.lineWidth = 2.5;
    rr(ctx, 18, y + 2, ax - 18, 22, 11);
    ctx.stroke();
    ctx.fillStyle = '#e8b06a';
    ctx.beginPath(); ctx.ellipse(ax + 14, y + 13, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a8743a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(ax + 14, y + 13, 15, 9, 0, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  ctx.fillStyle = f.def.body;
  ctx.beginPath(); ctx.arc(ax, y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = f.def.bodyDark;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ax, y, 15, 0, Math.PI * 2); ctx.stroke();
}

function drawGyoza(ctx, f, frame) {
  const squash = f.state === 'crouch' || f.state === 'block' ? 0.8 : f.state === 'jump' ? 1.06 : 1;
  const bob = f.state === 'idle' ? Math.sin(frame * 0.06 + 1.4) * 2 : 0;
  const hop = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * 5 : 0;
  ctx.save();
  ctx.translate(f.x, f.y - hop + bob);
  ctx.scale(f.facing, 1);
  if (f.state === 'ko') {
    ctx.rotate(-1.35);
    ctx.translate(0, -18);
  }
  if (f.state === 'win') {
    ctx.translate(0, -Math.abs(Math.sin(frame * 0.12)) * 18);
  }
  ctx.scale(1, squash);
  if (f.flash > 0) ctx.globalAlpha = 0.85;
  // Crescent body: a golden half-moon, flat bottom, crimped top edge.
  ctx.fillStyle = f.def.body;
  ctx.beginPath();
  ctx.moveTo(-64, -14);
  ctx.quadraticCurveTo(-70, -118, 0, -122);
  ctx.quadraticCurveTo(70, -118, 64, -14);
  ctx.quadraticCurveTo(0, 4, -64, -14);
  ctx.closePath();
  ctx.fill();
  // Crispy crimps along the top arc.
  ctx.fillStyle = f.def.bodyDark;
  for (let i = -4; i <= 4; i++) {
    const t = i / 4;
    const cx = t * 56;
    const cy = -118 + Math.abs(t) * 26;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Toasted freckles.
  ctx.fillStyle = 'rgba(160, 90, 10, 0.55)';
  for (const [fx, fy, fr] of [[-30, -70, 4], [10, -88, 5], [34, -60, 3.5], [-8, -48, 3]]) {
    ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
  }
  // Feet.
  ctx.fillStyle = '#a8743a';
  ctx.beginPath(); ctx.ellipse(-24, -6, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(24, -6, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Arms: stubby, with a sweeping kick leg.
  drawArm(ctx, f, 52, -66);
  // Face: sharper, determined eyes.
  const hitFace = f.state === 'hit' || f.state === 'ko';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (hitFace) {
    for (const ex of [-20, 20]) {
      ctx.beginPath();
      ctx.moveTo(ex - 7, -88); ctx.lineTo(ex + 7, -74);
      ctx.moveTo(ex + 7, -88); ctx.lineTo(ex - 7, -74);
      ctx.stroke();
    }
  } else {
    // Angled brows + eyes.
    ctx.beginPath(); ctx.moveTo(-28, -98); ctx.lineTo(-12, -92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(28, -98); ctx.lineTo(12, -92); ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath(); ctx.arc(-20, -82, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, -82, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-18, -84.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(22, -84.5, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Smug grin (wobbly when hit).
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (hitFace) ctx.arc(0, -58, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  else { ctx.moveTo(-12, -62); ctx.quadraticCurveTo(4, -52, 16, -64); }
  ctx.stroke();
  ctx.fillStyle = f.def.blush;
  ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.ellipse(-36, -64, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(36, -64, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  if (f.dizzy > 0) drawDizzyStars(ctx, 0, -140, frame);
  ctx.restore();
  if (f.state === 'block') drawLidShield(ctx, f);
}

function drawDizzyStars(ctx, x, y, frame) {
  ctx.fillStyle = '#ffe45c';
  for (let i = 0; i < 3; i++) {
    const a = frame * 0.15 + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * 34;
    const sy = y + Math.sin(a) * 10;
    drawStar(ctx, sx, sy, 7);
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// The Wok Block: a bamboo steamer lid held up as a shield, with a blue shimmer.
function drawLidShield(ctx, f) {
  ctx.save();
  ctx.translate(f.x + f.facing * 62, f.y - 88);
  ctx.fillStyle = 'rgba(127, 231, 255, 0.28)';
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.bamboo;
  ctx.beginPath(); ctx.arc(0, 0, 54, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COLORS.bambooDark;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 54, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 38, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.fillStyle = COLORS.bambooDark;
  ctx.beginPath(); ctx.arc(f.facing * 8, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShadow(ctx, f) {
  const h = Math.max(0, GROUND_Y - f.y);
  const squash = Math.max(0.4, 1 - h / 500);
  ctx.fillStyle = `rgba(20, 8, 30, ${0.35 * squash})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 44, 62 * FIGHTER_SCALE * squash, 12 * FIGHTER_SCALE * squash, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFighter(ctx, f, frame) {
  drawShadow(ctx, f);
  // Resubmit: draw every fighter ~1.6x bigger, scaled about its feet, so
  // the pair fills the lower half of the frame instead of the bottom quarter.
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(FIGHTER_SCALE, FIGHTER_SCALE);
  ctx.translate(-f.x, -f.y);
  if (f.def.id === 'bao') drawBao(ctx, f, frame);
  else drawGyoza(ctx, f, frame);
  ctx.restore();
}

// ---- projectiles & particles ----
export function drawProjectiles(ctx, list) {
  for (const p of list) {
    // Motion trail: two fading copies behind the projectile.
    for (let t = 2; t >= 1; t--) {
      ctx.save();
      ctx.globalAlpha = t === 2 ? 0.16 : 0.3;
      ctx.translate(p.x - p.vx * 3 * t, p.y);
      drawProjectileBody(ctx, p, 0.8);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    drawProjectileBody(ctx, p, 1);
    ctx.restore();
  }
}

function drawProjectileBody(ctx, p, s) {
    if (p.kind === 'steam') {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [dx, dy, r] of [[-18, 0, 18], [0, -10, 23], [18, 2, 17], [0, 10, 15]]) {
        ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#bfefff';
      ctx.beginPath(); ctx.arc(2 * s, -4 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#d9382b';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.save();
        ctx.translate(Math.cos(a) * 19 * s, Math.sin(a) * 15 * s);
        ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(0, 0, 14 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath(); ctx.arc(0, 0, 12 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe45c';
      ctx.beginPath(); ctx.arc(0, 0, 5 * s, 0, Math.PI * 2); ctx.fill();
    }
}

export function drawParticles(ctx, list) {
  for (const pt of list) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'star') drawStar(ctx, 0, 0, pt.size);
    else if (pt.shape === 'flake') { ctx.beginPath(); ctx.ellipse(0, 0, pt.size, pt.size * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (pt.shape === 'puff') { ctx.beginPath(); ctx.arc(0, 0, pt.size, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.5); }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// The STEAM BLAST beam: a thick white steam jet from the attacker's fist
// to the defender, drawn in three layers so it reads at thumbnail size.
export function drawSteamBeam(ctx, beam) {
  const { x0, y0, x1, y1 } = beam;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const layers = [
    { r: 40, color: 'rgba(255, 255, 255, 0.22)' },
    { r: 26, color: 'rgba(255, 255, 255, 0.45)' },
    { r: 14, color: 'rgba(255, 255, 255, 0.85)' },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    for (let d = 0; d <= len; d += 26) {
      const wob = Math.sin(d * 0.09 + 1.2) * 7;
      const px = x0 + ux * d + nx * wob;
      const py = y0 + uy * d + ny * wob;
      ctx.beginPath(); ctx.arc(px, py, layer.r * (0.75 + (d / len) * 0.5), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Bright core line + cyan sparkles inside the jet.
  ctx.strokeStyle = 'rgba(191, 239, 255, 0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.fillStyle = '#bfefff';
  for (let d = 30; d < len; d += 52) {
    const px = x0 + ux * d + nx * Math.sin(d * 0.13) * 12;
    const py = y0 + uy * d + ny * Math.sin(d * 0.13) * 12;
    drawStar(ctx, px, py, 8);
  }
}

// A floating damage number, e.g. "-14" over the defender who just got hit.
export function drawDamageNumber(ctx, dmg) {
  text(ctx, dmg.text, dmg.x, dmg.y, dmg.size || 52, dmg.color || '#ff5a3c', 'center', 900, '#fff6e3');
}
function healthBar(ctx, x, y, w, frac, chipFrac, color, flip) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.75)';
  rr(ctx, x - 3, y - 3, w + 6, 30, 8);
  ctx.fill();
  // Chip damage trails behind the live bar in red.
  ctx.save();
  if (flip) { ctx.translate(x + w, y); ctx.scale(-1, 1); } else ctx.translate(x, y);
  ctx.fillStyle = COLORS.hpEmpty;
  ctx.fillRect(0, 0, w, 24);
  ctx.fillStyle = COLORS.hpChip;
  ctx.fillRect(0, 0, w * chipFrac, 24);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w * frac, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, 0, w * frac, 8);
  ctx.restore();
}

function roundPips(ctx, cx, y, won, color) {
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * 34, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function meterBar(ctx, x, y, w, frac, label, color, alignRight) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.75)';
  rr(ctx, x - 2, y - 2, w + 4, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#241433';
  ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = frac >= 0.5 ? '#ffe45c' : color;
  ctx.fillRect(x, y, w * frac, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x, y, w * frac, 5);
  text(ctx, label, alignRight ? x + w : x, y + 30, 13, '#fff6e3', alignRight ? 'right' : 'left', 800);
  if (frac >= 0.5) text(ctx, 'SPECIAL READY!', alignRight ? x + w : x, y - 14, 14, '#ffe45c', alignRight ? 'right' : 'left', 900);
}

export function drawHUD(ctx, view) {
  const { p1, p2, timer, round } = view;
  // Health bars.
  healthBar(ctx, 40, 26, 460, p1.hp / MAX_HP, p1.chip / MAX_HP, COLORS.hpBao, false);
  healthBar(ctx, 780, 26, 460, p2.hp / MAX_HP, p2.chip / MAX_HP, COLORS.hpGyoza, true);
  // Names + round pips.
  text(ctx, 'BAO', 46, 78, 22, '#fff3d6', 'left', 900, '#241433');
  text(ctx, 'GYOZA', 1234, 78, 22, '#ffb347', 'right', 900, '#241433');
  roundPips(ctx, 46, 100, p1.roundsWon, '#ffe45c');
  roundPips(ctx, 1208, 100, p2.roundsWon, '#ffe45c');
  // Timer in the middle.
  ctx.fillStyle = 'rgba(20, 10, 30, 0.8)';
  ctx.beginPath(); ctx.arc(640, 52, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffe45c';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(640, 52, 34, 0, Math.PI * 2); ctx.stroke();
  text(ctx, String(Math.max(0, Math.ceil(timer))), 640, 54, 30, '#fff6e3');
  text(ctx, `ROUND ${round}`, 640, 100, 15, '#ffe9a8', 'center', 800);
  // Meters at the bottom corners.
  meterBar(ctx, 40, 668, 300, p1.meter / MAX_METER, 'STEAM — H for STEAM BLAST', COLORS.meter, false);
  meterBar(ctx, 940, 668, 300, p2.meter / MAX_METER, 'CHILI — L for CHILI FLURRY', COLORS.meter, true);
  // Combo popup near the attacker: big text plus a small "x2" badge.
  if (view.comboText) {
    const size = 46;
    ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    const w = ctx.measureText(view.comboText).width;
    text(ctx, view.comboText, view.comboX, view.comboY, size, '#ffe45c', 'center', 900, '#7a1e00');
    const bx = view.comboX + w / 2 + 16;
    ctx.fillStyle = '#ff5a3c';
    rr(ctx, bx, view.comboY - 19, 52, 38, 10);
    ctx.fill();
    ctx.strokeStyle = '#fff6e3';
    ctx.lineWidth = 3;
    rr(ctx, bx, view.comboY - 19, 52, 38, 10);
    ctx.stroke();
    text(ctx, 'x2', bx + 26, view.comboY + 1, 22, '#fff6e3', 'center', 900);
  }
}

// ---- banners & screens ----
export function drawBanner(ctx, kind, view) {
  if (kind === 'round') {
    text(ctx, `ROUND ${view.round}`, 640, 250, 84, '#fff6e3', 'center', 900, '#241433');
    text(ctx, 'BAO  vs  GYOZA', 640, 330, 30, '#ffd97a', 'center', 800);
  } else if (kind === 'fight') {
    const pop = 1 + Math.max(0, 0.25 - view.bannerT * 0.02);
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(pop, pop);
    text(ctx, 'FIGHT!', 0, 0, 110, '#ff5a3c', 'center', 900, '#fff6e3');
    ctx.restore();
  } else if (kind === 'ko') {
    ctx.save();
    ctx.translate(640, 290);
    const pop = 1 + Math.max(0, 0.2 - view.bannerT * 0.015);
    ctx.scale(pop, pop);
    text(ctx, 'K.O.!', 0, 0, 150, '#ff3b2f', 'center', 900, '#fff6e3');
    ctx.restore();
    text(ctx, 'CRISPY KO!', 640, 400, 34, '#ffe45c', 'center', 900, '#7a1e00');
  } else if (kind === 'steamBlast') {
    // The special-move banner for the redone shot 3: unmistakable at any size.
    ctx.save();
    ctx.translate(640, 208);
    text(ctx, 'STEAM BLAST!', 0, 0, 68, '#ffffff', 'center', 900, '#1c7ea8');
    ctx.restore();
  } else if (kind === 'koFinal') {
    // Cover + winner in one frame, for the round-end screenshot: the big
    // K.O.! on top, the winner line under it, score at the bottom.
    text(ctx, 'K.O.!', 640, 180, 120, '#ff3b2f', 'center', 900, '#fff6e3');
    text(ctx, 'CRISPY KO!', 640, 262, 30, '#ffe45c', 'center', 900, '#7a1e00');
    text(ctx, `${view.winnerName} WINS THE ROUND!`, 640, 330, 46, '#ffe45c', 'center', 900, '#241433');
    text(ctx, view.winnerQuip, 640, 384, 22, '#fff6e3', 'center', 800, '#241433');
    text(ctx, `ROUND SCORE  ${view.p1.roundsWon} — ${view.p2.roundsWon}`, 640, 640, 26, '#fff6e3', 'center', 900, '#241433');
    text(ctx, 'Press R for rematch', 640, 684, 20, '#ffd97a', 'center', 800);
  } else if (kind === 'winner') {
    text(ctx, `${view.winnerName} WINS THE ROUND!`, 640, 200, 52, '#ffe45c', 'center', 900, '#241433');
    text(ctx, view.winnerQuip, 640, 258, 24, '#fff6e3', 'center', 800, '#241433');
    text(ctx, `ROUND SCORE  ${view.p1.roundsWon} — ${view.p2.roundsWon}`, 640, 640, 26, '#fff6e3', 'center', 900, '#241433');
    text(ctx, 'Press R for rematch', 640, 684, 20, '#ffd97a', 'center', 800);
  } else if (kind === 'match') {
    text(ctx, `${view.winnerName} WINS THE DUEL!`, 640, 210, 64, '#ffe45c', 'center', 900, '#241433');
    text(ctx, 'That dumpling had the structural integrity of wet spaghetti!', 640, 290, 24, '#fff6e3', 'center', 800, '#241433');
    text(ctx, `FINAL SCORE  ${view.p1.roundsWon} — ${view.p2.roundsWon}`, 640, 640, 26, '#fff6e3', 'center', 900, '#241433');
    text(ctx, 'Press R for rematch', 640, 684, 20, '#ffd97a', 'center', 800);
  }
}

export function drawTitleText(ctx, frame) {
  // Resubmit: the title sits ABOVE the light garland now (garland hangs at
  // y ~225), so no letter is ever obscured by a bulb.
  const bob = Math.sin(frame * 0.04) * 6;
  text(ctx, 'DUMPLING', 640, 104 + bob, 58, '#fff3d6', 'center', 900, '#7a1e00');
  text(ctx, 'DUEL', 640, 162 + bob, 58, '#ffb347', 'center', 900, '#7a1e00');
}

export function drawTitle(ctx, view, frame) {
  // Big title over the live scene: the two fighters face off behind it.
  ctx.fillStyle = 'rgba(22, 11, 51, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bob = Math.sin(frame * 0.04) * 6;
  text(ctx, 'DUMPLING', 640, 116 + bob, 96, '#fff3d6', 'center', 900, '#7a1e00');
  text(ctx, 'DUEL', 640, 200 + bob, 96, '#ffb347', 'center', 900, '#7a1e00');
  text(ctx, '★ STEAMY SHOWDOWN AT THE NIGHT MARKET ★', 640, 336, 22, '#ffe9a8', 'center', 800);
  // Versus card.
  ctx.fillStyle = 'rgba(20, 10, 30, 0.72)';
  rr(ctx, 340, 350, 600, 150, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  rr(ctx, 340, 350, 600, 150, 16);
  ctx.stroke();
  text(ctx, 'BAO', 470, 400, 34, '#fff3d6', 'center', 900);
  text(ctx, 'The Steamed Sweetheart', 470, 436, 15, '#ffd9c2', 'center', 800);
  text(ctx, 'VS', 640, 412, 44, '#ff5a3c', 'center', 900, '#fff6e3');
  text(ctx, 'GYOZA', 810, 400, 34, '#ffb347', 'center', 900);
  text(ctx, 'The Crispy Menace', 810, 436, 15, '#ffd9c2', 'center', 800);
  text(ctx, '1  —  TWO PLAYERS', 640, 536, 24, '#fff6e3', 'center', 900, '#241433');
  text(ctx, '2  —  FIGHT THE CPU', 640, 572, 24, '#fff6e3', 'center', 900, '#241433');
  text(ctx, 'P1: A/D move · W jump · S block · F jab · G kick · H special', 640, 628, 17, '#ffd97a', 'center', 800);
  text(ctx, 'P2: ←/→ move · ↑ jump · ↓ block · J jab · K kick · L special', 640, 654, 17, '#ffd97a', 'center', 800);
  text(ctx, 'First to 2 rounds takes the dumpling crown. M mutes the sizzle.', 640, 686, 15, '#fff6e3', 'center', 800);
}
