import { combatRules, getCombatConfig } from "../levels.js";

export const ENEMY_SPRITE_SCALE = 1.25;

export const shieldTypes = {
  round: {
    // spriteUrl: roundShieldImg,
    maxHp: 6,
    frameWidth: 128,
    frameHeight: 128,
    frameCount: 20,
    framesPerSecond: 10,
    rotation: 0,
  },
};

// Tipos de enemigos que se pueden generar
export const enemyTypes = {
  scout: {
    hitHeight: 32,
    frameWidth: 64,
    frameHeight: 37,
    frameCount: 6, // Cantidad de fotogramas de la animación.
    framesPerSecond: 10, // Velocidad de reproducción
    velocityX: -80, // Velocidad horizontal hacia la izquierda
    rotation: -Math.PI / 2,
    widthOnBoard: 37, // Ancho horizontal después del giro.
    maxHp: 1, // Cantidad de impactos que resiste este enemigo
    points: 1, // Cantidad de puntos que otorga el enemigo al ser destruido
    planetDamage: 1, // Cantidad de daño que hace al planeta
  },
  bomber: {
    hitHeight: 30,
    frameWidth: 64,
    frameHeight: 37,
    frameCount: 6, // Cantidad de fotogramas de la animación.
    framesPerSecond: 10, // Velocidad de reproducción
    velocityX: -35, // Velocidad horizontal hacia la izquierda
    rotation: -Math.PI / 2,
    widthOnBoard: 37, // Ancho horizontal después del giro.
    maxHp: 2, // Cantidad de impactos que resiste este enemigo
    points: 1, // Cantidad de puntos que otorga el enemigo al ser destruido
    planetDamage: 6, // Cantidad de daño que hace al planeta
  },
  fighter: {
    hitHeight: 32,
    frameWidth: 64,
    frameHeight: 37,
    frameCount: 6, // Cantidad de fotogramas de la animación.
    framesPerSecond: 10, // Velocidad de reproducción
    velocityX: -30, // Velocidad horizontal hacia la izquierda
    rotation: -Math.PI / 2,
    widthOnBoard: 37, // Ancho horizontal después del giro.
    maxHp: 3, // Cantidad de impactos que resiste este enemigo
    points: 1, // Cantidad de puntos que otorga el enemigo al ser destruido
    planetDamage: 1, // Cantidad de daño que hace al planeta
  },
  dreadnought: {
    hitHeight: 80,
    frameWidth: 128,
    frameHeight: 97,
    frameCount: 8, // Cantidad de fotogramas de la animación.
    framesPerSecond: 6, // Velocidad de reproducción
    velocityX: -90, // Velocidad horizontal hacia la izquierda
    rotation: -Math.PI / 2,
    widthOnBoard: 97, // Ancho horizontal después del giro.
    maxHp: 12, // Cantidad de impactos que resiste este enemigo
    points: 20, // Cantidad de puntos que otorga el enemigo al ser destruido
    planetDamage: 0,
    shieldType: "round",
    beam: {
      rechargeSeconds: 3, // espera entre disparo y disparo
      extendSeconds: 0.5,
      activeSeconds: 2,
      retractSeconds: 0.5,
      height: 18, // ancho del laser
      damage: 1, // daño al impactar con el laser
      hitInterval: 0.5, // daño al estar en contacto continuo.
    },
  },
};

// Obtener el tiempo de duración de la recarga del boss
function getBeamCycleDuration(beam) {
  return beam.rechargeSeconds + beam.extendSeconds
    + beam.activeSeconds + beam.retractSeconds;
}

// Genera un movimiento de patrullaje vertical para los boss
function updateBossPatrol(enemy, beam) {
  const patrol = enemy.patrol;
  const duration = getBeamCycleDuration(beam);
  const cycle = Math.floor(enemy.patrolTime / duration);

  // El primer disparo se hace desde el centro, donde entró el jefe.
  if (cycle === 0) return;

  if (cycle !== patrol.cycle) {
    patrol.cycle = cycle;
    patrol.from = patrol.to;

    if (patrol.from === 1) {
      patrol.to = Math.random() < 0.5 ? 0 : 2;
    } else {
      patrol.to = 1;
    }
  }

  const timeInCycle = enemy.patrolTime % duration;
  const moveSeconds = beam.rechargeSeconds * 0.75;
  const progress = Math.min(timeInCycle / moveSeconds, 1);

  const startY = patrol.positions[patrol.from];
  const endY = patrol.positions[patrol.to];
  enemy.y = startY + (endY - startY) * progress;
}

export function getBossBeamAudioTime(boss) {
  if (boss?.attackPhase === "charging" && boss.phaseTime >= combatRules.bossChargeSeconds - 1) {
    return boss.phaseTime - (combatRules.bossChargeSeconds - 1);
  }
  return boss?.attackPhase === "firing" ? 1 + boss.phaseTime : null;
}

