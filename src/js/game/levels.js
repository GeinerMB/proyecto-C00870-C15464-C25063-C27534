export const DEFAULT_LEVEL_ID = 1;

export const levels = {
  1: {
    id: 1,
    name: "Órbita Terrestre",
    difficulty: "Fácil",
    planetType: "earth",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 70, interval: 3.5, maxEnemies: 5 },
      { type: "fighter", x: 1280, y: 250, interval: 3.5, maxEnemies: 5 },
      { type: "bomber", x: 1280, y: 626, interval: 3.5, maxEnemies: 5 },
    ],
  },
  2: {
    id: 2,
    name: "Frontera Marciana",
    difficulty: "Normal",
    planetType: "mars",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 120, interval: 5, maxEnemies: 30 },
      { type: "scout", x: 1280, y: 220, interval: 4, maxEnemies: 30 },
      { type: "scout", x: 1280, y: 480, interval: 4, maxEnemies: 30 },
      { type: "scout", x: 1280, y: 580, interval: 5, maxEnemies: 30 },
    ],
  },
  3: {
    id: 3,
    name: "Sector Glacial",
    difficulty: "Difícil",
    planetType: "ice",
    bossType: "dreadnought",
    spawners: [
      { type: "scout", x: 1280, y: 80, interval: 3, maxEnemies: 20 },
      { type: "fighter", x: 1280, y: 230, interval: 3.5, maxEnemies: 20 },
      { type: "bomber", x: 1280, y: 490, interval: 4, maxEnemies: 15 },
      { type: "fighter", x: 1280, y: 620, interval: 3.5, maxEnemies: 20 },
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
