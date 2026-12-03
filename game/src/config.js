// DUMPLING DUEL — shared constants: arena size, fighter stats, move data, colours.
// One job: every number the rest of the game agrees on lives here, so tuning is one edit.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 578; // feet line on the steamer lid
export const FIGHTER_SCALE = 1.6; // resubmit: fighters ~1.6x bigger, closer to camera
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = VIEW_W - 70;
export const ROUND_TIME = 60; // seconds
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const GRAVITY = 0.75;
export const JUMP_VY = -13.5;

// Move table: reach, damage, startup/active/recovery frames, hitstop, knockback.
// Jab is short and snappy; kick reaches further and hits harder; the special is a
// long-range projectile that costs meter. Bao is quicker, Gyoza hits harder.
export const MOVES = {
  jab:    { range: 82,  damage: 4,  startup: 5,  active: 3, recovery: 9,  hitstop: 3, hitstun: 11, knock: 3, meterGain: 6 },
  kick:   { range: 128, damage: 8,  startup: 9,  active: 4, recovery: 15, hitstop: 4, hitstun: 15, knock: 7, meterGain: 9 },
  special:{ range: 999, damage: 14, startup: 14, active: 2, recovery: 20, hitstop: 5, hitstun: 19, knock: 10, meterGain: 0 },
};

export const FIGHTER_DEFS = {
  bao: {
    id: 'bao',
    name: 'BAO',
    title: 'The Steamed Sweetheart',
    body: '#fff3d6', bodyDark: '#f0d9a8', blush: '#ffb3a0',
    accent: '#ff8a5c', meterLabel: 'STEAM',
    speed: 3.5, jumpMul: 1.0,
    jabDamage: 4, kickDamage: 8, specialDamage: 14,
    specialName: 'STEAM BLAST',
    quip: 'Bao is steamed. Literally.',
  },
  gyoza: {
    id: 'gyoza',
    name: 'GYOZA',
    title: 'The Crispy Menace',
    body: '#f2b544', bodyDark: '#c98a1e', blush: '#e2703a',
    accent: '#d9382b', meterLabel: 'CHILI',
    speed: 2.9, jumpMul: 0.96,
    jabDamage: 5, kickDamage: 10, specialDamage: 16,
    specialName: 'CHILI FLURRY',
    quip: 'Gyoza is on fire. Also literally.',
  },
};

// Night-market palette: warm dusk sky, lantern amber, bamboo tan.
// Resubmit: brighter and warmer than the old dark-purple night, so the
// stage never fights the sprites.
export const COLORS = {
  skyTop: '#2b1354',
  skyMid: '#5a2a6e',
  skyLow: '#8a4a58',
  lantern: '#ffb347',
  lanternGlow: 'rgba(255, 179, 71, 0.35)',
  stringLight: '#ffd97a',
  bamboo: '#d9a05b',
  bambooDark: '#a8743a',
  bambooLight: '#eec27f',
  platform: '#8a5a2b',
  hpBao: '#ffe9a8',
  hpGyoza: '#ffb347',
  hpEmpty: '#3a1f3d',
  hpChip: '#ff5d5d',
  meter: '#7fe7ff',
  ink: '#241433',
  cream: '#fff6e3',
};

// Keyboard maps: P1 on the left hand, P2 on the arrows.
export const KEYS_P1 = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
export const KEYS_P2 = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyJ', kick: 'KeyK', special: 'KeyL',
};
