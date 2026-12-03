// DUMPLING DUEL — game entry: canvas setup, fixed-step loop, match flow
// (title → round intro → fight → round end → match end), two-player and CPU
// modes, and the deterministic screenshot staging (?shot=<name>).
import { VIEW_W, VIEW_H, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, MAX_HP } from  './config.js';
import { Fighter, STATE } from  './fighters.js';
import { Combat } from  './combat.js';
import { Input } from  './input.js';
import { SoundBank } from  './audio.js';
import { CpuBrain } from  './ai.js';
import { applyShot } from  './shots.js';
import * as render from  './render.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = new Input();
const sfx = new SoundBank();
const combat = new Combat(7);
const cpu = new CpuBrain(99);

const p1 = new Fighter('bao', 470, 1);
const p2 = new Fighter('gyoza', 810, -1);
p1.chip = MAX_HP; p2.chip = MAX_HP;

const match = {
  mode: 'title', // title | intro | fight | roundEnd | matchEnd
  round: 1,
  timerFrames: ROUND_TIME * 60,
  frame: 0,
  banner: null,
  bannerT: 0,
  p1, p2, combat,
  vsCpu: false,
  winner: null,
  winnerName: '',
  winnerQuip: '',
  comboText: null,
  comboX: 0, comboY: 0, comboT: 0,
  zoom: 1, // camera zoom for staged shots (shot 3 tightens to 1.12)
  zoomCX: 640, zoomCY: 430,
  steamBeam: null, // {x0,y0,x1,y1} steam jet for the special shot
  damageText: null, // {text,x,y,size} floating damage number
  showTitle: false,
  frozen: false, // staging: render a frozen moment, never step
  phaseT: 0, // frames spent in the current mode
};

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function startMatch(vsCpu) {
  match.vsCpu = vsCpu;
  match.round = 1;
  p1.roundsWon = 0; p2.roundsWon = 0;
  startRound();
  announce(vsCpu ? 'Dumpling Duel: Bao versus the CPU Gyoza. Round 1. Fight!' : 'Dumpling Duel: two players. Round 1. Fight!');
}

function startRound() {
  p1.resetRound(470, 1);
  p2.resetRound(810, -1);
  p1.chip = MAX_HP; p2.chip = MAX_HP;
  combat.reset();
  match.timerFrames = ROUND_TIME * 60;
  match.winner = null;
  match.comboText = null;
  match.mode = 'intro';
  match.banner = 'round';
  match.bannerT = 0;
  match.phaseT = 0;
  sfx.round();
}

function endRound(winner, byTimeout) {
  match.winner = winner;
  match.winnerName = winner.def.name;
  match.winnerQuip = winner.def.quip;
  winner.roundsWon++;
  winner.setState(STATE.WIN);
  if (!byTimeout) {
    sfx.ko();
    sfx.cheer();
    match.banner = 'ko';
    announce(`${match.winnerName} wins the round by K.O.!`);
  } else {
    match.banner = 'winner';
    announce(`${match.winnerName} wins the round on time!`);
  }
  match.bannerT = 0;
  match.mode = 'roundEnd';
  match.phaseT = 0;
}

function endMatch() {
  match.mode = 'matchEnd';
  match.banner = 'match';
  match.bannerT = 0;
  match.phaseT = 0;
  sfx.cheer();
  announce(`${match.winnerName} wins the duel! Press R for a rematch.`);
}

