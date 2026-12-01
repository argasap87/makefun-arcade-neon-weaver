// Deterministic screenshot scenes. One job: drive the REAL game (same rules,
// same renderer) into a frozen, photogenic state per ?shot=...&seed=1.
// start = title screen; play = dense mid-wave action; weave = a big closed
// loop mid-detonation; end = game-over with a real final score.
import { CFG } from './config.js';
import { createWorld, startGame, update, autopilotInput } from './world.js';

function simInput(world) {
  return { moveVec: () => autopilotInput(world), weaving: true, wasPressed: () => false, down: () => false };
}

// Run the autopilot for N fixed ticks.
function runTicks(world, n) {
  const input = simInput(world);
  for (let i = 0; i < n; i++) update(world, 1 / 60, input);
  return world;
}

export function applyShot(world, shot, seed) {
  // Fresh deterministic world for the scene.
  const w = createWorld(seed);
  Object.assign(world, w);
  world.time = 0;
  if (shot === 'start') {
    // Title over a lively ambient field: pre-drift the decor specters.
    for (let i = 0; i < 240; i++) update(world, 1 / 60, null);
    world.time = 3.2; // freeze the "press to start" blink on
    return world;
  }
  if (shot === 'play') {
    startGame(world);
    const input = simInput(world);
    // Advance to wave 2 through the real wave-clear path (breather + bonus),
    // so the cover shows drifters + orange Thread-Seekers in a fat multi-kill.
    runTicks(world, 60 * 2);
    world.enemies = [];
    runTicks(world, 60 * 4); // breather ends, wave 2 starts
    // Stage five specters inside the orbit ring (drifters + seekers).
    const staged = world.enemies.slice(0, 5);
    staged.forEach((e, i) => {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      e.x = CFG.W / 2 + Math.cos(a) * 115;
      e.y = CFG.H / 2 + Math.sin(a) * 115;
      e.vx = -Math.cos(a) * 12; e.vy = -Math.sin(a) * 12;
    });
    let guard = 0;
    const d0 = world.stats.detonations;
    while (world.stats.detonations <= d0 && guard < 60 * 40) {
      update(world, 1 / 60, input);
      guard++;
      if (world.state !== 'playing') { startGame(world); }
    }
    for (let i = 0; i < 8; i++) update(world, 1 / 60, input);
    return world;
  }
  if (shot === 'weave') {
    startGame(world);
    // Stage a fat catch: park four drifters inside the orbit ring so the first
    // closed loop detonates into a multi-kill nova (still real enemies, real rules).
    const ring = world.enemies.slice(0, 4);
    ring.forEach((e, i) => {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      e.x = CFG.W / 2 + Math.cos(a) * 110;
      e.y = CFG.H / 2 + Math.sin(a) * 110;
      e.vx = -Math.cos(a) * 12; e.vy = -Math.sin(a) * 12;
    });
    // Play until a detonation happens, then freeze a few frames into the nova.
    const input = simInput(world);
    let guard = 0;
    while (world.stats.detonations < 1 && guard < 60 * 40) {
      update(world, 1 / 60, input);
      guard++;
      if (world.state !== 'playing') { startGame(world); }
    }
    // A few more ticks so particles + nova ring are mid-burst, string still visible.
    for (let i = 0; i < 6; i++) update(world, 1 / 60, input);
    return world;
  }
  if (shot === 'end') {
    startGame(world);
    runTicks(world, 60 * 12); // bank a real score first
    // Then let the specters shred the core: park the player, no weaving.
    const idle = { moveVec: () => ({ x: 0, y: 0 }), weaving: false, wasPressed: () => false, down: () => false };
    let guard = 0;
    while (world.state !== 'over' && guard < 60 * 90) {
      // Herd a drifter onto the core if the field goes quiet.
      if (world.enemies.length && guard % 120 === 0) {
        const e = world.enemies[0];
        e.x = world.player.x + 40; e.y = world.player.y;
        e.vx = -60; e.vy = 0;
      }
      update(world, 1 / 60, idle);
      guard++;
      if (world.state === 'breather') { world.state = 'playing'; world.breatherT = 0; }
    }
    world.time = 1.5;
    return world;
  }
  return world;
}

export { CFG };
