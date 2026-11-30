import { enemyTypes, getEnemyBeamBounds } from "../entities/enemies.js";
import { isGuardianActive } from "./abilitySystem.js";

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

export function resolveHits(players, enemies, bullets, hitsEnemy, contacts, planet, events) {
  function destroyEnemy(index) {
    const [enemy] = enemies.splice(index, 1);
    events?.onEnemyDestroyed(enemy);
  }

  // Resolver los disparos primero. Una baja ya no puede embestir en este paso.
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    const index = enemies.findIndex(enemy => hitsEnemy(bullet, enemy));
    if (index < 0) continue;

    bullets.splice(i, 1);
    const enemy = enemies[index];
    damageEnemy(enemy, bullet.damage)

    if (enemy.hp === 0) {
      destroyEnemy(index);
      players.get(bullet.ownerId).score += enemy.points;
    }
  }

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
