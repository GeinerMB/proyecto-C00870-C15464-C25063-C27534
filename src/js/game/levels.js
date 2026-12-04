export const DEFAULT_LEVEL_ID = 1;

export const combatRules = {
  playerShotInterval: 0.2,
  enemyBulletDamage: 0.5,
  hitProtectionSeconds: 0.75,
  hitEffectSeconds: 0.4,
  maxEnemyBullets: 120,
  bossChargeSeconds: 6,
  bossRecoverySeconds: 0.8,
  bossPatternVolleys: 2,
};

const combatByLevel = {
  1: {
    enemyFireInterval: 3,
    bulletSpeed: 180,
    volleyCount: 5,
    volleyInterval: 1,
    volleySpread: 1.25,
    bossPatterns: ["fan", "split-fan"],
    shieldHp: 18,
    hullHp: 18,
    interruptDamage: 6,
    planetDamage: 25,
  },
  2: {
    enemyFireInterval: 2.4,
    bulletSpeed: 200,
    volleyCount: 7,
    volleyInterval: 0.85,
    volleySpread: 1.55,
    bossPatterns: ["fan", "split-fan", "sweep"],
    shieldHp: 26,
    hullHp: 24,
    interruptDamage: 8,
    planetDamage: 40,
  },
  3: {
    enemyFireInterval: 1.8,
    bulletSpeed: 220,
    volleyCount: 9,
    volleyInterval: 0.7,
    volleySpread: 1.85,
    bossPatterns: ["fan", "split-fan", "sweep", "ring"],
    shieldHp: 34,
    hullHp: 30,
    interruptDamage: 10,
    planetDamage: 100,
  },
};

export function getCombatConfig(levelId = DEFAULT_LEVEL_ID) {
  return combatByLevel[levelId] ?? combatByLevel[DEFAULT_LEVEL_ID];
}

export const levels = {
  1: {
    id: 1,
    name: "Órbita Terrestre",
    difficulty: "Fácil",
    planetType: "earth",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 85, interval: 8.2, maxEnemies: 3 },
      { type: "scout", x: 1280, y: 125, interval: 6.5, maxEnemies: 3 },
      { type: "fighter", x: 1280, y: 235, interval: 8.8, maxEnemies: 3 },
      { type: "fighter", x: 1280, y: 345, interval: 7, maxEnemies: 3 },
      { type: "bomber", x: 1280, y: 455, interval: 7.6, maxEnemies: 2 },
      { type: "bomber", x: 1280, y: 560, interval: 8.5, maxEnemies: 2 },
      { type: "bomber", x: 1280, y: 595, interval: 9, maxEnemies: 2 },
      { type: "scout", x: 1280, y: 285, interval: 5.2, maxEnemies: 2 },
      { type: "fighter", x: 1280, y: 520, interval: 6.4, maxEnemies: 2 },
      { type: "bomber", x: 1280, y: 410, interval: 5.8, maxEnemies: 2 },
    ],
  },
  2: {
    id: 2,
    name: "Frontera Marciana",
    difficulty: "Normal",
    planetType: "mars",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 85, interval: 6.7, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 100, interval: 7.4, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 190, interval: 8.1, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 280, interval: 7.2, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 370, interval: 8.4, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 460, interval: 7.8, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 550, interval: 6.9, maxEnemies: 6 },
      { type: "scout", x: 1280, y: 595, interval: 7.6, maxEnemies: 6 },
      { type: "fighter", x: 1280, y: 220, interval: 5.3, maxEnemies: 6 },
      { type: "bomber", x: 1280, y: 360, interval: 6.7, maxEnemies: 5 },
      { type: "fighter", x: 1280, y: 500, interval: 5.8, maxEnemies: 6 },
    ],
  },
  3: {
    id: 3,
    name: "Sector Glacial",
    difficulty: "Difícil",
    planetType: "ice",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 85, interval: 7.1, maxEnemies: 7 },
      { type: "fighter", x: 1280, y: 90, interval: 7.7, maxEnemies: 10 },
      { type: "bomber", x: 1280, y: 170, interval: 6.8, maxEnemies: 8 },
      { type: "fighter", x: 1280, y: 250, interval: 7.5, maxEnemies: 10 },
      { type: "scout", x: 1280, y: 330, interval: 6.9, maxEnemies: 7 },
      { type: "fighter", x: 1280, y: 410, interval: 7.8, maxEnemies: 10 },
      { type: "bomber", x: 1280, y: 490, interval: 6.6, maxEnemies: 7 },
      { type: "scout", x: 1280, y: 570, interval: 7.4, maxEnemies: 6 },
      { type: "fighter", x: 1280, y: 595, interval: 6.5, maxEnemies: 10 },
      { type: "scout", x: 1280, y: 210, interval: 4.2, maxEnemies: 7 },
      { type: "bomber", x: 1280, y: 355, interval: 4.8, maxEnemies: 6 },
      { type: "fighter", x: 1280, y: 500, interval: 5.3, maxEnemies: 8 },
    ],
  },
};

/** Devuelve la configuración de un nivel o el nivel inicial si no existe. */
export function getLevelConfig(levelId) {
  return Object.hasOwn(levels, levelId) ? levels[levelId] : levels[DEFAULT_LEVEL_ID];
}

/** Indica si existe un nivel posterior al indicado. */
export function hasNextLevel(levelId) {
  return Object.hasOwn(levels, levelId + 1);
}

/** Devuelve la cantidad total de niveles configurados. */
export function getTotalLevels() {
  return Object.keys(levels).length;
}
