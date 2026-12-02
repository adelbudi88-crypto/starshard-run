// Starshard Run — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 430,
  friction: 5.2,
  fireInterval: 0.12,
  bulletSpeed: 720,
  invulnerable: 1.5,
};

export const BULLET = { radius: 4, life: 0.9 };

export const LIVES = 3;
export const SHIELD_EVERY = 500;

/** Seconds of play per wave; the wave number never stops growing. */
export const WAVE = { seconds: 20, banner: 2.2 };

export const ENEMY = {
  /** A soft cap on live enemies: the field stays busy, never flooded. */
  spawnCap: (wave) => 12 + 3 * wave,
  mine: { radius: 16, hp: 3, driftMin: 18, driftMax: 42, score: 25 },
  drone: { radius: 14, hp: 2, speed: 118, speedPerWave: 9, score: 40 },
  comet: { radius: 12, hp: 1, speedMin: 360, speedMax: 460, score: 30 },
  elite: { radius: 22, hp: 6, speed: 92, score: 120 },
};

export const SHARD = {
  radius: 9,
  base: 10,
  dangerMult: 3,
  life: 12,
  spawnInterval: 1.1,
  dropChance: 0.55,
};

export const COMBO = { max: 5, window: 4 };

export const POOL = { enemies: 40, shards: 18, bullets: 40, particles: 140, floaters: 24 };

/** Danger ring: a shard inside this distance of a mine pays triple. */
export const DANGER_RADIUS = 78;

/** How long the world freezes on a hit, and how long the red flash lasts. */
export const HIT_FREEZE = 0.12;
export const HIT_FLASH = 0.28;

export const PALETTE = {
  backdrop: '#070b16',
  sky: '#0a1020',
  panel: '#0e1626',
  panelLine: '#22345c',
  grid: 'rgba(64,100,170,0.62)',
  star: '#cfe4ff',
  player: '#35e0ff',
  playerDark: '#0e7ea8',
  mine: '#ff3d81',
  mineDark: '#8f1746',
  drone: '#b46bff',
  droneDark: '#5d2a99',
  comet: '#ff9a3d',
  cometDark: '#a34d12',
  elite: '#ff5d5d',
  shard: '#ffd94a',
  shardDanger: '#ff5d3d',
  bullet: '#aef6ff',
  text: '#eef4ff',
  muted: '#93a5c8',
  gold: '#ffd94a',
  danger: '#ff3d5e',
  good: '#4dffa6',
};

/** Nebula clouds: fixed positions so every run paints the same sky. */
export const NEBULAE = [
  { x: 210, y: 150, r: 320, c: 'rgba(46,74,160,0.42)' },
  { x: 1060, y: 120, r: 300, c: 'rgba(120,44,140,0.38)' },
  { x: 640, y: 560, r: 360, c: 'rgba(24,96,110,0.40)' },
  { x: 1180, y: 560, r: 250, c: 'rgba(140,70,30,0.34)' },
  { x: 80, y: 620, r: 220, c: 'rgba(60,40,140,0.36)' },
  { x: 640, y: 90, r: 240, c: 'rgba(20,90,80,0.34)' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starshard-run.best';
