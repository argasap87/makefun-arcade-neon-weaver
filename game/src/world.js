// NEON WEAVER — world state and rules. One job: the simulation, no drawing.
// The player pilots a light-core; holding mouse / Space lays an elastic laser
// string. Closing the string into a loop around specters detonates them.
import { CFG, waveSpec } from './config.js';
import { makeRng } from './random.js';

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    state: 'title', // title | playing | paused | breather | over
    time: 0,
    score: 0,
    bestCombo: 0,
    combo: 0,
    comboTimer: 0,
    lives: CFG.LIVES,
    wave: 1,
    waveBonus: 0,
    breatherT: 0,
    shake: 0,
    flash: 0,
    muted: false,
    player: { x: CFG.W / 2, y: CFG.H / 2 + 80, vx: 0, vy: 0, invuln: 0, angle: -Math.PI / 2 },
    trail: [], // [{x,y}] laser string points, oldest first
    trailLen: 0,
    enemies: [],
    pockets: [],
    particles: [],
    novas: [], // expanding detonation rings
    floats: [], // floating score popups {x,y,text,t,color}
    events: [], // sound hooks drained by main.js: 'zap' | 'chime' | 'thud' | 'loop'
    announcements: [],
    stats: { detonations: 0, kills: 0, loopsClosed: 0, livesLost: 0, wavesCleared: 0 },
    lastDetonation: null,
  };
  spawnDecor(world);
  return world;
}

function spawnDecor(world) {
  // Ambient specters drifting behind the title screen.
  for (let i = 0; i < 7; i++) spawnEnemy(world, 'drifter', true);
}

export function startGame(world) {
  world.state = 'playing';
  world.score = 0; world.combo = 0; world.bestCombo = 0; world.comboTimer = 0;
  world.lives = CFG.LIVES; world.wave = 1;
  world.trail = []; world.trailLen = 0;
  world.particles = []; world.novas = []; world.floats = [];
  world.player.x = CFG.W / 2; world.player.y = CFG.H / 2 + 80;
  world.player.vx = 0; world.player.vy = 0; world.player.invuln = 2;
  world.enemies = []; world.pockets = [];
  world.stats = { detonations: 0, kills: 0, loopsClosed: 0, livesLost: 0, wavesCleared: 0 };
  startWave(world, 1);
  announce(world, 'Wave 1 — weave a loop around the drifters!');
}

export function announce(world, msg) {
  world.announcements.push(msg);
}

function spawnEnemy(world, kind, decor = false) {
  const rng = world.rng;
  const spec = CFG.ENEMY[kind];
  const edge = rng.int(0, 3);
  let x, y;
  const m = 60;
  if (edge === 0) { x = rng.range(m, CFG.W - m); y = m; }
  else if (edge === 1) { x = rng.range(m, CFG.W - m); y = CFG.H - m; }
  else if (edge === 2) { x = m; y = rng.range(m, CFG.H - m); }
  else { x = CFG.W - m; y = rng.range(m, CFG.H - m); }
  // Keep spawns away from the player at wave start.
  if (!decor && Math.hypot(x - world.player.x, y - world.player.y) < 220) { x = CFG.W - x; y = CFG.H - y; }
  const a = rng.angle();
  world.enemies.push({
    kind, x, y, r: spec.r, color: spec.color, glow: spec.glow,
    vx: Math.cos(a) * spec.speed, vy: Math.sin(a) * spec.speed,
    speed: spec.speed, wraps: 0, wrapsNeeded: spec.wrapsNeeded || 1,
    wobble: rng.range(0, Math.PI * 2), wobbleSpeed: rng.range(0.8, 2.2),
    flash: 0, chewT: 0, seed: rng.next(),
  });
}

