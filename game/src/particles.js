// Particles and floating texts: the feedback layer. Explosions, engine
// trails, hit sparks and the cause-of-death line are all particles or
// floaters; none of them touches the rules. Fixed pools, no allocation.
import { FIELD, POOL } from './config.js';

export function createParticles(random) {
  const parts = [];
  for (let i = 0; i < POOL.particles; i += 1) {
    parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#ffffff' });
  }
  const texts = [];
  for (let i = 0; i < POOL.floaters; i += 1) {
    texts.push({ active: false, x: 0, y: 0, life: 0, max: 1, text: '', color: '#ffffff', size: 20 });
  }

  function freePart() {
    for (let i = 0; i < parts.length; i += 1) if (!parts[i].active) return parts[i];
    return parts[0];
  }

  function freeText() {
    for (let i = 0; i < texts.length; i += 1) if (!texts[i].active) return texts[i];
    return texts[0];
  }

  function burst(x, y, color, count, speed, size, life) {
    for (let n = 0; n < count; n += 1) {
      const p = freePart();
      const a = random() * Math.PI * 2;
      const s = speed * (0.3 + random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      p.life = life * (0.6 + random() * 0.4);
      p.max = p.life;
      p.size = size * (0.6 + random() * 0.8);
      p.color = color;
    }
  }

  function trail(x, y, color) {
    const p = freePart();
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = (random() - 0.5) * 24;
    p.vy = (random() - 0.5) * 24;
    p.life = 0.35;
    p.max = 0.35;
    p.size = 2.5;
    p.color = color;
  }

  function say(x, y, text, color, size) {
    const t = freeText();
    t.active = true;
    // Keep the text on the field: a score that starts half off-frame reads as a glitch.
    t.x = Math.max(70, Math.min(FIELD.width - 70, x));
    t.y = Math.max(100, Math.min(FIELD.height - 30, y));
    t.life = 1.4;
    t.max = 1.4;
    t.text = text;
    t.color = color;
    t.size = size || 22;
  }

  function step(dt) {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - 2.4 * dt);
      p.vy *= Math.max(0, 1 - 2.4 * dt);
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (let i = 0; i < texts.length; i += 1) {
      const t = texts[i];
      if (!t.active) continue;
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) t.active = false;
    }
  }

  function count() {
    let n = 0;
    for (let i = 0; i < parts.length; i += 1) if (parts[i].active) n += 1;
    return n;
  }

  function reset() {
    for (let i = 0; i < parts.length; i += 1) parts[i].active = false;
    for (let i = 0; i < texts.length; i += 1) texts[i].active = false;
  }

  return { parts, texts, burst, trail, say, step, count, reset };
}