// Crea un enemigo del tipo indicado en la posición de aparición.
export function createEnemy(type, spawnX, spawnY) {
  const config = enemyTypes[type];

  return {
    type, // Tipo de enemigo creado.
    x: spawnX + config.frameWidth / 2, // Centra la posición horizontal usando el ancho del fotograma.
    y: spawnY + config.frameHeight / 2, // Centra la posición vertical usando el alto del fotograma.
    age: 0, // Tiempo que lleva activo el enemigo desde su creación.
    hp: config.maxHp,
    maxHp: config.maxHp,
    points: config.points,
    planetDamage: config.planetDamage,
  };
}

export function createLevelBoss(type, board, levelId = 1, playerCount = 1) {
  const config = enemyTypes[type];
  const combat = getCombatConfig(levelId);
  const scale = 1 + 0.5 * (Math.max(1, Math.min(4, playerCount)) - 1);
  const boss = createEnemy(type, board.width, (board.height - config.frameHeight) / 2);
  boss.hp = boss.maxHp = Math.ceil(combat.hullHp * scale);
  boss.interruptDamage = Math.ceil(combat.interruptDamage * scale);
  boss.chargeDamage = 0;
  boss.attackPhase = "entering";
  boss.phaseTime = 0;
  boss.patrolTime = 0;
  boss.fireCooldown = 1.2;
  boss.volleyIndex = 0;
  boss.isBoss = true;
  boss.spriteScale = 1.5;
  boss.stopX = board.width * 0.82;
  if (config.beam) {
    boss.nextBeamHit = new Map();
    boss.patrol = { positions: [200, board.height / 2, board.height - 200], from: 1, to: 1, cycle: 0 };
  }
  if (config.shieldType) {
    const maxHp = Math.ceil(combat.shieldHp * scale);
    boss.shield = { type: config.shieldType, hp: maxHp, maxHp, phase: "pending" };
  }
  return boss;
}

// Actualiza la posición y el tiempo de vida de un enemigo.
export function updateEnemy(enemy, deltaTime) {
  const config = enemyTypes[enemy.type];
  enemy.x += config.velocityX * deltaTime;

  // Frena solo a los enemies declarados como boss en la posición de parada
  if (enemy.stopX !== undefined) {
    enemy.x = Math.max(enemy.x, enemy.stopX);

    // Activa el escudo al llegar a su punto de parada
    if (enemy.x === enemy.stopX && enemy.shield?.phase === "pending") {
      enemy.shield.phase = "active";
      enemy.attackPhase = "shielded";
    }
    
    if (enemy.attackPhase === "shielded" && enemy.shield?.phase === "active") {
      enemy.patrolTime += deltaTime;
      if (enemy.patrol) updateBossPatrol(enemy, config.beam);
    }
  }

  enemy.age += deltaTime;
}

// Comprueba si el enemigo todavía se encuentra dentro del espacio visible.
export function isEnemyOnCourse(enemy) {
  const halfWidth = enemyTypes[enemy.type].widthOnBoard / 2;

  // Conserva el enemigo mientras su lado derecho siga dentro del tablero.
  return enemy.x + halfWidth > 0;
}

// Actualiza todos los enemigos y elimina los que ya abandonaron el tablero.
export function updateEnemies(enemies, deltaTime) {
  // Recorre la lista desde el final para eliminar elementos sin alterar los índices.
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];

    // Actualiza la posición y la edad del enemigo.
    updateEnemy(enemy, deltaTime);

    // Si salió completamente del tablero, lo elimina de la colección.
    if (!isEnemyOnCourse(enemy)) {
      enemies.splice(i, 1);
    }
  }
}

// Devuelve rectándulo con cordenas para el rayo, o null si se está recargando
export function getEnemyBeamBounds(enemy) {
  if (enemy.attackPhase !== "firing") return null;

  const beam = enemyTypes[enemy.type].beam;
  const holdEnd = beam.extendSeconds + beam.activeSeconds;
  const time = enemy.beamTime;

  let left = 0;
  let right = enemy.x;

  if (time < beam.extendSeconds) {
    // La punta avanza desde el jefe hasta el borde izquierdo.
    const progress = time / beam.extendSeconds;
    left = enemy.x * (1 - progress);
  } else if (time >= holdEnd) {
    // Se apaga primero el tramo junto al jefe y al final el del borde.
    const progress = (time - holdEnd) / beam.retractSeconds;
    right = enemy.x * (1 - progress);
  }

  return {
    x: left,
    y: enemy.y - beam.height / 2,
    width: right - left,
    height: beam.height,
  };
}
