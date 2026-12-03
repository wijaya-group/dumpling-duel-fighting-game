// DUMPLING DUEL — CPU opponent: a simple readable brain. It walks into range,
// picks a move by distance, blocks when the foe winds up, jumps now and then,
// and fires its special the moment the meter is full. No learning, no cheating:
// it reads the same pads a human does, one decision every few frames.
import { makeRng } from './rng.js';

export class CpuBrain {
  constructor(seed = 99) {
    this.rng = makeRng(seed);
    this.thinkAt = 0;
    this.plan = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  }

  // `me` and `foe` are Fighters, `pad` is the virtual pad this brain drives.
  update(frame, me, foe, pad) {
    // Re-plan every 12 frames, or right after getting hit.
    if (frame < this.thinkAt && me.state !== 'hit') {
      this.applyPlan(pad);
      return;
    }
    this.thinkAt = frame + 12 + Math.floor(this.rng() * 10);
    const plan = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
    const gap = foe.x - me.x;
    const dist = Math.abs(gap);
    const toward = gap > 0 ? 'right' : 'left';

    if (me.state === 'hit' || me.state === 'ko') { this.plan = plan; this.applyPlan(pad); return; }

    // Foe is mid-swing and close: raise the bamboo lid.
    if (foe.attacking && dist < 170 && this.rng() < 0.55) {
      plan.block = true;
    } else if (me.meter >= 50 && dist > 200 && this.rng() < 0.7) {
      plan.special = true; // meter full + space = Chili Flurry / Steam Blast
    } else if (dist > 130) {
      plan[toward] = true;
      if (this.rng() < 0.08) plan.jump = true;
    } else if (dist > 95) {
      const roll = this.rng();
      if (roll < 0.45) plan.kick = true;
      else if (roll < 0.7) plan.jab = true;
      else plan[toward] = true;
    } else {
      const roll = this.rng();
      if (roll < 0.55) plan.jab = true;
      else if (roll < 0.8) plan.kick = true;
      else plan.block = true;
    }
    // Occasional hop to keep it lively.
    if (this.rng() < 0.05) plan.jump = true;

    this.plan = plan;
    this.applyPlan(pad);
  }

  applyPlan(pad) {
    // Attacks are edges: pulse them for one frame, then release.
    for (const action of ['jab', 'kick', 'special', 'jump']) {
      pad.set(action, !!this.plan[action]);
      if (this.plan[action]) this.plan[action] = false;
    }
    pad.set('left', !!this.plan.left);
    pad.set('right', !!this.plan.right);
    pad.set('block', !!this.plan.block);
  }
}