export function startWave(world, wave) {
  const spec = waveSpec(wave);
  world.wave = wave;
  for (let i = 0; i < spec.drifters; i++) spawnEnemy(world, 'drifter');
  for (let i = 0; i < spec.seekers; i++) spawnEnemy(world, 'seeker');
  for (let i = 0; i < spec.ghosts; i++) spawnEnemy(world, 'ghost');
  world.pockets = [];
  for (let i = 0; i < spec.pockets; i++) {
    world.pockets.push({
      x: world.rng.range(220, CFG.W - 220), y: world.rng.range(180, CFG.H - 180),
      r: world.rng.range(90, 130), pull: world.rng.range(240, 340),
      phase: world.rng.range(0, Math.PI * 2),
    });
  }
}

// ---- geometry helpers ----
function segIntersects(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  if (t > 0.01 && t < 0.999 && u > 0.01 && u < 0.999) {
    return { x: a.x + t * r.x, y: a.y + t * r.y, t };
  }
  return null;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function polyArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    a += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y);
  }
  return Math.abs(a / 2);
}

function burst(world, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = world.rng.angle();
    const s = world.rng.range(speed * 0.25, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: world.rng.range(0.4, 1.1), maxLife: 1.1,
      size: world.rng.range(3, 8), color,
    });
  }
}

// ---- loop detonation ----
function detonateLoop(world, poly) {
  const area = polyArea(poly);
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  const caught = world.enemies.filter((e) => pointInPolygon(e.x, e.y, poly));
  world.stats.loopsClosed++;
  if (caught.length === 0) {
    // Empty loop still fizzles into a small sparkle — the web is spent.
    burst(world, cx, cy, '#37f6ff', 8, 120);
    world.events.push('loop');
    return;
  }
  world.combo = world.comboTimer > 0 ? world.combo + 1 : 1;
  world.comboTimer = CFG.COMBO_WINDOW;
  world.bestCombo = Math.max(world.bestCombo, world.combo);
  const comboMul = Math.min(world.combo, CFG.COMBO_MAX);
  const sizeMul = 1 + Math.min(area / 120000, 2); // bigger web, bigger payout
  let gained = 0;
  for (const e of caught) {
    if (e.kind === 'ghost' && e.wraps + 1 < e.wrapsNeeded) {
      e.wraps += 1;
      e.flash = 0.6;
      // Ghost shrugs off a single wrap: knock it out of the loop.
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy) || 1;
      e.x = cx + (dx / d) * (Math.sqrt(area / Math.PI) + 60);
      e.y = cy + (dy / d) * (Math.sqrt(area / Math.PI) + 60);
      e.x = Math.max(30, Math.min(CFG.W - 30, e.x));
      e.y = Math.max(30, Math.min(CFG.H - 30, e.y));
      world.floats.push({ x: e.x, y: e.y - 24, text: 'DOUBLE-WRAP!', t: 1.2, color: '#d1b3ff' });
      continue;
    }
    const pts = Math.round(CFG.ENEMY[e.kind].score * sizeMul * comboMul);
    gained += pts;
    world.stats.kills++;
    burst(world, e.x, e.y, e.color, CFG.PARTICLES_PER_KILL);
    world.floats.push({ x: e.x, y: e.y, text: `+${pts}`, t: 1.1, color: e.color });
    e.dead = true;
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  if (gained > 0) {
    world.score += gained;
    world.stats.detonations++;
    world.novas.push({ x: cx, y: cy, r: 10, maxR: Math.sqrt(area / Math.PI) + 90, t: 0.55, color: '#ffffff' });
    world.shake = Math.min(CFG.SHAKE_MAX, 6 + caught.length * 2);
    world.flash = 0.18;
    world.events.push('zap');
    world.lastDetonation = { x: cx, y: cy, gained, count: caught.length, t: world.time };
    announce(world, `Nova! +${gained} — ${caught.length} specter${caught.length > 1 ? 's' : ''} caught, combo x${comboMul}`);
  }
}

