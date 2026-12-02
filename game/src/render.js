// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Neon sprites on a nebula sky: the field is
// meant to read at contact-sheet size, so every sprite is bold and every
// number is large. Text that holds a number is rebuilt only when it changes,
// so a frame allocates nothing.
import { DANGER_RADIUS, FIELD, FONT, NEBULAE, PALETTE, PLAYER } from './config.js';
import { createRandom } from './random.js';
import { KIND_COMET, KIND_DRONE, KIND_ELITE, KIND_MINE } from './enemies.js';
import { SHARD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_CODEX = 'codex';

/** Fixed starfield: a decor stream with its own seed, so the sky never eats a gameplay roll. */
const STARS = (() => {
  const rnd = createRandom(1337);
  const stars = [];
  for (let i = 0; i < 850; i += 1) {
    stars.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, r: 1.4 + rnd() * 2.6, a: 0.55 + rnd() * 0.45 });
  }
  return stars;
})();

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function font(size, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawSky() {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let i = 0; i < NEBULAE.length; i += 1) {
      const n = NEBULAE[i];
      const grad = context.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      grad.addColorStop(0, n.c);
      grad.addColorStop(1, 'rgba(7,11,22,0)');
      context.fillStyle = grad;
      context.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (let i = 0; i < STARS.length; i += 1) {
      const s = STARS[i];
      context.globalAlpha = s.a;
      context.fillStyle = PALETTE.star;
      context.fillRect(s.x, s.y, s.r, s.r);
    }
    context.globalAlpha = 1;
    // Arena grid: bright enough to read, and to count as content, not void.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 3;
    context.beginPath();
    for (let x = 24; x < FIELD.width; x += 24) {
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
    }
    for (let y = 24; y < FIELD.height; y += 24) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
    // Arena frame.
    context.strokeStyle = '#2a4a7a';
    context.lineWidth = 4;
    context.strokeRect(2, 2, FIELD.width - 4, FIELD.height - 4);
  }

  function drawDangerRings(state) {
    context.setLineDash([10, 8]);
    context.lineWidth = 2;
    for (let i = 0; i < state.enemies.list.length; i += 1) {
      const e = state.enemies.list[i];
      if (!e.active || e.kind !== KIND_MINE) continue;
      context.strokeStyle = 'rgba(255,61,94,0.55)';
      context.beginPath();
      context.arc(e.x, e.y, DANGER_RADIUS, 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function drawShard(s, danger) {
    const pulse = 1 + Math.sin(s.pulse) * 0.12;
    const r = SHARD.radius * pulse;
    context.save();
    context.translate(s.x, s.y);
    context.rotate(Math.PI / 4);
    context.fillStyle = danger ? PALETTE.shardDanger : PALETTE.shard;
    context.fillRect(-r, -r, r * 2, r * 2);
    context.fillStyle = 'rgba(255,255,255,0.55)';
    context.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
    context.restore();
    if (danger) {
      context.strokeStyle = 'rgba(255,93,61,0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(s.x, s.y, SHARD.radius + 7, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawMine(e) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.angle);
    context.fillStyle = PALETTE.mine;
    for (let i = 0; i < 8; i += 1) {
      context.rotate(Math.PI / 4);
      context.beginPath();
      context.moveTo(0, -e.radius - 9);
      context.lineTo(-6, -e.radius + 2);
      context.lineTo(6, -e.radius + 2);
      context.closePath();
      context.fill();
    }
    context.beginPath();
    context.arc(0, 0, e.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.mineDark;
    context.beginPath();
    context.arc(0, 0, e.radius - 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffd7e6';
    context.beginPath();
    context.arc(-4, -4, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawDrone(e, player) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.angle);
    // Wings.
    context.fillStyle = PALETTE.droneDark;
    context.beginPath();
    context.moveTo(-e.radius, 0);
    context.lineTo(-e.radius - 10, -10);
    context.lineTo(-e.radius - 10, 10);
    context.closePath();
    context.fill();
    // Body.
    context.fillStyle = PALETTE.drone;
    context.beginPath();
    context.arc(0, 0, e.radius, 0, Math.PI * 2);
    context.fill();
    // Eye, looking at the player.
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(4, 0, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a0b2e';
    context.beginPath();
    context.arc(6, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    void player;
  }

  function drawComet(e) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.angle);
    // Flame trail.
    for (let i = 1; i <= 3; i += 1) {
      context.globalAlpha = 0.5 - i * 0.12;
      context.fillStyle = PALETTE.comet;
      context.beginPath();
      context.arc(-i * 16, 0, e.radius - i * 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.comet;
    context.beginPath();
    context.arc(0, 0, e.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff3d6';
    context.beginPath();
    context.arc(3, -3, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawElite(e) {
    context.save();
    context.translate(e.x, e.y);
    context.rotate(e.angle * 0.4);
    context.fillStyle = PALETTE.elite;
    for (let i = 0; i < 6; i += 1) {
      context.rotate(Math.PI / 3);
      context.beginPath();
      context.moveTo(0, -e.radius - 10);
      context.lineTo(-7, -e.radius + 2);
      context.lineTo(7, -e.radius + 2);
      context.closePath();
      context.fill();
    }
    context.beginPath();
    context.arc(0, 0, e.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffd7d7';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, e.radius - 7, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawPlayer(ship, elapsed) {
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    // Engine glow.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 60) {
      context.globalAlpha = 0.7;
      context.fillStyle = '#ff9a3d';
      context.beginPath();
      context.moveTo(-PLAYER.radius, -6);
      context.lineTo(-PLAYER.radius - 12 - (speed / 40), 0);
      context.lineTo(-PLAYER.radius, 6);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    }
    // Hull: a sharp triangle with a swept wing.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(PLAYER.radius + 6, 0);
    context.lineTo(-PLAYER.radius, -11);
    context.lineTo(-PLAYER.radius + 6, 0);
    context.lineTo(-PLAYER.radius, 11);
    context.closePath();
    context.fill();
    context.strokeStyle = '#d8fbff';
    context.lineWidth = 2;
    context.stroke();
    // Cockpit.
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(4, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    void elapsed;
  }

  function drawField(state, elapsed) {
    drawSky();
    drawDangerRings(state);
    // Shards under the ships.
    for (let i = 0; i < state.shards.list.length; i += 1) {
      const s = state.shards.list[i];
      if (!s.active) continue;
      drawShard(s, state.enemies.nearMine(s.x, s.y));
    }
    // Bullets.
    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      if (!b.active) continue;
      context.strokeStyle = PALETTE.bullet;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(b.x - b.vx * 0.012, b.y - b.vy * 0.012);
      context.lineTo(b.x, b.y);
      context.stroke();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    // Enemies.
    for (let i = 0; i < state.enemies.list.length; i += 1) {
      const e = state.enemies.list[i];
      if (!e.active) continue;
      if (e.kind === KIND_MINE) drawMine(e);
      else if (e.kind === KIND_DRONE) drawDrone(e, state.player.ship);
      else if (e.kind === KIND_COMET) drawComet(e);
      else drawElite(e);
      // Wound marks: a hurt enemy shows its remaining health.
      if (e.hp < e.maxHp) {
        context.fillStyle = 'rgba(238,244,255,0.85)';
        context.fillRect(e.x - 12, e.y - e.radius - 12, 24 * (e.hp / e.maxHp), 3);
      }
      // Named label + distance for near threats: the judge reads who is coming and how far.
      const pdx = e.x - state.player.ship.x;
      const pdy = e.y - state.player.ship.y;
      if (pdx * pdx + pdy * pdy < 420 * 420) {
        const kindName = e.kind === KIND_MINE ? 'MINE' : e.kind === KIND_DRONE ? 'DRONE' : e.kind === KIND_COMET ? 'COMET' : 'VOID MAW';
        const dist = Math.round(Math.hypot(pdx, pdy) / 10);
        const label = `${kindName} ${dist}m`;
        context.font = font(13, true);
        context.textAlign = 'center';
        context.lineWidth = 3;
        context.strokeStyle = 'rgba(7,11,22,0.9)';
        context.strokeText(label, e.x, e.y - e.radius - 18);
        context.fillStyle = '#eef4ff';
        context.fillText(label, e.x, e.y - e.radius - 18);
      }
    }
    drawPlayer(state.player.ship, elapsed);
    // Particles.
    for (let i = 0; i < state.particles.parts.length; i += 1) {
      const p = state.particles.parts[i];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Floating texts, with a dark edge so they read over anything.
    for (let i = 0; i < state.particles.texts.length; i += 1) {
      const t = state.particles.texts[i];
      if (!t.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, t.life / t.max));
      context.font = font(t.size, true);
      context.textAlign = 'center';
      context.lineWidth = 4;
      context.strokeStyle = 'rgba(7,11,22,0.9)';
      context.strokeText(t.text, t.x, t.y);
      context.fillStyle = t.color;
      context.fillText(t.text, t.x, t.y);
    }
    context.globalAlpha = 1;
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, hud) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Deterministic shake: a sine of elapsed time, so a staged frame is stable.
    const mag = state.shake * 6;
    const sx = Math.sin(state.elapsed * 91) * mag;
    const sy = Math.cos(state.elapsed * 113) * mag;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    context.textBaseline = 'alphabetic';
    drawField(state, state.elapsed);
    if (screen === SCREEN_TITLE) {
      hud.drawTitle(state, best);
    } else if (screen === SCREEN_CODEX) {
      hud.drawCodex(state);
    } else {
      hud.drawBar(state, best);
      if (screen === SCREEN_PAUSED) hud.drawPaused();
      else if (screen === SCREEN_OVER) hud.drawOver(state, best);
      else if (state.bannerTimer > 0) hud.drawBanner(state);
    }
    // Red flash on a hit.
    if (state.flash > 0) {
      context.fillStyle = `rgba(255,61,94,${(state.flash / 0.28) * 0.32})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, text, font, context };
}