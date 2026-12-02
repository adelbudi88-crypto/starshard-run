// The shards: the score. A shard drifts down slowly and is worth its base
// times the combo; one inside a mine's danger ring pays triple. Shards are the
// risk-reward: the richest ones sit where a mine can kill you. No drawing.
import { FIELD, POOL, SHARD } from './config.js';

export function createShards(random) {
  const list = [];
  for (let i = 0; i < POOL.shards; i += 1) {
    list.push({ active: false, x: 0, y: 0, vy: 0, life: 0, pulse: 0 });
  }

  function free() {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function spawn(x, y) {
    const s = free();
    if (s === null) return;
    s.active = true;
    s.x = x === undefined ? 40 + random() * (FIELD.width - 80) : x;
    s.y = y === undefined ? -SHARD.radius : y;
    s.vy = 26 + random() * 22;
    s.life = SHARD.life;
    s.pulse = random() * Math.PI * 2;
  }

  function step(dt) {
    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      if (!s.active) continue;
      s.y += s.vy * dt;
      s.life -= dt;
      s.pulse += dt * 5;
      if (s.life <= 0 || s.y > FIELD.height + SHARD.radius) s.active = false;
    }
  }

  function count() {
    let n = 0;
    for (let i = 0; i < list.length; i += 1) if (list[i].active) n += 1;
    return n;
  }

  function reset() {
    for (let i = 0; i < list.length; i += 1) list[i].active = false;
  }

  return { list, spawn, step, count, reset };
}
