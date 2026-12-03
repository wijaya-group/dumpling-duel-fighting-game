// DUMPLING DUEL — deterministic screenshot staging. `?shot=<name>&seed=N`
// freezes the match in one exact moment so the four screenshots are real
// renders of the game's own code, reproducible frame for frame.
//   cover   — VS face-off, title ABOVE the garland, fighters mid-action
//   fight   — Gyoza's kick lands on Bao, big sparks, damage number, combo 2
//   special — Bao's STEAM BLAST: beam + banner + damage, Gyoza blocking
//   ko      — K.O.! banner, Gyoza wins the round, Bao flat on the steamer
import { MOVES, ROUND_TIME } from './config.js';
import { STATE } from './fighters.js';

function pose(fighter, state, stateTime, extra = {}) {
  fighter.setState(state);
  fighter.stateTime = stateTime;
  Object.assign(fighter, extra);
}

function arm(fighter, kind, swingId, stateTime, fired) {
  fighter.attack = { kind, data: MOVES[kind], swingId, hasHit: true, fired: !!fired };
  fighter.stateTime = stateTime;
}

// Staged particles never tick (the match is frozen), so age them a few frames
// here: otherwise every spark sits on the same spawn point, stacked invisible.
function scatter(combat, frames = 8) {
  for (const pt of combat.particles) {
    for (let i = 0; i < frames; i++) pt.update();
  }
}

export function applyShot(match, name, seed) {
  const { p1, p2, combat } = match;
  combat.reset();
  match.round = 1;
  match.timerFrames = ROUND_TIME * 60;
  match.winner = null;
  match.comboText = null;
  match.showTitle = false;
  match.frozen = true;
  match.frame = 600; // fixed frame: steam, lanterns and stars sit still
  match.zoom = 1; // camera zoom (shot 3 tightens to 1.12)
  match.zoomCX = 640; match.zoomCY = 430;
  match.steamBeam = null; // {x0,y0,x1,y1} steam jet, drawn over the scene
  match.damageText = null; // {text,x,y,size} floating damage number
  p1.resetRound(470, 1);
  p2.resetRound(810, -1);
  p1.chip = p1.hp; p2.chip = p2.hp;

  if (name === 'cover') {
    match.mode = 'fight';
    match.banner = 'fight';
    match.bannerT = 12;
    match.showTitle = true;
    match.timerFrames = 60 * 60;
    p1.meter = 0; p2.meter = 0;
    // Mid-action face-off, not idle: Bao throws a jab, Gyoza raises the lid.
    p1.x = 440; p2.x = 840;
    p1.facing = 1; p2.facing = -1;
    pose(p1, STATE.JAB, 6);
    arm(p1, 'jab', 9000, 6, false);
    pose(p2, STATE.BLOCK, 20);
  } else if (name === 'fight') {
    match.mode = 'fight';
    match.banner = null;
    match.bannerT = 0;
    match.timerFrames = 47 * 60;
    p1.x = 580; p2.x = 760;
    p1.facing = 1; p2.facing = -1;
    p1.hp = 62; p1.chip = 62; // clean depleted segment: no red chip chunk
    p2.hp = 88; p2.chip = 88;
    p1.meter = 24; p2.meter = 41;
    pose(p1, STATE.HIT, 3, { hitstun: 15, flash: 2 });
    pose(p2, STATE.KICK, 10);
    arm(p2, 'kick', 9001, 10, false);
    combat.impactSparks(p1.x + 20, p1.y - 120, 'gyoza', 'kick', 1.7);
    scatter(combat, 8);
    match.damageText = { text: '-8', x: p1.x - 130, y: p1.y - 160, size: 52 };
    match.comboText = '2 HITS!';
    match.comboX = 760; match.comboY = 320; match.comboT = 60;
  } else if (name === 'special') {
    // REDONE: Bao's STEAM BLAST is the shot — a big white beam across the
    // stage, a banner, a damage number, Gyoza blocking behind the lid.
    match.mode = 'fight';
    match.banner = 'steamBlast';
    match.bannerT = 40;
    match.timerFrames = 33 * 60;
    p1.x = 430; p2.x = 860;
    p1.facing = 1; p2.facing = -1;
    p1.hp = 78; p1.chip = 78;
    p2.hp = 55; p2.chip = 55;
    p1.meter = 68; p2.meter = 15;
    pose(p1, STATE.SPECIAL, 16);
    arm(p1, 'special', 9002, 16, true);
    pose(p2, STATE.BLOCK, 14);
    combat.spawnProjectile(p1);
    combat.projectiles[0].x = 700; // blast head, just short of the lid
    match.steamBeam = { x0: p1.x + 95, y0: p1.y - 120, x1: p2.x - 75, y1: p2.y - 105 };
    combat.blockSparks(p2.x - 75, p2.y - 105, 1.6);
    combat.burst(p2.x - 75, p2.y - 105, '#ffffff', 10, 'puff');
    scatter(combat, 6);
    match.damageText = { text: '-14', x: p2.x - 30, y: p2.y - 230, size: 56 };
    match.zoom = 1.12; // tighter camera on the blast
  } else if (name === 'ko') {
    match.mode = 'roundEnd';
    match.banner = 'koFinal';
    match.bannerT = 40;
    match.timerFrames = 12 * 60;
    p1.x = 560; p2.x = 770;
    p1.facing = 1; p2.facing = -1;
    p1.hp = 0; p1.chip = 0;
    p2.hp = 41; p2.chip = 41;
    p1.meter = 30; p2.meter = 74;
    p2.roundsWon = 1;
    pose(p1, STATE.KO, 60, { dizzy: 40 });
    pose(p2, STATE.WIN, 30);
    match.winner = p2;
    match.winnerName = 'GYOZA';
    match.winnerQuip = 'Gyoza is on fire. Also literally.';
    combat.impactSparks(p1.x, p1.y - 90, 'gyoza', 'special');
    scatter(combat, 8);
  } else {
    throw new Error(`unknown shot: ${name}`);
  }
  return match;
}

export const SHOT_NAMES = ['cover', 'fight', 'special', 'ko'];
