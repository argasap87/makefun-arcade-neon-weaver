// NEON WEAVER — configuration. One job: every tunable number in one place.
export const CFG = {
  W: 1280,
  H: 720,
  BG: '#04050f',
  GRID: 'rgba(56,120,255,0.16)',
  PLAYER_R: 13,
  BASE_SPEED: 340,
  ACCEL: 2600,
  FRICTION: 0.86,
  // Longer active string drags the core down (risk / reward).
  DRAG_MAX: 0.5,
  TRAIL_SPACING: 9,
  TRAIL_MAX_LEN: 2600,
  TRAIL_FADE: 900, // px of trail kept glowing bright
  LOOP_MIN_POINTS: 14,
  LOOP_SELF_SKIP: 12, // ignore the newest N segments when testing self-crossing
  SCORE_PER_ENEMY: 100,
  COMBO_WINDOW: 4.0, // seconds a combo stays alive
  COMBO_MAX: 8,
  LIVES: 3,
  INVULN: 2.2,
  BREATHER: 3.0,
  PARTICLES_PER_KILL: 26,
  SHAKE_MAX: 14,
  ENEMY: {
    drifter: { r: 19, speed: 55, hp: 1, color: '#ff2e88', glow: '#ff5aa8', score: 100 },
    seeker: { r: 16, speed: 118, hp: 1, color: '#ffb300', glow: '#ffd54a', score: 150 },
    ghost: { r: 20, speed: 82, hp: 1, color: '#b388ff', glow: '#d1b3ff', score: 250, wrapsNeeded: 2 },
  },
  COLORS: {
    player: '#37f6ff',
    playerGlow: '#00e5ff',
    string: ['#37f6ff', '#ff2e88', '#ffe14d', '#7CFC00', '#b388ff'],
    text: '#eaf6ff',
    dim: '#8fb3d9',
    gold: '#ffe14d',
  },
};

// Wave table: what spawns, how many, and which tricks appear.
export function waveSpec(wave) {
  return {
    drifters: 6 + wave * 2,
    seekers: wave >= 2 ? 1 + wave : 0,
    ghosts: wave >= 3 ? Math.min(1 + Math.floor((wave - 1) / 2), 5) : 0,
    pockets: wave >= 4 ? Math.min(1 + Math.floor((wave - 2) / 2), 3) : 0,
    speedMul: 1 + (wave - 1) * 0.07,
  };
}
