import { combatRules, getCombatConfig } from "../levels.js";
import { createEnemyBullet } from "../entities/enemyBullet.js";
import { ENEMY_SPRITE_SCALE, enemyTypes } from "../entities/enemies.js";
import { getPlayerLayout, tableroLogico } from "../shipGeometry.js";

export function updateEnemyAttacks(enemies, bullets, players, _planet, levelId, dt, board = tableroLogico) {
  const config = getCombatConfig(levelId);
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const origin = {
      x: enemy.x - enemyTypes[enemy.type].widthOnBoard * (enemy.spriteScale ?? ENEMY_SPRITE_SCALE) / 2,
      y: enemy.y,
    };
    if (enemy.isBoss) continue;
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
