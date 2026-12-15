import { createPlayerShip } from "./entities/player.js";
import { createPlanet, planetTypes } from "./entities/planet.js";
import { DEFAULT_LEVEL_ID, getLevelConfig, getTotalLevels } from "./levels.js";
import { DEFAULT_ROLE, roles } from "./roles.js";
import { shieldTypes } from "./entities/enemies.js";
import { createSpawners } from "./systems/spawnersSystem.js";
import { getAbilityPercent } from "./systems/abilitySystem.js";
import { createGameSession } from "./gameSession.js";

function createInputState() {
  return {
    enabled: true,
    pressedKeys: new Set(),
    movement: {
      arriba: false,
      abajo: false,
      izquierda: false,
      derecha: false,
    },
    pendingShots: 0,
    shooting: false,
    abilityRequested: false,
  };
}

function createClockState() {
  return {
    elapsed: 0,
    deltaTime: 0,
    previousTime: null,
  };
}

function buildLevelMetadata(level) {
  return {
    id: level.id,
    name: level.name,
    difficulty: level.difficulty,
    planetType: level.planetType,
    bossType: level.bossType,
  };
}

/** Limpia todas las entradas activas almacenadas en el estado del juego. */
export function clearInputState(state) {
  const { input } = state;
  if (!input) return;

  input.pressedKeys.clear();
  input.movement.arriba = false;
  input.movement.abajo = false;
  input.movement.izquierda = false;
  input.movement.derecha = false;
  input.pendingShots = 0;
  input.shooting = false;
  input.abilityRequested = false;
}

/** Reinicia los contadores de tiempo del bucle en el estado explícito. */
export function resetClockState(state) {
  state.clock.elapsed = 0;
  state.clock.deltaTime = 0;
  state.clock.previousTime = null;
}

/** Registra explícitamente la fase actual, el ganador y el motivo de cierre. */
export function setGameOutcome(state, { phase, winner = null, endReason = null }) {
  state.phase = phase;
  state.winner = winner;
  state.endReason = endReason;
}

// Crea una partida local. Los datos del lobby son opcionales para permitir
// que el usuario entre directamente a la página de juego.
export function createGameState(
  setup = {},
  progress = createGameSession(setup),
  attemptId = crypto.randomUUID(),
) {
  const level = getLevelConfig(progress.levelId);
  const players = new Map(progress.players.map((entry) => {
    const player = createPlayerShip(entry.id);
    player.name = entry.name;
    player.role = Object.hasOwn(roles, entry.role) ? entry.role : DEFAULT_ROLE;
    player.score = Number.isSafeInteger(entry.score) && entry.score >= 0 ? entry.score : 0;
    return [player.id, player];
  }));

  return {
    levelId: level.id,
    level: buildLevelMetadata(level),
    attemptId,
    session: {
      ...progress,
      players: Array.from(players.values(), ({ id, name, role, score }) => ({ id, name, role, score })),
    },
    phase: "playing",
    winner: null,
    endReason: null,
    clock: createClockState(),
    localPlayerId: progress.localPlayerId,
    waveCleared: false,
    bossIncoming: false,
    players,
    planet: createPlanet(level.planetType),
    enemies: [],
    projectiles: [],
    enemyBullets: [],
    medkits: [],
    spawners: createSpawners(level.spawners),
    contacts: new Map(),
    input: createInputState(),
  };
}

/** Reinicia un nivel específico limpiando entidades, proyectiles, reloj y entradas. */
export function resetLevelState(state, targetLevelId = state.levelId) {
  const isSameLevelRetry = targetLevelId === state.levelId;
  const level = getLevelConfig(targetLevelId);

  state.levelId = level.id;
  state.level = buildLevelMetadata(level);
  setGameOutcome(state, { phase: "playing", winner: null, endReason: null });
  state.waveCleared = false;
  state.bossIncoming = false;
  state.planet = createPlanet(level.planetType);
  state.enemies.length = 0;
  state.projectiles.length = 0;
  state.enemyBullets.length = 0;
  state.medkits.length = 0;
  state.contacts.clear();
  state.spawners.splice(0, state.spawners.length, ...createSpawners(level.spawners));

  for (const player of state.players.values()) {
    const baseline = createPlayerShip(player.id, player.maxHp);
    player.hp = baseline.hp;
    player.x = baseline.x;
    player.y = baseline.y;
    player.ability = baseline.ability;
    player.healFxRemaining = 0;
    player.shotCooldown = 0;
    player.hitCooldown = 0;
    player.hitFxRemaining = 0;

    if (isSameLevelRetry && state.session?.players) {
      const checkpoint = state.session.players.find(({ id }) => id === player.id);
      if (checkpoint) player.score = checkpoint.score;
    }
  }

  resetClockState(state);
  clearInputState(state);
  state.input.enabled = true;
}

/** Reinicia toda la partida desde el nivel inicial y con puntajes en cero. */
export function resetGameState(state) {
  state.attemptId = crypto.randomUUID();
  if (state.session) {
    state.session.levelId = DEFAULT_LEVEL_ID;
    state.session.players = state.session.players.map((entry) => ({ ...entry, score: 0 }));
  }

  for (const player of state.players.values()) {
    player.score = 0;
  }

  resetLevelState(state, DEFAULT_LEVEL_ID);
}

// Devuelve una copia de los valores visibles en el panel de la partida.
export function getHudSnapshot(state) {
  const { planet } = state;
  const bossType = state.level?.bossType;
  const boss = state.enemies.find((enemy) => enemy.type === bossType);

  return {
    phase: state.phase,
    winner: state.winner,
    endReason: state.endReason,
    levelId: state.levelId,
    levelName: state.level.name,
    difficulty: state.level.difficulty,
    totalLevels: getTotalLevels(),
    elapsed: state.clock.elapsed,
    bossIncoming: state.bossIncoming,
    planet: {
      type: planet.type,
      name: planetTypes[planet.type].name,
      spriteUrl: planetTypes[planet.type].spriteUrl,
      hp: planet.hp,
      maxHp: planet.maxHp,
    },
    boss: boss ? {
      type: boss.type,
      hp: boss.hp,
      maxHp: boss.maxHp,
      attackPhase: boss.attackPhase,
      phaseTime: boss.phaseTime,
      chargeDamage: boss.chargeDamage,
      interruptDamage: boss.interruptDamage,
      shield: boss.shield ? {
        hp: boss.shield.hp,
        maxHp: boss.shield.maxHp ?? shieldTypes[boss.shield.type].maxHp,
        phase: boss.shield.phase,
      } : null,
    } : null,
    players: Array.from(state.players.values(), (player) => ({
      id: player.id,
      name: player.name,
      role: player.role,
      hp: player.hp,
      maxHp: player.maxHp,
      score: player.score,
      abilityPercent: getAbilityPercent(player),
    })),
  };
}
