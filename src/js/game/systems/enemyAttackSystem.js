import { combatRules, getCombatConfig } from "../levels.js";
import { createEnemyBullet } from "../entities/enemyBullet.js";
import { ENEMY_SPRITE_SCALE, enemyTypes } from "../entities/enemies.js";
import { getPlayerLayout, tableroLogico } from "../shipGeometry.js";

function recoverBoss(enemy) {
  enemy.attackPhase = "recovering";
  enemy.phaseTime = 0;
  enemy.beamTime = undefined;
  enemy.shield.phase = "active";
  enemy.shield.hp = enemy.shield.maxHp;
  enemy.nextBeamHit.clear();
}

function spreadAngles(count, center, spread) {
  return Array.from({ length: count }, (_, index) =>
    center + (count > 1 ? index / (count - 1) - 0.5 : 0) * spread);
}

function getBossVolleyAngles(config, volley) {
  const { volleyCount: count, volleySpread: spread, bossPatterns } = config;
  const pattern = bossPatterns[Math.floor(volley / combatRules.bossPatternVolleys) % bossPatterns.length];

  switch (pattern) {
    case "split-fan": {
      const upperCount = Math.floor(count / 2) + (count % 2 && volley % 2 ? 1 : 0);
      // Keep a central corridor and alternate the extra bullet for odd-sized volleys.
      return [
        ...spreadAngles(upperCount, Math.PI - spread * 0.35, spread * 0.3),
        ...spreadAngles(count - upperCount, Math.PI + spread * 0.35, spread * 0.3),
      ];
    }
    case "sweep": {
      const direction = volley % 2 ? 1 : -1;
      return spreadAngles(count, Math.PI + direction * spread * 0.3, spread * 0.45);
    }
    case "ring":
      return Array.from({ length: count }, (_, index) =>
        Math.PI + volley * 0.2 + index * Math.PI * 2 / count);
    default:
      return spreadAngles(count, Math.PI, spread);
  }
}

function updateBoss(enemy, bullets, planet, levelId, dt, origin) {
  const config = getCombatConfig(levelId);
  if (enemy.attackPhase === "entering") return;

  if (enemy.attackPhase === "shielded" && enemy.shield.phase === "broken") {
    enemy.attackPhase = "charging";
    enemy.phaseTime = 0;
    enemy.chargeDamage = 0;
    // Remove the previous pattern so the damage check has an unobstructed window.
    for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].boss) bullets.splice(i, 1);
  }

  enemy.phaseTime += dt;
  if (enemy.attackPhase === "charging") {
    if (enemy.chargeDamage >= enemy.interruptDamage) {
      recoverBoss(enemy);
    } else if (enemy.phaseTime >= combatRules.bossChargeSeconds) {
      enemy.attackPhase = "firing";
      enemy.phaseTime = 0;
      enemy.planetHit = false;
      enemy.beamTime = 0;
    }
    return;
  }

  if (enemy.attackPhase === "firing") {
    const beam = enemyTypes[enemy.type].beam;
    enemy.beamTime = enemy.phaseTime;
    if (!enemy.planetHit && enemy.phaseTime >= beam.extendSeconds) {
      planet.hp = Math.max(0, planet.hp - config.planetDamage);
      enemy.planetHit = true;
    }
    if (enemy.phaseTime >= beam.extendSeconds + beam.activeSeconds + beam.retractSeconds) recoverBoss(enemy);
    return;
  }

  if (enemy.attackPhase === "recovering") {
    if (enemy.phaseTime >= combatRules.bossRecoverySeconds) {
      enemy.attackPhase = "shielded";
      enemy.phaseTime = 0;
      enemy.fireCooldown = config.volleyInterval;
    }
    return;
  }

  enemy.fireCooldown -= dt;
  if (enemy.fireCooldown > 0) return;
  enemy.fireCooldown = config.volleyInterval;
  if (bullets.length + config.volleyCount > combatRules.maxEnemyBullets) return;

  const volley = enemy.volleyIndex++;
  for (const angle of getBossVolleyAngles(config, volley)) {
    bullets.push(createEnemyBullet(origin, angle, config.bulletSpeed, true));
  }
}

export function updateEnemyAttacks(enemies, bullets, players, planet, levelId, dt, board = tableroLogico) {
  const config = getCombatConfig(levelId);
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const origin = {
      x: enemy.x - enemyTypes[enemy.type].widthOnBoard * (enemy.spriteScale ?? ENEMY_SPRITE_SCALE) / 2,
      y: enemy.y,
    };
    if (enemy.isBoss) {
      updateBoss(enemy, bullets, planet, levelId, dt, origin);
      continue;
    }
    if (enemy.x > board.width - 40 || enemy.x < 0) continue;
    enemy.fireCooldown ??= 1.2 + (Math.floor(enemy.y) % 7) * 0.1;
    enemy.fireCooldown -= dt;
    if (enemy.fireCooldown > 0 || bullets.length >= combatRules.maxEnemyBullets) continue;

    let target = null;
    let nearest = Infinity;
    for (const player of players.values()) {
      if (player.hp <= 0) continue;
      const layout = getPlayerLayout(board, player);
      if (!layout) continue;
      const point = { x: layout.centerX / layout.scaleX, y: layout.centerY / layout.scaleY };
      const distance = Math.hypot(point.x - origin.x, point.y - origin.y);
      if (distance < nearest) { nearest = distance; target = point; }
    }
    // Point-blank shots leave no readable reaction window.
    if (!target || nearest < 90) continue;
    enemy.fireCooldown = config.enemyFireInterval;
    bullets.push(createEnemyBullet(origin, Math.atan2(target.y - origin.y, target.x - origin.x), config.bulletSpeed));
  }
}
