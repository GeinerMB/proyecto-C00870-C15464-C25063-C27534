import { ENEMY_SPRITE_SCALE, enemyTypes, shieldTypes, getEnemyBeamBounds } from "../entities/enemies.js";
import { isGuardianActive } from "./abilitySystem.js";
import { getPlanetLayout, getPlayerLayout, tableroLogico } from "../shipGeometry.js";
import { combatRules } from "../levels.js";

function damageEnemy(enemy, amount) {
  const shield = enemy.shield;

  if (shield?.phase === "pending") return;

  if (shield?.phase === "active") {
    shield.hp = Math.max(0, shield.hp - amount);

    if (shield.hp === 0) {
      shield.phase = "broken";
    }

    return;
  }

  enemy.hp = Math.max(0, enemy.hp - amount);
  if (enemy.isBoss && enemy.attackPhase === "charging") enemy.chargeDamage += amount;
}

function enemyBulletTouchesShip(bullet, ship, board) {
  const layout = getPlayerLayout(board, ship);
  if (!layout) return false;
  const center = [layout.centerX / layout.scaleX, layout.centerY / layout.scaleY];
  const half = [layout.height / layout.scaleX / 2 + bullet.radius, layout.width / layout.scaleY / 2 + bullet.radius];
  const start = [bullet.previousX ?? bullet.x, bullet.previousY ?? bullet.y];
  const end = [bullet.x, bullet.y];
  let near = 0;
  let far = 1;
  // Swept collision prevents fast bullets skipping a moving ship between ticks.
  for (let axis = 0; axis < 2; axis++) {
    const delta = end[axis] - start[axis];
    const min = center[axis] - half[axis];
    const max = center[axis] + half[axis];
    if (Math.abs(delta) < 1e-8) {
      if (start[axis] < min || start[axis] > max) return false;
    } else {
      const a = (min - start[axis]) / delta;
      const b = (max - start[axis]) / delta;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return false;
    }
  }
  return true;
}

export function resolveEnemyBulletHits(players, bullets, events, board = tableroLogico) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    for (const ship of players.values()) {
      if (ship.hp <= 0 || !enemyBulletTouchesShip(bullets[i], ship, board)) continue;
      const bullet = bullets[i];
      bullets.splice(i, 1);
      if (!isGuardianActive(ship) && !(ship.hitCooldown > 0)) {
        ship.hp = Math.max(0, ship.hp - bullet.damage);
        ship.hitCooldown = combatRules.hitProtectionSeconds;
        ship.hitFxRemaining = combatRules.hitEffectSeconds;
        events?.onPlayerHit?.(ship);
      }
      break;
    }
  }
}

export function resolveBeamHits(players, enemies, touchesPlayer) {
  for (const enemy of enemies) {
    const nextHit = enemy.nextBeamHit;
    if (!nextHit) continue;

    const beam = getEnemyBeamBounds(enemy);
    if (!beam || beam.width <= 0) {
      nextHit.clear();
      continue;
    }

    const { damage, hitInterval } = enemyTypes[enemy.type].beam;

    for (const ship of players.values()) {
      if (ship.hp <= 0 || isGuardianActive(ship) || !touchesPlayer(ship, beam)) {
        nextHit.delete(ship.id);
        continue;
      }

      const due = nextHit.get(ship.id) ?? enemy.beamTime;
      if (enemy.beamTime < due) continue;

      const hits = 1 + Math.floor((enemy.beamTime - due) / hitInterval);
      ship.hp = Math.max(0, ship.hp - hits * damage);
      nextHit.set(ship.id, due + hits * hitInterval);
    }
  }
}

export function bulletHitsEnemy(bullet, enemy) {
  const config = enemyTypes[enemy.type];
  if (config.hitHeight === undefined) return false;

  const scale = enemy.spriteScale ?? ENEMY_SPRITE_SCALE;
  const shield = enemy.shield?.phase === "active" ? shieldTypes[enemy.shield.type] : null;
  const halfWidth = (shield?.frameWidth ?? config.widthOnBoard) * scale / 2;
  const halfHeight = (shield?.frameHeight ?? config.hitHeight) * scale / 2;

  // En el fotograma de 32 px, la bala girada ocupa 9 px a la izquierda,
  // 8 a la derecha y 5 a cada lado de su eje horizontal.
  const pixelScale = bullet.size / 32;
  return bullet.x + 8 * pixelScale > enemy.x - halfWidth
    && bullet.x - 9 * pixelScale < enemy.x + halfWidth
    && bullet.y + 5 * pixelScale > enemy.y - halfHeight
    && bullet.y - 5 * pixelScale < enemy.y + halfHeight;
}

