// NEON WEAVER — rendering. One job: draw the world, HUD and screens on canvas.
import { CFG } from './config.js';

function glowCircle(ctx, x, y, r, color, glow) {
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, t) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const pulse = 1 + Math.sin(t * 4 + e.seed * 9) * 0.08;
  ctx.shadowColor = e.glow; ctx.shadowBlur = 18;
  ctx.fillStyle = e.color;
  ctx.strokeStyle = e.color;
  ctx.lineWidth = 2.5;
  if (e.kind === 'drifter') {
    // Spiky cosmic specter.
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 + e.wobble * 0.3;
      const r = (i % 2 === 0 ? e.r : e.r * 0.55) * pulse;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#04050f';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-e.r * 0.16, -e.r * 0.1, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.r * 0.16, -e.r * 0.1, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'seeker') {
    // Arrowhead hunter with gnashing jaw.
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.beginPath();
    ctx.moveTo(e.r * 1.25, 0); ctx.lineTo(-e.r * 0.8, -e.r * 0.9); ctx.lineTo(-e.r * 0.35, 0); ctx.lineTo(-e.r * 0.8, e.r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#04050f';
    ctx.beginPath(); ctx.arc(e.r * 0.3, 0, e.r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(e.r * 0.3, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  } else {
    // Phase-ghost: translucent double ring, needs a double wrap.
    ctx.globalAlpha = 0.55 + Math.sin(t * 3 + e.seed * 7) * 0.2;
    ctx.beginPath(); ctx.arc(0, 0, e.r * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.62, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-e.r * 0.2, -e.r * 0.12, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.r * 0.2, -e.r * 0.12, 2.6, 0, Math.PI * 2); ctx.fill();
    // Wrap pips: how many wraps it has taken.
    ctx.fillStyle = '#d1b3ff';
    for (let i = 0; i < e.wrapsNeeded; i++) {
      ctx.beginPath(); ctx.arc(-8 + i * 16, e.r + 10, 3.4, 0, Math.PI * 2);
      if (i < e.wraps) ctx.fill(); else ctx.stroke();
    }
  }
  if (e.flash > 0) {
    ctx.globalAlpha = Math.min(1, e.flash * 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 1.15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawString(ctx, world) {
  const tr = world.trail;
  if (tr.length < 2) return;
  // Under-glow pass.
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.shadowColor = '#37f6ff'; ctx.shadowBlur = 18;
  ctx.strokeStyle = 'rgba(55,246,255,0.85)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(tr[0].x, tr[0].y);
  for (let i = 1; i < tr.length; i++) ctx.lineTo(tr[i].x, tr[i].y);
  ctx.stroke();
  // Rainbow core pass: colour cycles along the string.
  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  const cols = CFG.COLORS.string;
  for (let i = 1; i < tr.length; i++) {
    ctx.strokeStyle = cols[Math.floor((i / 14) % cols.length)];
    ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, world, t) {
  const p = world.player;
  if (p.invuln > 0 && Math.floor(t * 12) % 2 === 0 && world.state === 'playing') return; // blink
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.shadowColor = CFG.COLORS.playerGlow; ctx.shadowBlur = 26;
  // Light-core: bright diamond with a hot centre.
  ctx.fillStyle = CFG.COLORS.player;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(0, 10); ctx.lineTo(-12, 0); ctx.lineTo(0, -10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  // Engine flame opposite the heading.
  const flame = 8 + Math.sin(t * 30) * 3;
  ctx.fillStyle = '#ffb300';
  ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawHUD(ctx, world) {
  const t = world.time;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Lives: glowing diamonds, top-left.
  ctx.fillStyle = CFG.COLORS.dim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CORES', 28, 34);
  for (let i = 0; i < CFG.LIVES; i++) {
    const x = 96 + i * 30, y = 28;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.shadowColor = i < world.lives ? '#37f6ff' : '#223';
    ctx.shadowBlur = i < world.lives ? 12 : 0;
    ctx.fillStyle = i < world.lives ? '#37f6ff' : 'rgba(120,140,170,0.25)';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  // Score, top-centre, big and readable at 300 px.
  ctx.textAlign = 'center';
  ctx.shadowColor = '#37f6ff'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), CFG.W / 2, 52);
  ctx.shadowBlur = 0;
  ctx.fillStyle = CFG.COLORS.dim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('SCORE', CFG.W / 2, 74);
  // Combo meter under the score.
  if (world.combo > 1) {
    const w = 180 * (world.comboTimer / CFG.COMBO_WINDOW);
    ctx.fillStyle = '#ffe14d';
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 10;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(`COMBO x${Math.min(world.combo, CFG.COMBO_MAX)}`, CFG.W / 2, 102);
    ctx.fillRect(CFG.W / 2 - 90, 110, Math.max(0, w), 5);
    ctx.shadowBlur = 0;
  }
  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, CFG.W - 28, 44);
  ctx.fillStyle = CFG.COLORS.dim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`${world.enemies.length} SPECTERS`, CFG.W - 28, 66);
  // String drag meter, bottom-left: longer web = slower core.
  const dragPct = world.trailLen / CFG.TRAIL_MAX_LEN;
  ctx.textAlign = 'left';
  ctx.fillStyle = CFG.COLORS.dim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('WEB LENGTH  —  LONGER WEB = SLOWER CORE', 28, CFG.H - 44);
  ctx.fillStyle = 'rgba(120,140,170,0.3)';
  ctx.fillRect(28, CFG.H - 34, 220, 8);
  ctx.fillStyle = dragPct > 0.75 ? '#ff2e88' : '#37f6ff';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
  ctx.fillRect(28, CFG.H - 34, 220 * Math.min(1, dragPct), 8);
  ctx.shadowBlur = 0;
  // Mute hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = CFG.COLORS.dim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(world.muted ? 'M — SOUND OFF' : 'M — MUTE   P — PAUSE', CFG.W - 28, CFG.H - 28);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,24,0.82)';
  ctx.strokeStyle = 'rgba(55,246,255,0.5)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 24;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function draw(ctx, world) {
  const t = world.time;
  ctx.save();
  // Screen shake.
  if (world.shake > 0.3) ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  // Background.
  ctx.fillStyle = CFG.BG;
  ctx.fillRect(-20, -20, CFG.W + 40, CFG.H + 40);
  // Starfield: deterministic hash-based stars, fills the dark void.
  ctx.save();
  for (let i = 0; i < 160; i++) {
    const hx = (i * 2654435761) % 1280;
    const hy = (i * 40503 + 97) % 720;
    const tw = 0.35 + 0.3 * Math.sin(t * 2 + i);
    ctx.globalAlpha = Math.max(0.08, tw * ((i % 5 === 0) ? 0.9 : 0.45));
    ctx.fillStyle = i % 7 === 0 ? '#ffe14d' : i % 5 === 0 ? '#37f6ff' : '#cfe6ff';
    const s = i % 11 === 0 ? 2.4 : 1.4;
    ctx.fillRect(hx, hy, s, s);
  }
  ctx.restore();
  // Grid.
  ctx.strokeStyle = CFG.GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= CFG.W; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, CFG.H); }
  for (let y = 0; y <= CFG.H; y += 64) { ctx.moveTo(0, y); ctx.lineTo(CFG.W, y); }
  ctx.stroke();
  // Nebula blobs: soft radial gradients, no hard edges.
  ctx.save();
  const neb = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(4,5,15,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  neb(220, 150, 190, 'rgba(123,47,255,0.20)');
  neb(1060, 560, 210, 'rgba(255,46,136,0.16)');
  neb(980, 130, 160, 'rgba(0,229,255,0.14)');
  ctx.restore();

  // Gravity pockets.
  for (const pk of world.pockets) {
    ctx.save();
    ctx.strokeStyle = 'rgba(179,136,255,0.55)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#b388ff'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(pk.x, pk.y, pk.r * (0.9 + Math.sin(t * 2 + pk.phase) * 0.08), 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(179,136,255,0.10)';
    ctx.fill();
    ctx.fillStyle = '#d1b3ff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRAVITY POCKET', pk.x, pk.y - pk.r - 8);
    ctx.restore();
  }

  drawString(ctx, world);
  for (const e of world.enemies) drawEnemy(ctx, e, t);
  if (world.state !== 'title') drawPlayer(ctx, world, t);

  // Detonation novas.
  for (const n of world.novas) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, n.t / 0.55);
    ctx.strokeStyle = n.color; ctx.lineWidth = 9;
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 34;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 0.82, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Particles.
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.shadowColor = pt.color; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Floating score popups.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 22px system-ui, sans-serif';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.min(1, f.t);
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color; ctx.shadowBlur = 10;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();

  // Flash on nova.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.flash * 0.9})`;
    ctx.fillRect(-20, -20, CFG.W + 40, CFG.H + 40);
  }
  ctx.restore();

  // HUD on top of everything during play states.
  if (world.state !== 'title') drawHUD(ctx, world);

  if (world.state === 'title') {
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,15,0.55)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    // Decorative rotating rainbow web ring behind the panel — live energy.
    ctx.save();
    ctx.translate(CFG.W / 2, CFG.H / 2);
    ctx.rotate(Math.sin(t * 0.25) * 0.12);
    ctx.lineWidth = 6;
    ctx.shadowBlur = 22;
    const cols = CFG.COLORS.string;
    for (let i = 0; i < 48; i++) {
      const a0 = (i / 48) * Math.PI * 2 + t * 0.15;
      const a1 = ((i + 1) / 48) * Math.PI * 2 + t * 0.15;
      ctx.strokeStyle = cols[i % cols.length];
      ctx.shadowColor = cols[i % cols.length];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * 470, Math.sin(a0) * 300);
      ctx.lineTo(Math.cos(a1) * 470, Math.sin(a1) * 300);
      ctx.stroke();
    }
    ctx.restore();
    // Drifting sparkles around the panel — live energy in the central void.
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + t * 0.2 * (i % 2 === 0 ? 1 : -1);
      const rx = 430 + (i % 3) * 40;
      const ry = 260 + (i % 4) * 30;
      const x = CFG.W / 2 + Math.cos(a) * rx;
      const y = CFG.H / 2 + Math.sin(a) * ry;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 3 + i * 1.7);
      ctx.fillStyle = CFG.COLORS.string[i % CFG.COLORS.string.length];
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(x, y, 2.5 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 34;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '900 96px system-ui, sans-serif';
    ctx.fillText('NEON WEAVER', CFG.W / 2, 220);
    ctx.shadowColor = '#ff2e88'; ctx.shadowBlur = 22;
    ctx.fillStyle = '#ffe14d';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('Weave laser webs. Trap the specters. Detonate the loop.', CFG.W / 2, 278);
    ctx.shadowBlur = 0;
    panel(ctx, CFG.W / 2 - 330, 320, 660, 190);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('WASD / ARROWS — fly your light-core', CFG.W / 2, 362);
    ctx.fillText('HOLD MOUSE or SPACE — draw your laser string', CFG.W / 2, 398);
    ctx.fillText('CLOSE A LOOP around specters to detonate them', CFG.W / 2, 434);
    ctx.fillStyle = '#8fb3d9';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('Longer web = slower core. Ghosts need a DOUBLE wrap.', CFG.W / 2, 472);
    ctx.fillStyle = '#37f6ff';
    ctx.font = '800 30px system-ui, sans-serif';
    const blink = 0.65 + Math.sin(t * 5) * 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('— PRESS SPACE OR CLICK TO START —', CFG.W / 2, 580);
    ctx.restore();
  }

  if (world.state === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,15,0.6)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 24;
    ctx.fillText('PAUSED', CFG.W / 2, 350);
    ctx.shadowBlur = 0;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillStyle = '#8fb3d9';
    ctx.fillText('Press P to resume', CFG.W / 2, 400);
    ctx.restore();
  }

  if (world.state === 'breather') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe14d';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 20;
    ctx.fillText(`WAVE ${world.wave} CLEARED!  +${world.waveBonus} BONUS`, CFG.W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(`Next wave in ${Math.ceil(world.breatherT)}…`, CFG.W / 2, 192);
    ctx.restore();
  }

  if (world.state === 'over') {
    ctx.save();
    ctx.fillStyle = 'rgba(4,5,15,0.72)';
    ctx.fillRect(0, 0, CFG.W, CFG.H);
    panel(ctx, CFG.W / 2 - 360, 150, 720, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e4d';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.shadowColor = '#ff2e4d'; ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', CFG.W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', CFG.W / 2, 316);
    ctx.fillStyle = '#ffe14d';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 20;
    ctx.fillText(String(world.score), CFG.W / 2, 384);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(`Wave reached: ${world.wave}      Best combo: x${world.bestCombo}`, CFG.W / 2, 438);
    ctx.fillStyle = '#37f6ff';
    ctx.font = '800 26px system-ui, sans-serif';
    const blink = 0.65 + Math.sin(t * 5) * 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('— PRESS R OR SPACE TO PLAY AGAIN —', CFG.W / 2, 516);
    ctx.restore();
  }
}
