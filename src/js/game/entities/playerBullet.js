import { combatRules } from "../levels.js";
import { HUNTER_ABILITY, isHunterActive, isGuardianActive } from "../systems/abilitySystem.js";

const PROJECTILE_SIZE = 32; // Tamaño fijo del bullet
const PROJECTILE_SPEED = 250; // Velocidad del disparo

export function updatePlayerCombat(ship, dt) {
  ship.shotCooldown = Math.max(0, (ship.shotCooldown ?? 0) - dt);
  ship.hitCooldown = Math.max(0, (ship.hitCooldown ?? 0) - dt);
  ship.hitFxRemaining = Math.max(0, (ship.hitFxRemaining ?? 0) - dt);
}

export function tryCreatePlayerBullet(ship, muzzle) {
  if (!muzzle || ship.hp <= 0 || isGuardianActive(ship) || ship.shotCooldown > 1e-8) return null;
  ship.shotCooldown = combatRules.playerShotInterval;
  return createPlayerBullet(muzzle, ship.id, isHunterActive(ship) ? HUNTER_ABILITY.bulletDamage : 1);
}

// Crea el proyectil a partir de la posición de la punta de la nave.
export function createPlayerBullet(muzzle, ownerId, damage = 1) {
  // Calcula la distancia entre el centro del proyectil y su borde trasero.
  // Esta corrección permite que el disparo aparezca correctamente alineado
  // después de aplicar la rotación de la imagen.
  const centerToTail = PROJECTILE_SIZE * (9 / 32);

  return {
    kind: "bullet",
    ownerId,
    damage,
    x: muzzle.x + centerToTail, // Posiciona el centro del proyectil ligeramente después de la nave.
    y: muzzle.y, // Mantiene el proyectil a la misma altura que el centro de la nave
    size: PROJECTILE_SIZE,
    age: 0, // Tiempo transcurrido desde que fue creado.
  };
}

// Actualiza todos los proyectiles y elimina los que salen del tablero.
export function updatePlayerBullets(projectiles, deltaTime, boardWidth) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const projectile = projectiles[i];
    projectile.x += PROJECTILE_SPEED * deltaTime;
    projectile.age += deltaTime;

    // Comprueba si el lado izquierdo del proyectil salió completamente del tablero.
    if (projectile.x - projectile.size / 2 >= boardWidth) {
      projectiles.splice(i, 1);
    }
  }
}