export function beamHitsPlayer(ship, beam) {
  const layout = getPlayerLayout(tableroLogico, ship);
  return layout.centerX - layout.height / 2 < beam.x + beam.width
    && layout.centerX + layout.height / 2 > beam.x
    && layout.centerY - layout.width / 2 < beam.y + beam.height
    && layout.centerY + layout.width / 2 > beam.y;
}

export function entityHitsEnemy(entity, enemy) {
  if (entity.kind === "bullet") return bulletHitsEnemy(entity, enemy);
  const config = enemyTypes[enemy.type];
  if (config.hitHeight === undefined) return false;
  const scale = enemy.spriteScale ?? ENEMY_SPRITE_SCALE;
  const halfWidth = config.widthOnBoard * scale / 2;
  const halfHeight = config.hitHeight * scale / 2;

  if (entity.kind === "planet") {
    if (entity.hp <= 0) return false;
    const planet = getPlanetLayout(tableroLogico);
    const radius = planet.width / 2;
    const centerX = planet.x + radius;
    const centerY = planet.y + radius;
    const closestX = Math.max(enemy.x - halfWidth, Math.min(centerX, enemy.x + halfWidth));
    const closestY = Math.max(enemy.y - halfHeight, Math.min(centerY, enemy.y + halfHeight));
    return Math.hypot(closestX - centerX, closestY - centerY) < radius;
  }

  const ship = getPlayerLayout(tableroLogico, entity);
  return ship.centerX + ship.height / 2 > enemy.x - halfWidth
    && ship.centerX - ship.height / 2 < enemy.x + halfWidth
    && ship.centerY + ship.width / 2 > enemy.y - halfHeight
    && ship.centerY - ship.width / 2 < enemy.y + halfHeight;
}

export function resolveProjectileHits(enemies, bullets, hitsEnemy, getPlayer, onEnemyDestroyed) {
  let scoreChanged = false;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    const index = enemies.findIndex(enemy => hitsEnemy(bullet, enemy));
    if (index < 0) continue;

    bullets.splice(i, 1);
    const enemy = enemies[index];
    damageEnemy(enemy, bullet.damage);
    if (enemy.hp > 0) continue;

    enemies.splice(index, 1);
    onEnemyDestroyed?.(enemy);
    const player = getPlayer(bullet.ownerId);
    if (player) {
      player.score += enemy.points;
      scoreChanged = true;
    }
  }
  return scoreChanged;
}

export function resolveHits(players, enemies, bullets, hitsEnemy, contacts, planet, events) {
  function destroyEnemy(index) {
    const [enemy] = enemies.splice(index, 1);
    events?.onEnemyDestroyed(enemy);
  }

  // Resolver los disparos primero. Una baja ya no puede embestir en este paso.
  resolveProjectileHits(enemies, bullets, hitsEnemy, id => players.get(id),
    enemy => events?.onEnemyDestroyed(enemy));

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    if (!hitsEnemy(planet, enemy)) continue;

    planet.hp = Math.max(0, planet.hp - enemy.planetDamage);
    destroyEnemy(i);
  }

  for (const ship of players.values()) {
    if (ship.hp === 0) continue;

    const guardianActive = isGuardianActive(ship);
    const previous = contacts.get(ship.id);
    const current = new Set();

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!hitsEnemy(ship, enemy)) continue;

      const newContact = !previous?.has(enemy);
      if (newContact) events?.onPlayerHit(ship);

      // La embestida protegida elimina cualquier nave normal al tocarla.
      if (guardianActive && !enemy.isBoss) {
        destroyEnemy(i);
        continue;
      }

      // Un contacto sostenido con el jefe cuenta como una sola embestida.
      if (newContact) {
        ship.hp = Math.max(0, ship.hp - 1);

        if (!guardianActive) {
          damageEnemy(enemy, 1);
        }
      }

      if (enemy.hp === 0) {
        destroyEnemy(i);
      } else {
        current.add(enemy);
      }

      if (ship.hp === 0) break;
    }

    contacts.set(ship.id, current);
  }
}
