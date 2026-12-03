// DUMPLING DUEL — the fighters: physics, state machine and drawn look.
// Bao is a round steamed bun (cream, big eyes, smile). Gyoza is a golden fried
// crescent (crimped edge, sharper eyes). Silhouette and colour differ at a glance.
import { ARENA_LEFT, ARENA_RIGHT, GRAVITY, GROUND_Y, MAX_HP, MAX_METER, MOVES, FIGHTER_DEFS } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', CROUCH: 'crouch',
  BLOCK: 'block', JAB: 'jab', KICK: 'kick', SPECIAL: 'special',
  HIT: 'hit', KO: 'ko', WIN: 'win',
};

let swingCounter = 0;

export class Fighter {
  constructor(defId, x, facing) {
    this.def = FIGHTER_DEFS[defId];
    this.x = x; this.y = GROUND_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = MAX_HP; this.meter = 0;
    this.state = STATE.IDLE;
    this.stateTime = 0; // frames spent in this state
    this.attack = null; // active move record {kind, data, swingId, hasHit}
    this.hitstun = 0;
    this.roundsWon = 0;
    this.combo = 0; // hits landed in the current string
    this.comboTimer = 0;
    this.flash = 0; // white hit flash frames
    this.dizzy = 0; // circling stars after a big hit
    this.walkPhase = 0;
    this.onGround = true;
  }

  get busy() {
    return [STATE.JAB, STATE.KICK, STATE.SPECIAL, STATE.HIT, STATE.KO, STATE.WIN].includes(this.state);
  }
  get attacking() {
    return this.state === STATE.JAB || this.state === STATE.KICK || this.state === STATE.SPECIAL;
  }
  get isBlocking() {
    return this.state === STATE.BLOCK || this.state === STATE.CROUCH;
  }
  // Distance between the fighters' centres, used by the range checks.
  gapTo(other) { return Math.abs(this.x - other.x); }

  setState(next) {
    this.state = next;
    this.stateTime = 0;
    if (next !== STATE.HIT) this.hitstun = 0;
  }

  startAttack(kind, sfx) {
    const data = MOVES[kind];
    this.attack = { kind, data, swingId: ++swingCounter, hasHit: false, fired: false };
    this.setState(kind === 'jab' ? STATE.JAB : kind === 'kick' ? STATE.KICK : STATE.SPECIAL);
    if (kind === 'special') {
      this.meter -= 50;
      if (sfx) sfx.special();
    } else if (kind === 'jab') { if (sfx) sfx.jab(); }
    else if (sfx) sfx.kick();
  }

  // The swing is live on these frames: startup done, recovery not yet begun.
  attackIsLive() {
    if (!this.attack) return false;
    const t = this.stateTime;
    const d = this.attack.data;
    return t >= d.startup && t < d.startup + d.active;
  }
  attackDone() {
    if (!this.attack) return true;
    const d = this.attack.data;
    return this.stateTime >= d.startup + d.active + d.recovery;
  }

  takeHit(move, fromX, sfx, blocked) {
    if (blocked) {
      this.hp = Math.max(0, this.hp - 1); // chip damage only
      this.meter = Math.min(MAX_METER, this.meter + 8);
      this.x += Math.sign(this.x - fromX) * 6;
      if (sfx) sfx.block();
      return 'blocked';
    }
    const dmg = move.damage;
    this.hp = Math.max(0, this.hp - dmg);
    this.hitstun = move.hitstun;
    this.flash = 4;
    if (move.damage >= 14) this.dizzy = 50;
    this.setState(STATE.HIT);
    this.vx = Math.sign(this.x - fromX) * move.knock * 0.55;
    this.x += Math.sign(this.x - fromX) * move.knock;
    if (this.hp <= 0) {
      this.setState(STATE.KO);
      this.vy = -6;
    }
    return 'hit';
  }

  // One frame of physics + state machine. `pad` is this fighter's controls,
  // `foe` the other fighter, `sfx` the sound bank. Returns events for the match.
  update(pad, foe, sfx, events) {
    this.stateTime++;
    if (this.flash > 0) this.flash--;
    if (this.dizzy > 0) this.dizzy--;
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.combo = 0; }

    // Face the foe while free (never mid-attack or on the floor).
    if (!this.busy && this.state !== STATE.JUMP) {
      this.facing = foe.x >= this.x ? 1 : -1;
    }

    if (this.state === STATE.KO) {
      // Flat on the steamer, sliding to a stop.
      this.vx *= 0.86;
      this.x += this.vx;
      this.y = GROUND_Y;
      return;
    }
    if (this.state === STATE.WIN) {
      this.vx = 0;
      return;
    }
    if (this.state === STATE.HIT) {
      this.x += this.vx;
      this.vx *= 0.82;
      if (this.stateTime >= this.hitstun) {
        this.setState(STATE.IDLE);
        this.vx = 0;
      }
      this.clampArena();
      return;
    }

    // Attacking: the swing plays out; the special launches its projectile once.
    if (this.attacking) {
      if (this.state === STATE.SPECIAL && !this.attack.fired && this.stateTime >= this.attack.data.startup) {
        this.attack.fired = true;
        events.push({ type: 'projectile', owner: this });
      }
      if (this.attackDone()) {
        this.attack = null;
        this.setState(STATE.IDLE);
      }
      this.clampArena();
      return;
    }

    // Free: walk, jump, crouch/block, or start a move.
    const speed = this.def.speed;
    if (pad.held.left) { this.vx = -speed; this.setStateIfFree(STATE.WALK); }
    else if (pad.held.right) { this.vx = speed; this.setStateIfFree(STATE.WALK); }
    else { this.vx = 0; this.setStateIfFree(STATE.IDLE); }
    if (this.state === STATE.WALK) this.walkPhase += 0.35;

    if (pad.pressed.jump && this.onGround) {
      this.vy = -13.5 * this.def.jumpMul;
      this.onGround = false;
      this.setState(STATE.JUMP);
      if (sfx) sfx.jump();
    }
    if (pad.held.block && this.onGround) {
      this.setState(STATE.BLOCK);
      this.vx = 0;
    }
    if (pad.pressed.jab) this.startAttack('jab', sfx);
    else if (pad.pressed.kick) this.startAttack('kick', sfx);
    else if (pad.pressed.special && this.meter >= 50) this.startAttack('special', sfx);

    // Gravity and floor.
    this.vy += GRAVITY;
    this.y += this.vy;
    this.x += this.vx;
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y; this.vy = 0; this.onGround = true;
      if (this.state === STATE.JUMP) this.setState(STATE.IDLE);
    } else this.onGround = false;
    this.clampArena();
  }

  setStateIfFree(next) {
    if (!this.busy && this.state !== STATE.JUMP) this.setState(next);
  }
  clampArena() {
    this.x = Math.max(ARENA_LEFT + 40, Math.min(ARENA_RIGHT - 40, this.x));
  }

  resetRound(x, facing) {
    this.x = x; this.y = GROUND_Y; this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP; this.meter = 0;
    this.attack = null; this.hitstun = 0; this.combo = 0; this.comboTimer = 0;
    this.flash = 0; this.dizzy = 0; this.onGround = true;
    this.setState(STATE.IDLE);
  }
}
