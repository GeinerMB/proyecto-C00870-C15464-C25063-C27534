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
    size: 40,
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
    if (bullet.age > 8 || bullet.x < -bullet.size || bullet.x > board.width + bullet.size
      || bullet.y < -bullet.size || bullet.y > board.height + bullet.size) bullets.splice(i, 1);
  }
}