function loseLife(world) {
  world.lives--;
  world.stats.livesLost++;
  world.player.invuln = CFG.INVULN;
  world.trail = []; world.trailLen = 0;
  world.combo = 0; world.comboTimer = 0;
  world.shake = CFG.SHAKE_MAX;
  world.flash = 0.25;
  burst(world, world.player.x, world.player.y, '#ff2e4d', 90, 420);
  world.novas.push({ x: world.player.x, y: world.player.y, r: 10, maxR: 220, t: 0.7, color: '#ff2e4d' });
  world.events.push('thud');
  announce(world, world.lives > 0 ? `Core shredded! ${world.lives} ${world.lives === 1 ? 'core' : 'cores'} left` : 'Game over');
  if (world.lives <= 0) {
    world.state = 'over';
    announce(world, `Game over — final score ${world.score}, wave ${world.wave}, best combo x${world.bestCombo}`);
  }
}

// ---- autopilot (drives deterministic screenshot scenes through the real rules) ----
export function autopilotInput(world) {
  // Fly a steady circle around the nearest specters so the string reliably
  // self-crosses and closes a loop around them; dodge any specter too close.
  const p = world.player;
  if (!world.autoCenter) world.autoCenter = { x: CFG.W / 2, y: CFG.H / 2 };
  // Target: centroid of the 3 nearest enemies; ease toward it slowly so the
  // orbit ring stays stable enough for the string to self-cross.
  const near = [...world.enemies].sort((a, b) =>
    Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 3);
  if (near.length) {
    const cx = near.reduce((s, e) => s + e.x, 0) / near.length;
    const cy = near.reduce((s, e) => s + e.y, 0) / near.length;
    world.autoCenter.x += (cx - world.autoCenter.x) * 0.02;
    world.autoCenter.y += (cy - world.autoCenter.y) * 0.02;
    // Keep the action framed in the middle of the arena.
    world.autoCenter.x = Math.max(400, Math.min(880, world.autoCenter.x));
    world.autoCenter.y = Math.max(240, Math.min(480, world.autoCenter.y));
  }
  const tx = world.autoCenter.x, ty = world.autoCenter.y;
  const dx = p.x - tx, dy = p.y - ty, d = Math.hypot(dx, dy) || 1;
  const orbitR = 200;
  const radial = (orbitR - d) / orbitR; // pull in/out toward the orbit ring
  let mx = (-dy / d) + (dx / d) * radial * 0.9;
  let my = (dx / d) + (dy / d) * radial * 0.9;
  // Repel from nearby enemies so the run survives long enough to detonate.
  for (const e of world.enemies) {
    const ex = p.x - e.x, ey = p.y - e.y, ed = Math.hypot(ex, ey);
    if (ed < 90 && ed > 1) {
      const wgt = (90 - ed) / 90 * 2.2;
      mx += (ex / ed) * wgt; my += (ey / ed) * wgt;
    }
  }
  const ml = Math.hypot(mx, my) || 1;
  return { x: mx / ml, y: my / ml, weaving: true };
}