// One fixed 1/60s step of the live game.
function step() {
  match.frame++;
  match.bannerT++;
  match.phaseT++;
  if (match.comboT > 0) {
    match.comboT--;
    if (match.comboT === 0) match.comboText = null;
  }

  // Chip damage trails the live bar.
  for (const f of [p1, p2]) {
    if (f.chip > f.hp) { f.chip = Math.max(f.hp, f.chip - 0.6); }
    else f.chip = f.hp;
  }

  if (match.mode === 'title') {
    if (input.anyPressed === 'Digit1' || input.anyPressed === 'Numpad1') { sfx.ensure(); startMatch(false); }
    else if (input.anyPressed === 'Digit2' || input.anyPressed === 'Numpad2') { sfx.ensure(); startMatch(true); }
    p1.update(input.p1, p2, null, []);
    p2.update(input.p2, p1, null, []);
    combat.update(null);
    input.endFrame();
    return;
  }

  if (input.anyPressed === 'KeyM') sfx.toggleMute();
  if (input.anyPressed === 'KeyR' && (match.mode === 'roundEnd' || match.mode === 'matchEnd')) {
    startMatch(match.vsCpu);
    input.endFrame();
    return;
  }
  if (input.anyPressed === 'Enter' && match.mode === 'matchEnd') {
    startMatch(match.vsCpu);
    input.endFrame();
    return;
  }

  if (match.mode === 'intro') {
    if (match.phaseT >= 60) { match.banner = 'fight'; match.bannerT = 0; }
    if (match.phaseT >= 95) { match.mode = 'fight'; match.banner = null; match.phaseT = 0; }
    combat.update(sfx);
    input.endFrame();
    return;
  }

  if (match.mode === 'roundEnd') {
    if (match.banner === 'ko' && match.bannerT >= 100) { match.banner = 'winner'; match.bannerT = 0; }
    if (match.phaseT >= 260) {
      if (match.winner && match.winner.roundsWon >= ROUNDS_TO_WIN) endMatch();
      else { match.round++; startRound(); }
    }
    combat.update(sfx);
    input.endFrame();
    return;
  }

  if (match.mode === 'matchEnd') {
    combat.update(sfx);
    input.endFrame();
    return;
  }

  // mode === 'fight'
  if (match.vsCpu) cpu.update(match.frame, p2, p1, input.p2);

  if (combat.frozen) {
    combat.update(sfx);
  } else {
    combat.events.length = 0;
    p1.update(input.p1, p2, sfx, combat.events);
    p2.update(input.p2, p1, sfx, combat.events);
    // Swings and projectiles resolve after both fighters moved.
    combat.resolveSwing(p1, p2, sfx);
    combat.resolveSwing(p2, p1, sfx);
    for (const proj of combat.projectiles) {
      const foe = proj.owner === p1 ? p2 : p1;
      combat.resolveProjectile(proj, foe, sfx);
    }
    combat.update(sfx);
    // Drain the events the fighters and combat raised this frame.
    for (const ev of combat.events) {
      if (ev.type === 'projectile') combat.spawnProjectile(ev.owner);
      if (ev.type === 'hit' && ev.attacker.combo >= 2) {
        match.comboText = `${ev.attacker.combo} HITS!`;
        match.comboX = ev.defender.x;
        match.comboY = ev.defender.y - 210;
        match.comboT = 55;
      }
    }
    // Timer counts down; a timeout goes to the healthier dumpling.
    match.timerFrames--;
    if (match.timerFrames <= 0) {
      match.timerFrames = 0;
      if (p1.hp === p2.hp) {
        // Dead even: replay the round, nobody scores.
        match.round++;
        startRound();
      } else {
        endRound(p1.hp > p2.hp ? p1 : p2, true);
      }
    } else if (p1.hp <= 0) {
      endRound(p2, false);
    } else if (p2.hp <= 0) {
      endRound(p1, false);
    }
  }
  input.endFrame();
}

