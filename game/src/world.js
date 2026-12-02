// The game's rules and state, with no drawing and no browser in it: the ship,
// the enemy pool, bullets, shards, waves, combo, lives and shield. step()
// advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.
import { BULLET, COMBO, DANGER_RADIUS, ENEMY, FIELD, HIT_FLASH, HIT_FREEZE, LIVES, PLAYER, POOL, SHARD, SHIELD_EVERY, STEP, WAVE } from './config.js';
import { createPlayer } from './player.js';
import { KIND_COMET, KIND_DRONE, KIND_ELITE, KIND_MINE, createEnemies } from './enemies.js';
import { createShards } from './shards.js';
import { createParticles } from './particles.js';

export const EVENT_HIT = 1;
export const EVENT_SHARD = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_BOOM = 16;
export const EVENT_SHIELD = 32;

function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy < r * r;
}

export function createWorld(random) {
  const player = createPlayer();
  const enemies = createEnemies(random);
  const shards = createShards(random);
  const particles = createParticles(random);
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) {
    bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }

  const state = {
    score: 0,
    best: 0,
    lives: LIVES,
    shield: false,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    wave: 1,
    waveTimer: 0,
    bannerTimer: WAVE.banner,
    elapsed: 0,
    freeze: 0,
    flash: 0,
    shake: 0,
    kills: 0,
    collected: 0,
    over: false,
    lastHitCause: '',
    nextShieldAt: SHIELD_EVERY,
    spawnTimer: 1.0,
    shardTimer: SHARD.spawnInterval,
    // The subsystems, reachable from one place so the renderer reads one object.
    enemies,
    shards,
    bullets,
    player,
    particles,
  };

  function freeBullet() {
    for (let i = 0; i < bullets.length; i += 1) if (!bullets[i].active) return bullets[i];
    return null;
  }

  function reset() {
    player.reset();
    enemies.reset();
    shards.reset();
    particles.reset();
    for (let i = 0; i < bullets.length; i += 1) bullets[i].active = false;
    state.score = 0;
    state.lives = LIVES;
    state.shield = false;
    state.combo = 1;
    state.comboTimer = 0;
    state.maxCombo = 1;
    state.wave = 1;
    state.waveTimer = 0;
    state.bannerTimer = WAVE.banner;
    state.elapsed = 0;
    state.freeze = 0;
    state.flash = 0;
    state.shake = 0;
    state.kills = 0;
    state.collected = 0;
    state.over = false;
    state.lastHitCause = '';
    state.nextShieldAt = SHIELD_EVERY;
    state.spawnTimer = 1.0;
    state.shardTimer = SHARD.spawnInterval;
  }

  function waveInterval() {
    return Math.max(0.3, 0.95 - 0.08 * state.wave);
  }

  function speedScale() {
    return 1 + 0.07 * (state.wave - 1);
  }

  function spawnForWave() {
    // Wave 1: mines only. Wave 2 adds drones. Wave 3 adds comets. Wave 4+
    // mixes everything and adds elites.
    const roll = random();
    if (state.wave === 1) {
      enemies.spawnMine(state.wave, player.ship.x, player.ship.y);
      return;
    }
    if (state.wave === 2) {
      if (roll < 0.55) enemies.spawnMine(state.wave, player.ship.x, player.ship.y);
      else enemies.spawnDrone(state.wave);
      return;
    }
    if (state.wave === 3) {
      if (roll < 0.32) enemies.spawnMine(state.wave, player.ship.x, player.ship.y);
      else if (roll < 0.67) enemies.spawnDrone(state.wave);
      else enemies.spawnComet(state.wave);
      return;
    }
    if (roll < 0.25) enemies.spawnMine(state.wave, player.ship.x, player.ship.y);
    else if (roll < 0.53) enemies.spawnDrone(state.wave);
    else if (roll < 0.8) enemies.spawnComet(state.wave);
    else enemies.spawnElite(state.wave);
  }

  function fireBullet() {
    const b = freeBullet();
    if (b === null) return;
    const nose = player.nose();
    b.active = true;
    b.x = nose.x;
    b.y = nose.y;
    b.vx = Math.cos(player.ship.angle) * PLAYER.bulletSpeed;
    b.vy = Math.sin(player.ship.angle) * PLAYER.bulletSpeed;
    b.life = BULLET.life;
  }

  function killEnemy(e, events) {
    e.active = false;
    state.kills += 1;
    const value = e.kind === KIND_MINE ? ENEMY.mine.score
      : e.kind === KIND_DRONE ? ENEMY.drone.score
      : e.kind === KIND_COMET ? ENEMY.comet.score : ENEMY.elite.score;
    state.score += value;
    const color = e.kind === KIND_MINE ? '#ff3d81' : e.kind === KIND_DRONE ? '#b46bff' : e.kind === KIND_COMET ? '#ff9a3d' : '#ff5d5d';
    particles.burst(e.x, e.y, color, 16, 260, 4, 0.55);
    particles.say(e.x, e.y - 10, `+${value}`, '#eef4ff', 20);
    if (random() < SHARD.dropChance) shards.spawn(e.x, e.y);
    return events | EVENT_BOOM;
  }

  function hurtPlayer(cause, events) {
    if (player.ship.invulnerable > 0 || state.over) return events;
    if (state.shield) {
      state.shield = false;
      player.ship.invulnerable = PLAYER.invulnerable;
      state.combo = 1;
      state.comboTimer = 0;
      state.freeze = HIT_FREEZE;
      state.flash = HIT_FLASH;
      state.shake = 0.5;
      particles.say(player.ship.x, player.ship.y - 30, 'SHIELD DOWN', '#4dffa6', 22);
      return events | EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.lastHitCause = cause;
    state.freeze = HIT_FREEZE;
    state.flash = HIT_FLASH;
    state.shake = 1;
    player.ship.invulnerable = PLAYER.invulnerable;
    particles.burst(player.ship.x, player.ship.y, '#ff3d5e', 26, 320, 5, 0.7);
    particles.say(player.ship.x, player.ship.y - 34, `${cause} — HULL −1`, '#ff3d5e', 24);
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function collectShard(s, events) {
    s.active = false;
    state.collected += 1;
    const danger = enemies.nearMine(s.x, s.y);
    const value = SHARD.base * state.combo * (danger ? SHARD.dangerMult : 1);
    state.score += value;
    state.comboTimer = COMBO.window;
    if (state.combo < COMBO.max) state.combo += 1;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    particles.burst(s.x, s.y, danger ? '#ff5d3d' : '#ffd94a', 10, 180, 3.5, 0.45);
    particles.say(s.x, s.y - 12, `+${value}${danger ? ' ×3 DANGER' : ''}`, danger ? '#ff5d3d' : '#ffd94a', danger ? 22 : 19);
    if (state.score >= state.nextShieldAt) {
      state.shield = true;
      state.nextShieldAt += SHIELD_EVERY;
      particles.say(player.ship.x, player.ship.y - 56, 'SHIELD UP', '#4dffa6', 22);
      events |= EVENT_SHIELD;
    }
    return events | EVENT_SHARD;
  }

  /**
   * One fixed step. `steer` is a normalised vector, `aim` the mouse point in
   * field space (or null), `firing` whether the trigger is held. Returns bit
   * flags: EVENT_HIT | EVENT_SHARD | EVENT_OVER | EVENT_WAVE | EVENT_BOOM |
   * EVENT_SHIELD. While frozen (just after a hit) the world holds still.
   */
  function step(dt, steer, aim, firing) {
    let events = 0;
    if (state.over) {
      // The game is over, but the red flash and the explosion still fade:
      // the game-over frame should show the field, not a frozen flash.
      state.flash = Math.max(0, state.flash - dt);
      state.shake = Math.max(0, state.shake - dt * 2.4);
      particles.step(dt);
      return events;
    }
    if (state.freeze > 0) {
      state.freeze -= dt;
      state.flash = Math.max(0, state.flash - dt);
      state.shake = Math.max(0, state.shake - dt * 2.4);
      particles.step(dt);
      return events;
    }
    state.elapsed += dt;
    state.waveTimer += dt;
    if (state.waveTimer >= WAVE.seconds) {
      state.waveTimer -= WAVE.seconds;
      state.wave += 1;
      state.bannerTimer = WAVE.banner;
      events |= EVENT_WAVE;
    }
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    player.step(dt, steer, aim);
    if (firing && player.canFire()) {
      player.fired();
      fireBullet();
    }

    // Bullets fly and hit enemies.
    for (let i = 0; i < bullets.length; i += 1) {
      const b = bullets[i];
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        b.active = false;
        continue;
      }
      for (let j = 0; j < enemies.list.length; j += 1) {
        const e = enemies.list[j];
        if (!e.active) continue;
        if (!circleHit(b.x, b.y, BULLET.radius, e.x, e.y, e.radius)) continue;
        b.active = false;
        e.hp -= 1;
        particles.burst(b.x, b.y, '#aef6ff', 4, 140, 2.5, 0.25);
        particles.say(b.x, b.y - 12, '-1', '#ff9a3d', 18);
        if (e.hp <= 0) events = killEnemy(e, events);
        break;
      }
    }

    // Enemies move and hunt.
    const scale = speedScale();
    for (let i = 0; i < enemies.list.length; i += 1) {
      const e = enemies.list[i];
      if (!e.active) continue;
      e.t += dt;
      if (e.kind === KIND_MINE) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.angle += e.spin * dt;
        if (e.x < e.radius || e.x > FIELD.width - e.radius) e.vx = -e.vx;
        if (e.y < e.radius || e.y > FIELD.height - e.radius) e.vy = -e.vy;
      } else if (e.kind === KIND_DRONE || e.kind === KIND_ELITE) {
        const dx = player.ship.x - e.x;
        const dy = player.ship.y - e.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = (e.kind === KIND_ELITE ? ENEMY.elite.speed : ENEMY.drone.speed + ENEMY.drone.speedPerWave * (state.wave - 1)) * scale;
        e.vx = (dx / len) * speed;
        e.vy = (dy / len) * speed;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.angle = Math.atan2(dy, dx);
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < -60 || e.x > FIELD.width + 60 || e.y < -60 || e.y > FIELD.height + 60) e.active = false;
      }
    }

    // Touching an enemy hurts.
    for (let i = 0; i < enemies.list.length; i += 1) {
      const e = enemies.list[i];
      if (!e.active) continue;
      if (!circleHit(player.ship.x, player.ship.y, PLAYER.radius, e.x, e.y, e.radius)) continue;
      const cause = e.kind === KIND_MINE ? 'MINE HIT' : e.kind === KIND_DRONE ? 'DRONE HIT' : e.kind === KIND_COMET ? 'COMET HIT' : 'ELITE HIT';
      if (e.kind !== KIND_MINE) e.active = false;
      events = hurtPlayer(cause, events);
      if (state.over) break;
    }

    // Shards drift and get collected.
    shards.step(dt);
    for (let i = 0; i < shards.list.length; i += 1) {
      const s = shards.list[i];
      if (!s.active) continue;
      if (circleHit(player.ship.x, player.ship.y, PLAYER.radius + 4, s.x, s.y, SHARD.radius)) {
        events = collectShard(s, events);
      }
    }

    // Spawning keeps the field busy: two at a time from wave 2, up to the
    // wave's soft cap, so a good pilot still has something to shoot at.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const cap = ENEMY.spawnCap(state.wave);
      const batch = state.wave >= 2 ? 2 : 1;
      for (let i = 0; i < batch && enemies.count() < cap; i += 1) spawnForWave();
      state.spawnTimer += waveInterval();
    }
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      shards.spawn();
      state.shardTimer += SHARD.spawnInterval;
    }

    // Engine trail while moving fast.
    const speed = Math.hypot(player.ship.vx, player.ship.vy);
    if (speed > 200 && player.ship.trail > 0.05) {
      player.ship.trail = 0;
      const back = player.ship.angle + Math.PI;
      particles.trail(
        player.ship.x + Math.cos(back) * PLAYER.radius,
        player.ship.y + Math.sin(back) * PLAYER.radius,
        '#35e0ff',
      );
    }

    particles.step(dt);
    return events;
  }

  reset();
  return { state, bullets, player, enemies, shards, particles, reset, step };
}