// ---- main update ----
export function update(world, dt, input) {
  world.time += dt;
  // Decay fx always.
  world.shake = Math.max(0, world.shake - dt * 30);
  world.flash = Math.max(0, world.flash - dt);
  for (const pt of world.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.96; pt.vy *= 0.96; pt.life -= dt; }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const n of world.novas) { n.r += (n.maxR - n.r) * dt * 7; n.t -= dt; }
  world.novas = world.novas.filter((n) => n.t > 0);
  for (const f of world.floats) { f.y -= 34 * dt; f.t -= dt; }
  world.floats = world.floats.filter((f) => f.t > 0);
  if (world.comboTimer > 0) { world.comboTimer -= dt; if (world.comboTimer <= 0) world.combo = 0; }

  if (world.state === 'title') {
    driftEnemies(world, dt, 1);
    return;
  }
  if (world.state === 'paused' || world.state === 'over') {
    driftEnemies(world, dt, 0.4);
    return;
  }
  if (world.state === 'breather') {
    world.breatherT -= dt;
    driftEnemies(world, dt, 0.5);
    if (world.breatherT <= 0) {
      startWave(world, world.wave + 1);
      world.state = 'playing';
      announce(world, `Wave ${world.wave} — ${waveSpec(world.wave).seekers ? 'Thread-Seekers hunt your web! ' : ''}${waveSpec(world.wave).ghosts ? 'Phase-Ghosts need a double wrap! ' : ''}${waveSpec(world.wave).pockets ? 'Gravity pockets bend your path!' : ''}`);
    }
    return;
  }

  // ---- playing ----
  const p = world.player;
  const mv = input ? input.moveVec() : { x: 0, y: 0 };
  const weaving = input ? input.weaving : false;

  // Gravity pockets bend the core.
  for (const pk of world.pockets) {
    const dx = pk.x - p.x, dy = pk.y - p.y, d = Math.hypot(dx, dy);
    if (d < pk.r * 2 && d > 30) {
      const pull = pk.pull * (1 - d / (pk.r * 2)) * dt;
      p.vx += (dx / d) * pull; p.vy += (dy / d) * pull;
    }
  }

  const drag = 1 - CFG.DRAG_MAX * Math.min(1, world.trailLen / CFG.TRAIL_MAX_LEN);
  const top = CFG.BASE_SPEED * drag;
  p.vx += mv.x * CFG.ACCEL * dt;
  p.vy += mv.y * CFG.ACCEL * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > top) { p.vx = (p.vx / sp) * top; p.vy = (p.vy / sp) * top; }
  p.vx *= Math.pow(CFG.FRICTION, dt * 60);
  p.vy *= Math.pow(CFG.FRICTION, dt * 60);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (sp > 20) p.angle = Math.atan2(p.vy, p.vx);
  p.x = Math.max(24, Math.min(CFG.W - 24, p.x));
  p.y = Math.max(24, Math.min(CFG.H - 24, p.y));
  if (p.invuln > 0) p.invuln -= dt;

  // Lay string while weaving.
  if (weaving) {
    const last = world.trail[world.trail.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= CFG.TRAIL_SPACING) {
      world.trail.push({ x: p.x, y: p.y });
      if (last) world.trailLen += Math.hypot(p.x - last.x, p.y - last.y);
      // Cap the string: oldest points burn away.
      while (world.trailLen > CFG.TRAIL_MAX_LEN && world.trail.length > 2) {
        const a = world.trail[0], b = world.trail[1];
        world.trailLen -= Math.hypot(b.x - a.x, b.y - a.y);
        world.trail.shift();
      }
    }
    // Self-crossing = closed loop.
    const n = world.trail.length;
    if (n > CFG.LOOP_MIN_POINTS + CFG.LOOP_SELF_SKIP) {
      const a = world.trail[n - 2], b = world.trail[n - 1];
      for (let i = 0; i < n - CFG.LOOP_SELF_SKIP; i++) {
        const hit = segIntersects(a, b, world.trail[i], world.trail[i + 1]);
        if (hit) {
          const poly = world.trail.slice(i + 1);
          poly.push({ x: hit.x, y: hit.y });
          // Spend the loop portion of the string.
          const spent = world.trail.slice(i + 1);
          let spentLen = 0;
          for (let k = 1; k < spent.length; k++) spentLen += Math.hypot(spent[k].x - spent[k - 1].x, spent[k].y - spent[k - 1].y);
          world.trail = world.trail.slice(0, i + 1);
          world.trailLen = Math.max(0, world.trailLen - spentLen);
          detonateLoop(world, poly);
          break;
        }
      }
    }
  } else if (world.trail.length > 0) {
    // Let go: the string dissolves fast.
    world.trail = [];
    world.trailLen = 0;
  }

  // Enemies.
  const spec = waveSpec(world.wave);
  const speedMul = spec.speedMul;
  for (const e of world.enemies) {
    e.wobble += e.wobbleSpeed * dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.kind === 'drifter') {
      e.x += e.vx * speedMul * dt + Math.cos(e.wobble) * 14 * dt;
      e.y += e.vy * speedMul * dt + Math.sin(e.wobble) * 14 * dt;
      if (e.x < 30 || e.x > CFG.W - 30) e.vx *= -1;
      if (e.y < 30 || e.y > CFG.H - 30) e.vy *= -1;
      e.x = Math.max(24, Math.min(CFG.W - 24, e.x));
      e.y = Math.max(24, Math.min(CFG.H - 24, e.y));
    } else if (e.kind === 'seeker') {
      // Hunt the player, but stop to chew the nearest laser line.
      let tx = p.x, ty = p.y;
      if (world.trail.length > 4) {
        let best = null, bestD = 70;
        for (const pt of world.trail) {
          const d = Math.hypot(pt.x - e.x, pt.y - e.y);
          if (d < bestD) { bestD = d; best = pt; }
        }
        if (best) {
          tx = best.x; ty = best.y;
          e.chewT += dt;
          if (e.chewT > 0.35) {
            e.chewT = 0;
            // Chew away trail points near the seeker.
            const kept = [];
            for (const pt of world.trail) {
              if (Math.hypot(pt.x - e.x, pt.y - e.y) > 26) kept.push(pt);
            }
            if (kept.length !== world.trail.length) {
              world.trailLen = Math.max(0, world.trailLen - (world.trail.length - kept.length) * CFG.TRAIL_SPACING);
              world.trail = kept;
              burst(world, e.x, e.y, '#ffb300', 4, 90);
            }
          }
        }
      }
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
      e.vx += (dx / d) * 320 * dt;
      e.vy += (dy / d) * 320 * dt;
      const es = Math.hypot(e.vx, e.vy);
      const cap = e.speed * speedMul;
      if (es > cap) { e.vx = (e.vx / es) * cap; e.vy = (e.vy / es) * cap; }
      e.x += e.vx * dt; e.y += e.vy * dt;
    } else if (e.kind === 'ghost') {
      // Phase-ghost: drifts, blinks sideways, ignores single wraps.
      const blink = Math.sin(e.wobble * 0.7) > 0.86 ? 2.4 : 1;
      e.x += e.vx * speedMul * blink * dt;
      e.y += e.vy * speedMul * blink * dt;
      if (e.x < 30 || e.x > CFG.W - 30) e.vx *= -1;
      if (e.y < 30 || e.y > CFG.H - 30) e.vy *= -1;
    }
    // Gravity pockets bend enemies too.
    for (const pk of world.pockets) {
      const dx = pk.x - e.x, dy = pk.y - e.y, d = Math.hypot(dx, dy);
      if (d < pk.r && d > 30) { e.x += (dx / d) * 40 * dt; e.y += (dy / d) * 40 * dt; }
    }
    // Core hit.
    if (p.invuln <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < e.r + CFG.PLAYER_R - 4) {
      loseLife(world);
      if (world.state !== 'playing') return;
      // Knock the enemy away so it cannot chain-hit.
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      e.x = p.x + (dx / d) * 120; e.y = p.y + (dy / d) * 120;
    }
  }

  // Wave cleared?
  if (world.enemies.length === 0 && world.state === 'playing') {
    const bonus = 250 * world.wave;
    world.score += bonus;
    world.waveBonus = bonus;
    world.stats.wavesCleared++;
    world.state = 'breather';
    world.breatherT = CFG.BREATHER;
    world.events.push('chime');
    announce(world, `Wave ${world.wave} cleared! +${bonus} bonus — next wave incoming`);
  }
}

function driftEnemies(world, dt, mul) {
  for (const e of world.enemies) {
    e.wobble += e.wobbleSpeed * dt;
    e.x += e.vx * mul * dt;
    e.y += e.vy * mul * dt;
    if (e.x < 30 || e.x > CFG.W - 30) e.vx *= -1;
    if (e.y < 30 || e.y > CFG.H - 30) e.vy *= -1;
    e.x = Math.max(24, Math.min(CFG.W - 24, e.x));
    e.y = Math.max(24, Math.min(CFG.H - 24, e.y));
  }
}
