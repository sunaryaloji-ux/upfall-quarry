// Drawing: the sky phase that follows the flips, the two islands in flat colours with a little grain,
// the six gems with their own sparkle, the digger and its pick, the loose blocks while they fall, the
// HUD (hearts, gems, flip countdown, the gravity arrow, the hotbar) and the title, pause, win and lost
// screens.
import {
  AIR, BEACON, BLOCKS, FLIP_EVERY, GEM_TIERS, HEARTS, HOTBAR, PLAYER, SKY_PHASES, TILE, VIEW,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const GEM_LOOK = new Map(GEM_TIERS.map((tier) => [tier.id, tier]));

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A stable 0..1 from a cell and a channel, so grain never dances between frames. */
function grain(x, y, channel) {
  let n = (x * 374761393 + y * 668265263 + channel * 1442695041) | 0;
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177) | 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function shade(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((value >> 16) & 255) + amount));
  const gch = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (value & 255) + amount));
  return `rgb(${r},${gch},${b})`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');

  // ---- the sky and the far background -------------------------------------------------------

  function drawSky(game) {
    const { run } = game;
    const phase = SKY_PHASES[run.flips % SKY_PHASES.length];
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, phase.top);
    sky.addColorStop(1, phase.bottom);
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stars drift with the camera, and only come out when the phase is dark enough.
    if (phase.stars > 0) {
      const t = performance.now() / 1000;
      for (let i = 0; i < 110; i += 1) {
        const sx = ((grain(i, 3, 1) * 1600 - game.camera.x * 0.18) % 1600 + 1600) % 1600 - 160;
        const sy = grain(i, 7, 2) * VIEW.height * 0.92;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
        g.fillStyle = `rgba(226,238,255,${phase.stars * twinkle * 0.9})`;
        const size = grain(i, 11, 3) > 0.86 ? 2.4 : 1.4;
        g.fillRect(Math.round(sx), Math.round(sy), size, size);
      }
    }

    // A sun by day and a moon by night, hanging in the gap between the islands.
    const bodyY = VIEW.height * (run.gravityDir > 0 ? 0.2 : 0.8);
    const glow = g.createRadialGradient(VIEW.width * 0.78, bodyY, 8, VIEW.width * 0.78, bodyY, 120);
    const bright = run.flips % SKY_PHASES.length === 2 ? 'rgba(226,236,255,' : 'rgba(255,238,186,';
    glow.addColorStop(0, `${bright}0.85)`);
    glow.addColorStop(1, `${bright}0)`);
    g.fillStyle = glow;
    g.fillRect(VIEW.width * 0.78 - 130, bodyY - 130, 260, 260);

    // Distant islets: small blocky rocks on a slower layer than the world, for depth in the gap.
    for (let i = 0; i < 9; i += 1) {
      const bx = ((i * 263 + 60 - game.camera.x * 0.3) % 1500 + 1500) % 1500 - 160;
      const by = 70 + grain(i, 1, 5) * (VIEW.height - 220);
      const size = 7 + grain(i, 2, 6) * 9;
      const wide = 2 + Math.floor(grain(i, 3, 7) * 3);
      g.fillStyle = `rgba(24,30,50,${0.14 + grain(i, 4, 8) * 0.1})`;
      for (let col = 0; col < wide; col += 1) {
        for (let row = 0; row < 2; row += 1) {
          if (grain(i, col * 3 + row, 11) < 0.25) continue;
          g.fillRect(Math.round(bx + col * size), Math.round(by + row * size), Math.round(size) - 1, Math.round(size) - 1);
        }
      }
    }
  }

  // ---- blocks --------------------------------------------------------------------------------

  function drawGem(sx, sy, tier, t) {
    const cx = sx + TILE / 2;
    const cy = sy + TILE / 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + tier.points);
    g.fillStyle = 'rgba(12,14,22,0.85)';
    g.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    g.fillStyle = shade(tier.color, -18);
    g.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);

    const halo = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 0.95);
    halo.addColorStop(0, `${tier.color}cc`);
    halo.addColorStop(1, `${tier.color}00`);
    g.fillStyle = halo;
    g.fillRect(sx - TILE, sy - TILE, TILE * 3, TILE * 3);

    g.beginPath();
    g.moveTo(cx, cy - 11 - pulse * 2);
    g.lineTo(cx + 9 + pulse, cy);
    g.lineTo(cx, cy + 11 + pulse * 2);
    g.lineTo(cx - 9 - pulse, cy);
    g.closePath();
    g.fillStyle = tier.color;
    g.fill();
    g.strokeStyle = tier.rim;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = tier.sparkle;
    g.globalAlpha = 0.55 + 0.45 * pulse;
    g.fillRect(cx - 1.5, cy - 6, 3, 5);
    g.globalAlpha = 1;
    // Four rays, turning slowly.
    g.strokeStyle = `${tier.sparkle}aa`;
    g.lineWidth = 1.5;
    const ray = 10 + pulse * 5;
    g.beginPath();
    g.moveTo(cx - ray, cy);
    g.lineTo(cx + ray, cy);
    g.moveTo(cx, cy - ray);
    g.lineTo(cx, cy + ray);
    g.stroke();
  }

  function drawShard(sx, sy, t) {
    const cx = sx + TILE / 2;
    const cy = sy + TILE / 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    g.fillStyle = '#161d22';
    g.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    g.beginPath();
    g.moveTo(cx, cy - 12);
    g.lineTo(cx + 8, cy - 1);
    g.lineTo(cx + 3, cy + 12);
    g.lineTo(cx - 6, cy + 8);
    g.lineTo(cx - 9, cy - 3);
    g.closePath();
    g.fillStyle = BLOCKS[14].color;
    g.fill();
    g.strokeStyle = '#d6fff6';
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = `rgba(214,255,246,${0.35 + pulse * 0.5})`;
    g.fillRect(cx - 2, cy - 6, 3, 9);
  }

  function drawBeacon(sx, sy, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    g.fillStyle = '#3a2a17';
    g.fillRect(sx, sy, TILE, TILE);
    g.fillStyle = BLOCKS[BEACON].color;
    g.fillRect(sx + 5, sy + 5, TILE - 10, TILE - 10);
    const halo = g.createRadialGradient(sx + TILE / 2, sy + TILE / 2, 4, sx + TILE / 2, sy + TILE / 2, 90);
    halo.addColorStop(0, `rgba(255,236,170,${0.75})`);
    halo.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = halo;
    g.fillRect(sx - 90, sy - 90, TILE + 180, TILE + 180);
    g.fillStyle = '#fffdf0';
    g.beginPath();
    g.arc(sx + TILE / 2, sy + TILE / 2, 5 + pulse * 2, 0, Math.PI * 2);
    g.fill();
  }

  function drawBlock(id, sx, sy, x, y, t) {
    const block = BLOCKS[id];
    if (id === BEACON) {
      drawBeacon(sx, sy, t);
      return;
    }
    if (GEM_LOOK.has(id)) {
      drawGem(sx, sy, GEM_LOOK.get(id), t);
      return;
    }
    if (id === 14) {
      drawShard(sx, sy, t);
      return;
    }
    g.fillStyle = block.color;
    g.fillRect(sx, sy, TILE, TILE);

    // Grain: a handful of stable speckles per cell, so a stone face reads as stone.
    for (let i = 0; i < 5; i += 1) {
      const px = sx + 3 + grain(x, y, i) * (TILE - 8);
      const py = sy + 3 + grain(y, x, i + 9) * (TILE - 8);
      g.fillStyle = grain(x, y, i + 20) > 0.5 ? shade(block.color, 16) : shade(block.color, -18);
      g.fillRect(Math.round(px), Math.round(py), 3, 3);
    }
    if (id === 1) {
      g.fillStyle = shade(block.color, 22);
      g.fillRect(sx, sy, TILE, 8);
    }
    g.strokeStyle = 'rgba(0,0,0,0.22)';
    g.lineWidth = 1;
    g.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
    g.strokeStyle = `${block.edge}55`;
    g.beginPath();
    g.moveTo(sx + 2, sy + TILE - 2);
    g.lineTo(sx + 2, sy + 2);
    g.lineTo(sx + TILE - 2, sy + 2);
    g.stroke();
  }

  function drawTiles(game, t) {
    const { world, camera, run } = game;
    const x0 = Math.floor(camera.x / TILE) - 1;
    const y0 = Math.floor(camera.y / TILE) - 1;
    const cols = Math.ceil(VIEW.width / TILE) + 2;
    const rows = Math.ceil(VIEW.height / TILE) + 2;
    for (let y = y0; y < y0 + rows; y += 1) {
      for (let x = x0; x < x0 + cols; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        drawBlock(id, sx, sy, x, y, t);
        // A loose block hanging in mid-air gets a warning notch on the side it will fall toward.
        if (BLOCKS[id].loose && !world.anchoredAt(x, y)) {
          const ahead = world.get(x, y + run.gravityDir);
          if (ahead === AIR) {
            g.fillStyle = 'rgba(255,196,90,0.9)';
            g.fillRect(sx + TILE / 2 - 2, sy + (run.gravityDir > 0 ? TILE - 6 : 3), 4, 3);
          }
        }
      }
    }
  }

  /** Faint vertical streaks through the gap, so a flip reads as motion across the whole frame. */
  function drawDrift(game) {
    if (game.run.flips < 1) return;
    const t = performance.now() / 1000;
    const span = VIEW.height + 120;
    g.fillStyle = 'rgba(255,240,210,0.16)';
    for (let i = 0; i < 30; i += 1) {
      const x = grain(i, 1, 3) * VIEW.width;
      const raw = (grain(i, 2, 4) * span + t * 130 * -game.run.gravityDir) % span;
      const y = (raw + span) % span - 60;
      g.fillRect(Math.round(x), Math.round(y), 2, 24 + grain(i, 3, 5) * 22);
    }
  }

  // ---- the digger ----------------------------------------------------------------------------

  function drawPlayer(game, t) {
    const { player, camera, run } = game;
    const b = player.body;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    const px = b.x * TILE - camera.x + w / 2;
    const py = b.y * TILE - camera.y + h / 2;
    const swing = b.onGround ? Math.sin(b.walkPhase) : 0.4;
    const blink = run.invuln > 0 ? 0.55 + 0.45 * Math.sin(t * 22) : 1;

    g.save();
    g.globalAlpha = blink;
    g.translate(px, py);
    if (b.dir < 0) g.scale(1, -1);
    g.scale(b.facing, 1);
    if (b.onGround && Math.abs(b.vx) > 0.1) g.rotate(swing * 0.05);

    // Shadow against whichever surface is behind.
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.ellipse(0, h / 2 + 1, w * 0.44, 4, 0, 0, Math.PI * 2);
    g.fill();

    // Backpack.
    g.fillStyle = '#6b4a2e';
    g.fillRect(-w * 0.52, -h * 0.16, w * 0.22, h * 0.42);
    // Suit.
    g.fillStyle = '#e8722f';
    g.fillRect(-w * 0.34, -h * 0.2, w * 0.68, h * 0.52);
    g.fillStyle = '#c65a20';
    g.fillRect(-w * 0.34, h * 0.22, w * 0.68, h * 0.12);
    // Head with a lamp on the helmet.
    g.fillStyle = '#f0c89a';
    g.fillRect(-w * 0.28, -h * 0.46, w * 0.56, h * 0.26);
    g.fillStyle = '#f2c14b';
    g.fillRect(-w * 0.32, -h * 0.5, w * 0.64, h * 0.12);
    g.fillStyle = '#fff6c9';
    g.fillRect(w * 0.14, -h * 0.48, w * 0.12, h * 0.08);
    // Visor.
    g.fillStyle = '#1a2233';
    g.fillRect(-w * 0.16, -h * 0.38, w * 0.4, h * 0.07);
    // Legs.
    g.fillStyle = '#3b3f4d';
    g.fillRect(-w * 0.3, h * 0.32, w * 0.24, h * 0.18 + Math.abs(swing) * 3);
    g.fillRect(w * 0.06, h * 0.32, w * 0.24, h * 0.18 + (1 - Math.abs(swing)) * 3);
    // Pick.
    g.save();
    g.translate(w * 0.36, h * 0.02);
    g.rotate(-0.5 + swing * 0.7);
    g.fillStyle = '#8a5f34';
    g.fillRect(-2, -h * 0.3, 5, h * 0.34);
    g.fillStyle = '#cfd6e0';
    g.fillRect(-12, -h * 0.34, 26, 6);
    g.restore();
    g.restore();
    g.globalAlpha = 1;
  }

  function drawAim(game, mouse) {
    if (!mouse || !mouse.inside) return;
    const cell = game.cellAt(mouse.x, mouse.y);
    const reach = game.player.reaches(cell.x, cell.y);
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    g.strokeStyle = reach ? 'rgba(255,255,255,0.95)' : 'rgba(255,120,120,0.75)';
    g.lineWidth = 2;
    g.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
  }

  function drawBeam(game, t) {
    if (!game.run.beaconPlaced) return;
    const { x, y } = game.run.beacon;
    const sx = x * TILE - game.camera.x + TILE / 2;
    const sy = y * TILE - game.camera.y + TILE / 2;
    const beam = g.createLinearGradient(0, 0, 0, VIEW.height);
    beam.addColorStop(0, 'rgba(255,236,170,0)');
    beam.addColorStop(0.5, `rgba(255,236,170,${0.5 + 0.2 * Math.sin(t * 3)})`);
    beam.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = beam;
    g.fillRect(sx - 12, 0, 24, VIEW.height);
    g.fillStyle = 'rgba(255,252,235,0.5)';
    g.fillRect(sx - 3, 0, 6, VIEW.height);
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const alpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      g.globalAlpha = alpha;
      g.fillRect(
        Math.round(p.x * TILE - game.camera.x),
        Math.round(p.y * TILE - game.camera.y),
        Math.round(p.size),
        Math.round(p.size),
      );
    }
    g.globalAlpha = 1;
  }

  // ---- the HUD -------------------------------------------------------------------------------

  function heartPath(x, y, size) {
    g.beginPath();
    g.moveTo(x, y + size * 0.32);
    g.bezierCurveTo(x, y - size * 0.1, x + size * 0.5, y - size * 0.12, x + size * 0.5, y + size * 0.22);
    g.bezierCurveTo(x + size * 0.5, y - size * 0.12, x + size, y - size * 0.1, x + size, y + size * 0.32);
    g.bezierCurveTo(x + size, y + size * 0.62, x + size * 0.5, y + size * 0.82, x + size * 0.5, y + size);
    g.bezierCurveTo(x + size * 0.5, y + size * 0.82, x, y + size * 0.62, x, y + size * 0.32);
    g.closePath();
  }

  function panel(x, y, w, h, radius = 10) {
    g.beginPath();
    g.roundRect(x, y, w, h, radius);
    g.fillStyle = 'rgba(10,14,24,0.62)';
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1;
    g.stroke();
  }

  function drawArrow(x, y, size, dir, color) {
    g.save();
    g.translate(x, y);
    g.scale(1, dir);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, size * 0.55);
    g.lineTo(-size * 0.42, size * 0.05);
    g.lineTo(-size * 0.16, size * 0.05);
    g.lineTo(-size * 0.16, -size * 0.5);
    g.lineTo(size * 0.16, -size * 0.5);
    g.lineTo(size * 0.16, size * 0.05);
    g.lineTo(size * 0.42, size * 0.05);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawHud(game, t) {
    const { run } = game;

    // Hearts.
    panel(20, 18, 168, 52);
    for (let i = 0; i < HEARTS; i += 1) {
      heartPath(34 + i * 40, 30, 26);
      g.fillStyle = i < run.hearts ? '#f0506e' : 'rgba(255,255,255,0.16)';
      g.fill();
      g.strokeStyle = i < run.hearts ? '#ff9fb0' : 'rgba(255,255,255,0.22)';
      g.lineWidth = 1.5;
      g.stroke();
    }

    // Gems and score.
    panel(VIEW.width - 316, 18, 296, 52);
    g.font = `bold 18px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.fillText(`GEMS ${run.gems}/6`, VIEW.width - 300, 51);
    GEM_TIERS.forEach((tier, i) => {
      const cx = VIEW.width - 200 + i * 27;
      const taken = run.gemTaken[i];
      g.beginPath();
      g.moveTo(cx, 27);
      g.lineTo(cx + 8, 40);
      g.lineTo(cx, 55);
      g.lineTo(cx - 8, 40);
      g.closePath();
      g.fillStyle = taken ? tier.color : 'rgba(255,255,255,0.10)';
      g.fill();
      g.strokeStyle = taken ? tier.sparkle : 'rgba(255,255,255,0.2)';
      g.lineWidth = 1;
      g.stroke();
    });

    // Score under the hearts.
    g.font = `13px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.78)';
    g.fillText(`SCORE ${run.score}`, 24, 96);

    // Gravity arrow and the flip countdown, top center.
    const dir = run.gravityDir;
    const warn = run.warning;
    const pulse = 0.5 + 0.5 * Math.sin(t * (warn ? 14 : 4));
    panel(VIEW.width / 2 - 176, 18, 352, 76);
    drawArrow(VIEW.width / 2 - 114, 56, 30, dir, warn ? `rgba(255,${140 - pulse * 60},110,1)` : '#8fe3ff');
    g.textAlign = 'left';
    g.font = `bold 22px ${FONT}`;
    g.fillStyle = warn ? `rgb(255,${150 - pulse * 70},120)` : '#d8f4ff';
    g.fillText(dir > 0 ? 'DOWN' : 'UP', VIEW.width / 2 - 88, 52);
    g.font = `12px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.62)';
    g.fillText(warn ? 'GRAVITY FLIP IMMINENT' : 'GRAVITY HOLDS', VIEW.width / 2 - 88, 70);

    // Countdown bar.
    const seconds = Math.max(0, run.flipClock);
    const barW = 132;
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(VIEW.width / 2 + 26, 52, barW, 8);
    g.fillStyle = warn ? '#ff8a5c' : '#6fd7a2';
    g.fillRect(VIEW.width / 2 + 26, 52, barW * Math.min(1, seconds / FLIP_EVERY), 8);
    g.font = `bold 13px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.textAlign = 'right';
    g.fillText(`${seconds.toFixed(1)}s`, VIEW.width / 2 + 166, 62);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = `11px ${FONT}`;
    g.fillText(`NEXT FLIP IN`, VIEW.width / 2 + 26, 44);

    // Shards and the phase.
    g.textAlign = 'left';
    g.font = `13px ${FONT}`;
    g.fillStyle = run.shards > 0 ? '#9ff6e6' : 'rgba(255,255,255,0.5)';
    g.fillText(`FLIP SHARDS ${run.shards}  [F]`, 24, 118);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(`${SKY_PHASES[run.flips % SKY_PHASES.length].name}  ·  FLIPS ${run.flips}  ·  ${formatTime(run.time)}`, 24, 138);

    // Hotbar.
    const count = HOTBAR.length + 1;
    const slotW = 62;
    const startX = VIEW.width / 2 - (count * slotW) / 2;
    const y = VIEW.height - 82;
    HOTBAR.forEach((id, i) => {
      const x = startX + i * slotW;
      const chosen = run.slot === i;
      g.fillStyle = 'rgba(8,12,20,0.66)';
      g.fillRect(x, y, slotW - 6, slotW - 6);
      g.fillStyle = BLOCKS[id].color;
      g.fillRect(x + 12, y + 10, 32, 32);
      g.strokeStyle = chosen ? '#ffffff' : 'rgba(255,255,255,0.22)';
      g.lineWidth = chosen ? 3 : 1.5;
      g.strokeRect(x + 0.5, y + 0.5, slotW - 7, slotW - 7);
      g.fillStyle = '#ffffff';
      g.font = `bold 12px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(String(run.carried[id] ?? 0), x + (slotW - 6) / 2, y + slotW - 12);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.font = `10px ${FONT}`;
      g.fillText(String(i + 1), x + 7, y + 14);
    });

    // The Beacon Core slot.
    const bx = startX + HOTBAR.length * slotW;
    const ready = run.beaconReady;
    g.fillStyle = 'rgba(8,12,20,0.66)';
    g.fillRect(bx, y, slotW - 6, slotW - 6);
    if (ready) {
      g.fillStyle = '#ffe9a8';
      g.fillRect(bx + 14, y + 12, 28, 28);
    } else {
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 2;
      g.strokeRect(bx + 16, y + 14, 24, 24);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.font = `bold 18px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('?', bx + 28, y + 36);
    }
    g.strokeStyle = run.slot === HOTBAR.length ? '#ffffff' : 'rgba(255,255,255,0.22)';
    g.lineWidth = run.slot === HOTBAR.length ? 3 : 1.5;
    g.strokeRect(bx + 0.5, y + 0.5, slotW - 7, slotW - 7);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.font = `10px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(String(HOTBAR.length + 1), bx + 7, y + 14);

    // Message strip.
    if (run.message && (run.messageTime > 0 || run.mode !== MODE_PLAY)) {
      g.textAlign = 'center';
      g.font = `bold 20px ${FONT}`;
      const width = Math.min(VIEW.width - 120, g.measureText(run.message).width + 56);
      g.fillStyle = 'rgba(8,12,20,0.72)';
      g.beginPath();
      g.roundRect(VIEW.width / 2 - width / 2, VIEW.height - 148, width, 44, 12);
      g.fill();
      g.fillStyle = '#fff6d8';
      g.fillText(run.message, VIEW.width / 2, VIEW.height - 119);
    }
    g.textAlign = 'left';
  }

  // ---- screens -------------------------------------------------------------------------------

  function card(lines, dim = 0.66) {
    g.fillStyle = `rgba(6,10,20,${dim})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    lines.forEach(([text, size, y, color, weight]) => {
      if (!text) return;
      g.font = `${weight ? 'bold ' : ''}${size}px ${FONT}`;
      g.fillStyle = color ?? '#ffffff';
      g.fillText(text, VIEW.width / 2, y);
    });
    g.textAlign = 'left';
  }

  function drawTitle(game, best) {
    const t = performance.now() / 1000;
    // A soft veil over the bright day sky, so the words read without hiding the islands.
    const veil = g.createLinearGradient(0, 0, 0, VIEW.height);
    veil.addColorStop(0, 'rgba(6,10,20,0.68)');
    veil.addColorStop(0.42, 'rgba(6,10,20,0.34)');
    veil.addColorStop(1, 'rgba(6,10,20,0.68)');
    g.fillStyle = veil;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    const title = g.createLinearGradient(0, 150, 0, 260);
    title.addColorStop(0, '#ffe9a8');
    title.addColorStop(0.5, '#8fe3ff');
    title.addColorStop(1, '#c39bff');
    g.textAlign = 'center';
    g.font = `bold 84px ${FONT}`;
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillText('UPFALL QUARRY', VIEW.width / 2 + 4, 196);
    g.fillStyle = title;
    g.fillText('UPFALL QUARRY', VIEW.width / 2, 190);
    g.font = `20px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.86)';
    g.fillText('A voxel dig between two islands, where gravity keeps changing its mind.', VIEW.width / 2, 228);

    g.fillStyle = `rgba(255,235,180,${0.55 + 0.25 * Math.sin(t * 2)})`;
    g.font = `bold 22px ${FONT}`;
    g.fillText('Press Space or click to start digging', VIEW.width / 2, 292);

    // Controls card.
    panel(VIEW.width / 2 - 430, 330, 860, 250, 18);
    g.textAlign = 'left';
    const rows = [
      ['A / D or arrows', 'walk the island you are standing on'],
      ['Space', 'jump, against whichever way is down'],
      ['Mouse', 'left click mines, right click builds'],
      ['1 - 4', 'pick dirt, stone, sand or gravel'],
      ['5', 'the Beacon Core, once all six gems are yours'],
      ['F', 'spend a Flip Shard to flip gravity early'],
    ];
    rows.forEach(([key, what], i) => {
      const y = 362 + i * 36;
      g.font = `bold 17px ${FONT}`;
      g.fillStyle = '#ffe9a8';
      g.fillText(key, VIEW.width / 2 - 400, y);
      g.font = `16px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.84)';
      g.fillText(what, VIEW.width / 2 - 190, y);
    });
    g.textAlign = 'center';
    g.font = `15px ${FONT}`;
    g.fillStyle = 'rgba(255,255,255,0.82)';
    g.fillText('Every 20 seconds gravity turns over. Dig down for six gems, dig up for the rarest, then raise a Beacon on either island.', VIEW.width / 2, 616);
    g.fillStyle = 'rgba(150,232,255,0.92)';
    g.fillText('Loose sand and gravel fall toward whatever is down. What you build stays put.', VIEW.width / 2, 642);
    if (best > 0) {
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillText(`Best score ${best}`, VIEW.width / 2, 676);
    }
    g.textAlign = 'left';
  }

  function drawWon(game, best) {
    const { run } = game;
    card([
      ['BEACON LIT', 70, 214, '#ffe9a8', true],
      [`${run.gems} of 6 gems, ${run.score} points`, 26, 262],
      [`Time ${formatTime(run.time)}   ·   Flips survived ${run.flips}`, 20, 300, 'rgba(255,255,255,0.82)'],
      [`${run.dug} blocks dug, ${run.placed} built, ${run.shards} shards left`, 18, 332, 'rgba(255,255,255,0.66)'],
      [best > 0 && best >= run.score ? `Best score ${best}` : 'A new best score', 18, 372, '#8fe3ff'],
      ['Press Space to run a new quarry', 24, 452, '#ffffff', true],
    ], 0.6);
  }

  function drawLost(game) {
    const { run } = game;
    card([
      ['THE QUARRY KEEPS YOU', 44, 240, '#ff9fb0', true],
      [`${run.gems} of 6 gems   ·   ${run.score} points   ·   ${formatTime(run.time)}`, 22, 300],
      [`${run.dug} blocks dug, ${run.placed} built, ${run.flips} flips`, 18, 336, 'rgba(255,255,255,0.7)'],
      ['Press Space to try again', 24, 410, '#ffffff', true],
    ], 0.68);
  }

  function drawPaused(game) {
    card([
      ['PAUSED', 54, 330, '#ffffff', true],
      ['Press P or Space to carry on', 22, 386, 'rgba(255,255,255,0.85)'],
      ['Every 20 seconds gravity turns over. Anchored blocks never fall.', 16, 428, 'rgba(255,255,255,0.6)'],
    ], 0.55);
    void game;
  }

  // ---- the frame -----------------------------------------------------------------------------

  /** Paint the whole frame for `game` in its mode; `mouse` aims the reticle, `best` is kept for cards. */
  function draw(game, mouse, best = 0) {
    const { run } = game;
    const t = performance.now() / 1000;
    const shake = run.shake > 0 ? run.shake * 9 : 0;
    g.save();
    if (shake > 0) g.translate(Math.sin(t * 70) * shake, Math.cos(t * 61) * shake);

    drawSky(game);
    drawTiles(game, t);
    drawDrift(game);
    drawBeam(game, t);
    drawParticles(game);
    drawPlayer(game, t);

    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) drawAim(game, mouse);

    // The phase tint: the world is lit differently after every flip.
    const phase = SKY_PHASES[run.flips % SKY_PHASES.length];
    g.fillStyle = phase.tint;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // The flip warning: a shimmer over everything and two hot edges, for three seconds.
    if (run.warning && (run.mode === MODE_PLAY || run.mode === MODE_PAUSED)) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 12);
      g.fillStyle = `rgba(255,140,90,${0.05 + pulse * 0.08})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
      const edge = g.createLinearGradient(0, 0, 0, 120);
      edge.addColorStop(0, `rgba(255,150,90,${0.25 + pulse * 0.3})`);
      edge.addColorStop(1, 'rgba(255,150,90,0)');
      g.fillStyle = edge;
      g.fillRect(0, run.gravityDir < 0 ? VIEW.height - 120 : 0, VIEW.width, 120);
    }

    if (run.flash > 0) {
      g.fillStyle = `rgba(255,60,90,${run.flash * 0.35})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    g.restore();

    if (run.mode === MODE_TITLE) drawTitle(game, best);
    else if (run.mode === MODE_PLAY) drawHud(game, t);
    else if (run.mode === MODE_PAUSED) {
      drawHud(game, t);
      drawPaused(game);
    } else if (run.mode === MODE_WON) {
      drawHud(game, t);
      drawWon(game, best);
    } else if (run.mode === MODE_LOST) {
      drawHud(game, t);
      drawLost(game);
    }
  }

  return { draw };
}
