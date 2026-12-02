// The screenshot scenes behind ?shot=cover|escalation|combo|over. Each one
// plays the real rules forward from a fresh world for a fixed amount of play,
// steered by a simple autopilot (chase the nearest shard, keep clear of
// enemies, shoot the nearest threat), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_CODEX, SCREEN_OVER, SCREEN_PLAY } from './render.js';

const COVER_SECONDS = 45;
const ESCALATION_SECONDS = 110;
const COMBO_LIMIT_SECONDS = 150;
const OVER_LIMIT_SECONDS = 600;

/** Steer toward the nearest shard, pushed away from any close threat. */
function autopilot(world) {
  const p = world.player.ship;
  let shard = null;
  let bestD = Infinity;
  for (let i = 0; i < world.shards.list.length; i += 1) {
    const s = world.shards.list[i];
    if (!s.active) continue;
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      shard = s;
    }
  }
  let tx = shard === null ? FIELD.width / 2 : shard.x;
  let ty = shard === null ? FIELD.height / 2 : shard.y;
  // Repulsion from anything close enough to kill.
  for (let i = 0; i < world.enemies.list.length; i += 1) {
    const e = world.enemies.list[i];
    if (!e.active) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    const near = e.radius + 110;
    if (d < near && d > 0.01) {
      const push = (1 - d / near) * 320;
      tx += (dx / d) * push;
      ty += (dy / d) * push;
    }
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  const steer = len < 4 ? { x: 0, y: 0 } : { x: dx / len, y: dy / len };
  // Aim at the nearest enemy and fire when one is in range.
  let enemy = null;
  let enemyD = Infinity;
  for (let i = 0; i < world.enemies.list.length; i += 1) {
    const e = world.enemies.list[i];
    if (!e.active) continue;
    const ddx = e.x - p.x;
    const ddy = e.y - p.y;
    const d = ddx * ddx + ddy * ddy;
    if (d < enemyD) {
      enemyD = d;
      enemy = e;
    }
  }
  const aim = enemy === null ? { x: p.x + Math.cos(p.angle) * 100, y: p.y + Math.sin(p.angle) * 100 } : { x: enemy.x, y: enemy.y };
  const firing = enemy !== null && enemyD < 620 * 620;
  return { steer, aim, firing };
}

/** Run the world forward for `seconds`, steering with the autopilot. */
function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const pilot = autopilot(world);
    const events = world.step(STEP, pilot.steer, pilot.aim, pilot.firing);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any name other than the four is the cover.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'escalation') {
    playFor(world, ESCALATION_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'combo') {
    // Play until the combo is maxed while a danger-ring shard sits near the
    // ship, in the middle of the frame, with no wave banner up — the
    // risk-reward moment — or the time runs out.
    const limit = Math.floor(COMBO_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      const pilot = autopilot(world);
      const events = world.step(STEP, pilot.steer, pilot.aim, pilot.firing);
      if (events & EVENT_OVER) break;
      const st = world.state;
      if (st.combo < 5 || st.bannerTimer > 0) continue;
      const ship = world.player.ship;
      for (let j = 0; j < world.shards.list.length; j += 1) {
        const s = world.shards.list[j];
        if (!s.active) continue;
        if (s.x < 200 || s.x > 1080 || s.y < 120 || s.y > 600) continue;
        if (!world.enemies.nearMine(s.x, s.y)) continue;
        const dx = s.x - ship.x;
        const dy = s.y - ship.y;
        if (dx * dx + dy * dy < 220 * 220) {
          return { screen: SCREEN_PLAY, best: st.score };
        }
      }
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'codex') {
    // Play into a busy mid-game field, then open the codex panel over it.
    playFor(world, 75);
    return { screen: SCREEN_CODEX, best: world.state.score };
  }
  if (name === 'over') {
    // Play a real game first so the end screen shows real numbers, then
    // stand still and take it: the drones hunt the idle ship down. Then let
    // the hit flash fade and the explosion play out before the frame.
    playFor(world, 60);
    const limit = Math.floor(OVER_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      const events = world.step(STEP, { x: 0, y: 0 }, null, false);
      if (events & EVENT_OVER) break;
    }
    for (let i = 0; i < 30; i += 1) world.step(STEP, { x: 0, y: 0 }, null, false);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  playFor(world, COVER_SECONDS);
  // Fly the ship to the middle of the frame: it chases shards, and a shard
  // near an edge can leave it half off-frame at the capture moment.
  const ship = world.player.ship;
  if (ship.x < 200 || ship.x > FIELD.width - 200 || ship.y < 180 || ship.y > FIELD.height - 180) {
    const steps = Math.floor(4 / STEP);
    for (let i = 0; i < steps; i += 1) {
      const s = world.player.ship;
      const dx = FIELD.width / 2 - s.x;
      const dy = FIELD.height / 2 - s.y;
      const len = Math.hypot(dx, dy) || 1;
      const events = world.step(STEP, { x: dx / len, y: dy / len }, { x: FIELD.width / 2, y: FIELD.height / 2 }, true);
      if (events & EVENT_OVER) break;
      if (s.x > 200 && s.x < FIELD.width - 200 && s.y > 180 && s.y < FIELD.height - 180) break;
    }
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}