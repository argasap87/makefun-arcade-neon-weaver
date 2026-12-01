// NEON WEAVER — boot + game loop + WebAudio bleeps + aria-live status.
// One job: wire input, world, render and sound together.
import { CFG } from './config.js';
import { createWorld, startGame, update } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const world = createWorld(seed);
const input = createInput(canvas);

// ---- sound: WebAudio oscillators only, no assets, no network ----
let audioCtx = null;
function ensureAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}
function beep(freq, dur, type = 'square', vol = 0.12, slideTo = null) {
  if (world.muted || !audioCtx) return;
  try {
    const t0 = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur);
  } catch { /* sound is optional */ }
}
function playEvent(ev) {
  if (ev === 'zap') { beep(880, 0.28, 'sawtooth', 0.14, 110); beep(1320, 0.18, 'square', 0.08, 220); }
  else if (ev === 'chime') { beep(523, 0.16, 'sine', 0.12); setTimeout(() => beep(784, 0.22, 'sine', 0.12), 110); }
  else if (ev === 'thud') { beep(160, 0.3, 'triangle', 0.18, 55); }
  else if (ev === 'loop') { beep(440, 0.08, 'sine', 0.06, 660); }
}

let lastAnnounced = '';
function announceLatest() {
  const msg = world.announcements[world.announcements.length - 1];
  if (msg && msg !== lastAnnounced) {
    lastAnnounced = msg;
    statusEl.textContent = `Score ${world.score}, wave ${world.wave}, ${world.lives} cores left. ${msg}`;
  }
}

// ---- shot mode: deterministic frozen scene for screenshots ----
let frozen = false;
if (shot) {
  applyShot(world, shot, seed);
  frozen = true;
  announceLatest();
  draw(ctx, world);
  document.title = `NEON WEAVER — shot ${shot}`;
}

// ---- live loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    if (input.wasPressed('p', 'P') && (world.state === 'playing' || world.state === 'paused')) {
      world.state = world.state === 'playing' ? 'paused' : 'playing';
      announceLatest();
    }
    if (input.wasPressed('m', 'M')) { world.muted = !world.muted; }
    if (world.state === 'title' && (input.wasPressed(' ', 'Spacebar') || input.mouse.down)) {
      ensureAudio(); startGame(world);
    } else if (world.state === 'over' && (input.wasPressed('r', 'R', ' ', 'Spacebar'))) {
      ensureAudio(); startGame(world);
    } else if (world.state === 'playing' || world.state === 'breather' || world.state === 'title' || world.state === 'paused') {
      if (world.state !== 'paused') update(world, dt, input);
    }
    while (world.events.length) playEvent(world.events.shift());
    announceLatest();
    input.endFrame();
  }
  draw(ctx, world);
  requestAnimationFrame(frame);
}
if (!frozen) requestAnimationFrame(frame);
else requestAnimationFrame(() => { draw(ctx, world); }); // one repaint for fonts

// Expose the live world for headless play-testing.
window.__NW = { world, CFG, startGame, update };
