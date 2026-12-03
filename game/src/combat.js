// DUMPLING DUEL — combat resolution: swings, blocks, projectiles, hitstop and
// the sparks that sell every hit. No DOM here: pure match logic + particles.
import { MOVES, MAX_METER } from './config.js';
import { makeRng, range } from './rng.js';

// A flying special: Bao's steam puff or Gyoza's chili burst.
export class Projectile {
  constructor(owner, x, y, dir, kind) {
    this.owner = owner;
    this.kind = kind; // 'steam' | 'chili'
    this.x = x; this.y = y;
    this.vx = dir * 7.5;
    this.r = kind === 'steam' ? 26 : 20;
    this.alive = true;
    this.damage = owner.def.specialDamage;
    this.travel = 0;
  }
  update() {
    this.x += this.vx;
    this.travel++;
    if (this.x < 40 || this.x > 1240 || this.travel > 150) this.alive = false;
  }
}

// One spark particle: star, chili flake, steam puff or block shard.
export class Particle {
  constructor(x, y, vx, vy, life, size, color, shape) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.size = size; this.color = color; this.shape = shape; // 'star' | 'flake' | 'puff' | 'shard'
    this.rot = 0; this.vr = (Math.random() - 0.5) * 0.4;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    this.vy += this.shape === 'puff' ? -0.02 : 0.12;
    this.vx *= 0.985;
    this.life--;
    this.rot += this.vr;
  }
  get dead() { return this.life <= 0; }
  get alpha() { return Math.max(0, this.life / this.maxLife); }
}

export class Combat {
  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.projectiles = [];
    this.particles = [];
    this.hitstop = 0; // frames the whole fight freezes after a landed hit
    this.shake = 0; // screen shake magnitude, decays fast
    this.events = [];
  }

  reset() {
    this.projectiles = [];
    this.particles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.events = [];
  }

  spawnProjectile(owner) {
    const kind = owner.def.id === 'bao' ? 'steam' : 'chili';
    const p = new Projectile(owner, owner.x + owner.facing * 70, owner.y - 95, owner.facing, kind);
    this.projectiles.push(p);
    this.burst(p.x, p.y, kind === 'steam' ? '#ffffff' : '#ff5a2a', 10, 'puff');
  }

  // A swing connects when it is live, the foe is in reach in front, and this
  // swing has not hit them yet. Returns 'hit' | 'blocked' | null.
  resolveSwing(att, def, sfx) {
    if (!att.attackIsLive() || att.attack.hasHit) return null;
    const reach = att.attack.data.range;
    const dx = (def.x - att.x) * att.facing; // positive when the foe is ahead
    if (dx < -20 || dx > reach) return null;
    if (Math.abs(def.y - att.y) > 130) return null;
    att.attack.hasHit = true;
    const blocked = def.isBlocking && def.facing === -att.facing;
    const move = { damage: att.attack.kind === 'jab' ? att.def.jabDamage : att.attack.kind === 'kick' ? att.def.kickDamage : att.def.specialDamage, hitstun: att.attack.data.hitstun, knock: att.attack.data.knock };
    const result = def.takeHit(move, att.x, sfx, blocked);
    att.meter = Math.min(MAX_METER, att.meter + (blocked ? 4 : att.attack.data.meterGain));
    if (result === 'hit') {
      att.combo++;
      att.comboTimer = 90;
      this.hitstop = att.attack.data.hitstop;
      if (att.attack.data.damage >= 14) this.shake = 7;
      this.impactSparks(def.x - att.facing * 30, def.y - 100, att.def.id, att.attack.kind);
      this.events.push({ type: 'hit', attacker: att, defender: def, damage: move.damage });
    } else {
      this.hitstop = 2;
      this.blockSparks(def.x - att.facing * 34, def.y - 100);
      this.events.push({ type: 'block', attacker: att, defender: def });
    }
    return result;
  }

  resolveProjectile(p, def, sfx) {
    if (!p.alive) return;
    if (Math.abs(def.x - p.x) < 46 && Math.abs(def.y - 100 - p.y) < 90) {
      p.alive = false;
      const blocked = def.isBlocking && def.facing === -Math.sign(p.vx);
      const move = { damage: p.damage, hitstun: 19, knock: 10 };
      const result = def.takeHit(move, p.x - Math.sign(p.vx) * 10, sfx, blocked);
      if (result === 'hit') {
        this.hitstop = 5;
        this.shake = 8;
        this.impactSparks(def.x, def.y - 100, p.owner.def.id, 'special');
        this.events.push({ type: 'hit', attacker: p.owner, defender: def, damage: move.damage });
      } else {
        this.hitstop = 2;
        this.blockSparks(def.x, def.y - 100);
        this.events.push({ type: 'block', attacker: p.owner, defender: def });
      }
    }
  }

  impactSparks(x, y, attackerId, kind, scale = 1) {
    const rng = this.rng;
    const starColor = attackerId === 'bao' ? '#ffe9a8' : '#ff7a3c';
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      const sp = (2 + rng() * 6) * scale;
      this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 1, 18 + rng() * 10, (9 + rng() * 8) * scale, starColor, 'star'));
    }
    // Chili flakes for Gyoza, steam puffs for Bao — the hit reads as theirs.
    for (let i = 0; i < 8; i++) {
      const a = rng() * Math.PI * 2;
      const sp = (1 + rng() * 3.5) * scale;
      if (attackerId === 'gyoza') {
        this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 2, 26, (6 + rng() * 5) * scale, '#d9382b', 'flake'));
      } else {
        this.particles.push(new Particle(x, y, Math.cos(a) * sp * 0.6, -1 - rng() * 2, 30, (12 + rng() * 10) * scale, 'rgba(255,255,255,0.9)', 'puff'));
      }
    }
    if (kind === 'special') {
      for (let i = 0; i < 8; i++) {
        const a = rng() * Math.PI * 2;
        this.particles.push(new Particle(x, y, Math.cos(a) * 5 * scale, Math.sin(a) * 5 * scale, 14, (8 + rng() * 7) * scale, '#7fe7ff', 'shard'));
      }
    }
  }

  blockSparks(x, y, scale = 1) {
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 1.8;
      const sp = (2 + this.rng() * 4) * scale;
      this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 16, (6 + this.rng() * 6) * scale, '#7fe7ff', 'shard'));
    }
  }

  burst(x, y, color, n, shape) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 0.5 + this.rng() * 2.5;
      this.particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 0.8, 24, 6 + this.rng() * 8, color, shape));
    }
  }

  // One combat frame: projectiles fly, particles drift, hitstop counts down.
  update(sfx) {
    if (this.hitstop > 0) { this.hitstop--; return; }
    for (const p of this.projectiles) p.update();
    this.projectiles = this.projectiles.filter((p) => p.alive);
    for (const pt of this.particles) pt.update();
    this.particles = this.particles.filter((pt) => !pt.dead);
    if (this.shake > 0) this.shake *= 0.82;
    if (this.shake < 0.3) this.shake = 0;
  }
  get frozen() { return this.hitstop > 0; }
}
