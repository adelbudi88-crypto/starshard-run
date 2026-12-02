// The threats: mines, drones, comets and elites. One fixed pool, allocated
// once at boot; nothing here allocates while the game runs. A mine drifts
// slowly and is deadly to touch; a drone hunts the player; a comet crosses
// fast in a straight line; an elite is a big, slow, tough drone. No drawing.
import { DANGER_RADIUS, ENEMY, FIELD, POOL } from './config.js';

export const KIND_MINE = 0;
export const KIND_DRONE = 1;
export const KIND_COMET = 2;
export const KIND_ELITE = 3;

export function createEnemies(random) {
  const list = [];
  for (let i = 0; i < POOL.enemies; i += 1) {
    list.push({ active: false, kind: KIND_MINE, x: 0, y: 0, vx: 0, vy: 0, radius: 0, hp: 0, maxHp: 0, spin: 0, angle: 0, t: 0 });
  }

  function free() {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function edgeSpawn(radius) {
    // Enter from a random edge, just outside the field.
    const side = Math.floor(random() * 4);
    if (side === 0) return { x: random() * FIELD.width, y: -radius - 4 };
    if (side === 1) return { x: random() * FIELD.width, y: FIELD.height + radius + 4 };
    if (side === 2) return { x: -radius - 4, y: random() * FIELD.height };
    return { x: FIELD.width + radius + 4, y: random() * FIELD.height };
  }

  function spawnMine(wave, px, py) {
    const e = free();
    if (e === null) return;
    // Half the mines enter from an edge, half appear inside the field, well
    // clear of the player: mines are the terrain of this game, not a border.
    let at = null;
    if (px !== undefined && random() < 0.5) {
      for (let tries = 0; tries < 8; tries += 1) {
        const x = 70 + random() * (FIELD.width - 140);
        const y = 90 + random() * (FIELD.height - 140);
        const dx = x - px;
        const dy = y - py;
        if (dx * dx + dy * dy >= 240 * 240) {
          at = { x, y };
          break;
        }
      }
    }
    if (at === null) at = edgeSpawn(ENEMY.mine.radius);
    e.active = true;
    e.kind = KIND_MINE;
    e.x = at.x;
    e.y = at.y;
    const speed = ENEMY.mine.driftMin + random() * (ENEMY.mine.driftMax - ENEMY.mine.driftMin);
    const a = random() * Math.PI * 2;
    e.vx = Math.cos(a) * speed;
    e.vy = Math.sin(a) * speed;
    e.radius = ENEMY.mine.radius;
    e.hp = ENEMY.mine.hp;
    e.maxHp = ENEMY.mine.hp;
    e.spin = (random() - 0.5) * 1.6;
    e.angle = random() * Math.PI * 2;
    e.t = 0;
    void wave;
  }

  function spawnDrone(wave) {
    const e = free();
    if (e === null) return;
    const at = edgeSpawn(ENEMY.drone.radius);
    e.active = true;
    e.kind = KIND_DRONE;
    e.x = at.x;
    e.y = at.y;
    e.vx = 0;
    e.vy = 0;
    e.radius = ENEMY.drone.radius;
    e.hp = ENEMY.drone.hp;
    e.maxHp = ENEMY.drone.hp;
    e.spin = 0;
    e.angle = 0;
    e.t = 0;
    void wave;
  }

  function spawnComet(wave) {
    const e = free();
    if (e === null) return;
    // Cross the field on a straight line: pick a start edge and a far target.
    const at = edgeSpawn(ENEMY.comet.radius);
    const tx = random() * FIELD.width;
    const ty = random() * FIELD.height;
    const dx = tx - at.x;
    const dy = ty - at.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = ENEMY.comet.speedMin + random() * (ENEMY.comet.speedMax - ENEMY.comet.speedMin);
    e.active = true;
    e.kind = KIND_COMET;
    e.x = at.x;
    e.y = at.y;
    e.vx = (dx / len) * speed;
    e.vy = (dy / len) * speed;
    e.radius = ENEMY.comet.radius;
    e.hp = ENEMY.comet.hp;
    e.maxHp = ENEMY.comet.hp;
    e.spin = 0;
    e.angle = Math.atan2(dy, dx);
    e.t = 0;
    void wave;
  }

  function spawnElite(wave) {
    const e = free();
    if (e === null) return;
    const at = edgeSpawn(ENEMY.elite.radius);
    e.active = true;
    e.kind = KIND_ELITE;
    e.x = at.x;
    e.y = at.y;
    e.vx = 0;
    e.vy = 0;
    e.radius = ENEMY.elite.radius;
    e.hp = ENEMY.elite.hp;
    e.maxHp = ENEMY.elite.hp;
    e.spin = 0;
    e.angle = 0;
    e.t = 0;
    void wave;
  }

  /** True when any live mine sits within the danger ring of point (x, y). */
  function nearMine(x, y) {
    for (let i = 0; i < list.length; i += 1) {
      const e = list[i];
      if (!e.active || e.kind !== KIND_MINE) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy < DANGER_RADIUS * DANGER_RADIUS) return true;
    }
    return false;
  }

  function count() {
    let n = 0;
    for (let i = 0; i < list.length; i += 1) if (list[i].active) n += 1;
    return n;
  }

  function reset() {
    for (let i = 0; i < list.length; i += 1) list[i].active = false;
  }

  return { list, spawnMine, spawnDrone, spawnComet, spawnElite, nearMine, count, reset };
}
