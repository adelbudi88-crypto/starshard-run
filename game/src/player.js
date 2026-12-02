// The player's ship: position, velocity, aim and firing. Movement is
// acceleration-based with friction, so the ship answers in the same frame the
// keys move and glides to a stop when they lift. No drawing here.
import { FIELD, PLAYER } from './config.js';

export function createPlayer() {
  const ship = {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    invulnerable: 0,
    fireTimer: 0,
    trail: 0,
  };

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.height / 2 + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.invulnerable = 0;
    ship.fireTimer = 0;
    ship.trail = 0;
  }

  /** Advance one fixed step. `steer` is a normalised vector, `aim` the mouse point in field space. */
  function step(dt, steer, aim) {
    ship.vx += steer.x * PLAYER.accel * dt;
    ship.vy += steer.y * PLAYER.accel * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    const max = PLAYER.maxSpeed;
    if (speed > max) {
      ship.vx = (ship.vx / speed) * max;
      ship.vy = (ship.vy / speed) * max;
    }
    const drag = Math.max(0, 1 - PLAYER.friction * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    ship.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, ship.x + ship.vx * dt));
    ship.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, ship.y + ship.vy * dt));
    if (aim !== null) ship.angle = Math.atan2(aim.y - ship.y, aim.x - ship.x);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (ship.fireTimer > 0) ship.fireTimer -= dt;
    ship.trail += dt;
  }

  /** True when a bullet may leave the nose this step. */
  function canFire() {
    return ship.fireTimer <= 0;
  }

  function fired() {
    ship.fireTimer = PLAYER.fireInterval;
  }

  /** Nose point, where a bullet spawns. */
  function nose() {
    return {
      x: ship.x + Math.cos(ship.angle) * (PLAYER.radius + 6),
      y: ship.y + Math.sin(ship.angle) * (PLAYER.radius + 6),
    };
  }

  return { ship, reset, step, canFire, fired, nose };
}