function renderFrame() {
  const frame = match.frame;
  ctx.save();
  // Staged camera zoom: the scene zooms about (zoomCX, zoomCY); the HUD,
  // banners and title are drawn after the restore, unzoomed.
  if (match.zoom && match.zoom !== 1) {
    ctx.translate(match.zoomCX, match.zoomCY);
    ctx.scale(match.zoom, match.zoom);
    ctx.translate(-match.zoomCX, -match.zoomCY);
  }
  if (combat.shake > 0) {
    ctx.translate((Math.random() - 0.5) * combat.shake, (Math.random() - 0.5) * combat.shake);
  }
  render.drawBackground(ctx, frame);
  render.drawStage(ctx, frame);
  // The attacker draws last, so a reaching limb stays visible over the foe.
  const order = p1.attacking && !p2.attacking ? [p2, p1] : p2.attacking && !p1.attacking ? [p1, p2] : [p2, p1];
  for (const f of order) render.drawFighter(ctx, f, frame);
  render.drawProjectiles(ctx, combat.projectiles);
  if (match.steamBeam) render.drawSteamBeam(ctx, match.steamBeam);
  render.drawParticles(ctx, combat.particles);
  if (match.damageText) render.drawDamageNumber(ctx, match.damageText);
  ctx.restore();

  const view = {
    p1, p2,
    timer: match.timerFrames / 60,
    round: match.round,
    bannerT: match.bannerT,
    comboText: match.comboText,
    comboX: match.comboX, comboY: match.comboY,
    winnerName: match.winnerName,
    winnerQuip: match.winnerQuip,
  };
  if (match.mode !== 'title') render.drawHUD(ctx, view);
  if (match.mode === 'title') {
    render.drawTitle(ctx, view, frame);
  } else if (match.banner === 'round') {
    render.drawBanner(ctx, 'round', view);
  } else if (match.banner === 'fight') {
    render.drawBanner(ctx, 'fight', view);
  } else if (match.banner === 'steamBlast') {
    render.drawBanner(ctx, 'steamBlast', view);
  } else if (match.banner === 'ko') {
    render.drawBanner(ctx, 'ko', view);
  } else if (match.banner === 'koFinal') {
    render.drawBanner(ctx, 'koFinal', view);
  } else if (match.banner === 'winner') {
    render.drawBanner(ctx, 'winner', view);
  } else if (match.banner === 'match') {
    render.drawBanner(ctx, 'match', view);
  }
  if (match.showTitle) {
    render.drawTitleText(ctx, frame);
  }
}

// Fixed-step loop: accumulate real time, step at 60 Hz, render every frame.
let last = performance.now();
let acc = 0;
let paints = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (match.frozen) {
    renderFrame();
    paints++;
    if (paints >= 2 && !window.__shotReady) window.__shotReady = true;
    return;
  }
  acc += Math.min(100, now - last);
  last = now;
  let steps = 0;
  while (acc >= 1000 / 60 && steps < 4) {
    step();
    acc -= 1000 / 60;
    steps++;
  }
  if (steps === 4) acc = 0;
  renderFrame();
}

// Mouse: click the title to start a two-player match; click anywhere in the
// end screens to rematch. The first click also unlocks sound.
canvas.addEventListener('pointerdown', () => {
  sfx.ensure();
  if (match.mode === 'title') startMatch(false);
  else if (match.mode === 'roundEnd' || match.mode === 'matchEnd') startMatch(match.vsCpu);
});

// Screenshot staging: ?shot=cover|fight|special|ko&seed=N freezes one moment.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed') || '1');
  try {
    applyShot(match, shotName, seed);
    match.vsCpu = false;
  } catch (err) {
    console.error(err);
  }
}

// Debug handle for playtests: the live state, read-only shapes.
window.__game = {
  get mode() { return match.mode; },
  get round() { return match.round; },
  get timer() { return match.timerFrames / 60; },
  get p1hp() { return p1.hp; },
  get p2hp() { return p2.hp; },
  get p1x() { return p1.x; },
  get p2x() { return p2.x; },
  get p1state() { return p1.state; },
  get p2state() { return p2.state; },
  get winner() { return match.winner ? match.winner.def.name : null; },
  get score() { return [p1.roundsWon, p2.roundsWon]; },
  get p1meter() { return p1.meter; },
  get p2meter() { return p2.meter; },
  get projectiles() { return combat.projectiles.length; },
  get particles() { return combat.particles.length; },
  get frozen() { return match.frozen; },
  get shot() { return shotName; },
};

requestAnimationFrame(loop);
