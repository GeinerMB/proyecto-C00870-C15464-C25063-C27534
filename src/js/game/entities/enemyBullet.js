import { combatRules } from "../levels.js";

export function createEnemyBullet(origin, angle, speed, boss = false) {
  return {
    kind: "enemy-bullet",
    x: origin.x,
    y: origin.y,
    previousX: origin.x,
    previousY: origin.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    damage: combatRules.enemyBulletDamage,
    radius: 4,
    size: 36,
    age: 0,
    boss,
  };
}

export function updateEnemyBullets(bullets, dt, board) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.previousX = bullet.x;
    bullet.previousY = bullet.y;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.age += dt;
    if (bullet.age > 8 || bullet.x < -36 || bullet.x > board.width + 36
      || bullet.y < -36 || bullet.y > board.height + 36) bullets.splice(i, 1);
  }
}
