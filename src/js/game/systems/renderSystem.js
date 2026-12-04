import playerBulletSpriteUrl from "../../../assets/player/player_bullet.png";
import enemyBulletSpriteUrl from "../../../assets/enemies/weapons/enemy_bullet.png";
import dreadnoughtBeamUrl from "../../../assets/enemies/weapons/dreadnought_beam.png";
import scoutImg from "../../../assets/enemies/enemy_sprites/enemy_scout.png";
import bomberImg from "../../../assets/enemies/enemy_sprites/enemy_bomber.png";
import fighterImg from "../../../assets/enemies/enemy_sprites/enemy_fighter.png";
import dreadnoughtImg from "../../../assets/enemies/enemy_sprites/enemy_dreadnought.png";
import roundShieldImg from "../../../assets/enemies/weapons/dreadnought_shield.png";

import { ENEMY_SPRITE_SCALE, enemyTypes, shieldTypes, getEnemyBeamBounds } from "../entities/enemies.js";
import { planetTypes } from "../entities/planet.js";
import { createPlayerEffects } from "./playerEffects.js";
import { createMedkitView } from "./medkitView.js";
import { roles } from "../roles.js";
import { getPlanetLayout, getPlayerLayout, tableroLogico } from "../shipGeometry.js";
import { combatRules } from "../levels.js";
export { getPlayerMuzzle } from "../shipGeometry.js";


function getEnemyScale(enemy, scaleX, scaleY) {
  const spriteScale = enemy.spriteScale ?? ENEMY_SPRITE_SCALE;
  return Math.min(1, scaleX, scaleY) * spriteScale;
}

function loadImage(url) {
  const image = new Image();
  image.src = url;
  return image;
}

// Comprobar si el rayo del boss toca el sprite del jugador
function beamTouchesPlayer(canvas, ship, beam) {
  const layout = getPlayerLayout(canvas, ship);
  if (!layout || beam.width <= 0) return false;

  const { centerX, centerY, width, height, scaleX, scaleY } = layout;

  // El giro de 90° intercambia el ancho y el alto del sprite.
  const left = (centerX - height / 2) / scaleX;
  const right = (centerX + height / 2) / scaleX;
  const top = (centerY - width / 2) / scaleY;
  const bottom = (centerY + width / 2) / scaleY;

  return left < beam.x + beam.width && right > beam.x
    && top < beam.y + beam.height && bottom > beam.y;
}

function drawPlayer(context, ship, sprite, board = context.canvas) {
  if (!sprite.complete || sprite.naturalWidth === 0) return;

  const layout = getPlayerLayout(board, ship);
  if (!layout) return;

  const { centerX, centerY, width, height, scaleX, scaleY } = layout;

  context.save();
  context.scale(1 / scaleX, 1 / scaleY);
  context.translate(centerX, centerY);
  context.rotate(Math.PI / 2);
  context.drawImage(sprite, -width / 2, -height / 2, width, height);
  context.restore();
}

function drawEnemy(context, enemy, image, canvas = context.canvas, config = enemyTypes[enemy.type]) {
  if (!image.complete || image.naturalWidth === 0) return;

  // const config = enemyTypes[enemy.type];
  const { frameWidth, frameHeight } = config;
  const frame = Math.floor(enemy.age * config.framesPerSecond) % config.frameCount;

  // const canvas = context.canvas;
  const scaleX = canvas.clientWidth / canvas.width;
  const scaleY = canvas.clientHeight / canvas.height;
  if (scaleX === 0 || scaleY === 0) return;

  // Mismo criterio que el jugador: reducir uniformemente y limitar la escala a 1.
  const spriteScale = getEnemyScale(enemy, scaleX, scaleY);

  context.save();
  context.translate(enemy.x, enemy.y);
  context.scale(spriteScale / scaleX, spriteScale / scaleY);
  context.rotate(config.rotation);

  context.drawImage(
    image,
    frame * frameWidth, 0, frameWidth, frameHeight,
    -frameWidth / 2, -frameHeight / 2, frameWidth, frameHeight,
  );

  context.restore();
}

function drawPlayerBullet(context, playerBullet, image) {
  if (!image.complete || image.naturalWidth === 0) return;

  const frameSize = 32;
  const frameCount = 4;
  const framesPerSecond = 15;
  const frame = Math.floor(playerBullet.age * framesPerSecond) % frameCount;
  const size = playerBullet.size;

  context.save();
  context.translate(playerBullet.x, playerBullet.y);
  context.rotate(Math.PI / 2);
  context.drawImage(
    image,
    frame * frameSize, 0, frameSize, frameSize,
    -size / 2, -size / 2, size, size,
  );
  context.restore();
}

function drawEnemyBullet(context, bullet, image) {
  if (!image.complete || !image.naturalWidth) return;
  const frameWidth = image.naturalWidth / 4;
  const frame = Math.floor(bullet.age * 12) % 4;
  context.save();
  context.imageSmoothingEnabled = false;
  context.translate(bullet.x, bullet.y);
  context.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2);
  context.drawImage(image, frame * frameWidth, 0, frameWidth, image.naturalHeight,
    -bullet.size / 2, -bullet.size / 2, bullet.size, bullet.size);
  context.restore();
}

function drawDreadnoughtBeam(context, enemy, beam, image) {
  if (beam.width <= 0 || !image.complete || !image.naturalWidth) return;

  const frameWidth = 18;
  const frameHeight = 38;
  const frameCount = 4;
  const framesPerSecond = 12;
  const frame = Math.floor(enemy.beamTime * framesPerSecond) % frameCount;

  // Mantiene la proporción del sprite si cambias el grosor del rayo.
  const tileLength = frameHeight * beam.height / frameWidth;

  context.save();
  context.imageSmoothingEnabled = false;

  // Solo se ve el tramo que la mecánica considera activo.
  context.beginPath();
  context.rect(beam.x, beam.y, beam.width, beam.height);
  context.clip();

  // Tras el giro, cada tramo crece desde la nave hacia la izquierda.
  context.translate(enemy.x, enemy.y);
  context.rotate(Math.PI / 2);

  for (let offset = 0; offset < enemy.x - beam.x; offset += tileLength) {
    context.drawImage(
      image,
      frame * frameWidth, 0, frameWidth, frameHeight,
      -beam.height / 2, offset, beam.height, tileLength
    );
  }

  context.restore();
}

function drawBossFeedback(context, enemy, board, colors) {
  if (!enemy.isBoss || enemy.hp <= 0) return;
  const canvas = context.canvas;
  const scaleX = board.clientWidth / board.width;
  const scaleY = board.clientHeight / board.height;
  const viewScaleX = canvas.clientWidth / canvas.width;
  const viewScaleY = canvas.clientHeight / canvas.height;
  if (!scaleX || !scaleY || !viewScaleX || !viewScaleY) return;

  const config = enemyTypes[enemy.type];
  const spriteScale = getEnemyScale(enemy, scaleX, scaleY);
  const centerX = enemy.x * viewScaleX;
  const centerY = enemy.y * viewScaleY;
  const spriteHeight = enemy.shield?.phase === "active"
    ? shieldTypes[enemy.shield.type].frameWidth : config.hitHeight;
  const halfHeight = spriteHeight * spriteScale * viewScaleY / (2 * scaleY);
  const width = Math.min(132, canvas.clientWidth - 8);
  const height = 32;
  const x = Math.max(4, Math.min(centerX - width / 2, canvas.clientWidth - width - 4));
  const y = Math.max(4, Math.min(centerY - halfHeight - height - 8, canvas.clientHeight - height - 4));

  // Keep feedback readable in CSS pixels while matching each mode's sprite geometry.
  context.save();
  context.scale(1 / viewScaleX, 1 / viewScaleY);
  if (enemy.attackPhase === "charging") {
    const progress = Math.min(1, enemy.phaseTime / combatRules.bossChargeSeconds);
    const radius = (8 + progress * 12) * (1 + Math.sin(enemy.phaseTime * Math.PI * 4) * 0.08);
    const muzzleX = centerX - config.widthOnBoard * spriteScale * viewScaleX / (2 * scaleX);
    const glow = context.createRadialGradient(muzzleX, centerY, 0, muzzleX, centerY, radius);
    glow.addColorStop(0, "#fff");
    glow.addColorStop(0.3, colors.energy);
    glow.addColorStop(1, "rgb(86 132 255 / 0%)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(muzzleX, centerY, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = colors.warning;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(muzzleX, centerY, radius * 0.75, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    context.stroke();
  }

  context.fillStyle = colors.surface;
  context.fillRect(x, y, width, height);
  context.strokeStyle = colors.border;
  context.lineWidth = 1;
  context.strokeRect(x, y, width, height);
  context.font = "10px sans-serif";
  context.textBaseline = "middle";
  const resources = [
    { label: "Vida", value: enemy.hp, max: enemy.maxHp, color: "#ff5b5b" },
    { label: "Escudo", value: enemy.shield?.hp ?? 0, max: enemy.shield?.maxHp ?? 1, color: colors.energy },
  ];
  resources.forEach((resource, index) => {
    const top = y + 5 + index * 13;
    const barX = x + 40;
    const barWidth = width - 46;
    const fraction = Math.max(0, Math.min(1, resource.value / Math.max(1, resource.max)));
    context.fillStyle = colors.text;
    context.fillText(resource.label, x + 4, top + 4);
    context.fillStyle = colors.border;
    context.fillRect(barX, top, barWidth, 8);
    context.fillStyle = colors.surface;
    context.fillRect(barX + 1, top + 1, barWidth - 2, 6);
    context.fillStyle = resource.color;
    context.fillRect(barX + 1, top + 1, (barWidth - 2) * fraction, 6);
  });
  context.restore();
}

function createEnemyHitTest(board, playerImage, bulletImage, enemyImages, planetImage, shieldImages) {
  const mask = document.createElement("canvas");
  const ctx = mask.getContext("2d", { willReadFrequently: true });

  return function hitsEnemy(entity, enemy) {
    const sx = board.clientWidth / board.width;
    const sy = board.clientHeight / board.height;
    if (!sx || !sy) return false;

    const isBullet = entity.kind === "bullet";
    const isPlanet = entity.kind === "planet";
    let image = playerImage;
    if (isBullet) image = bulletImage;
    if (isPlanet) image = planetImage;

    // const enemyImage = enemyImages.get(enemy.type);
    const useShield = isBullet && enemy.shield?.phase === "active";

    const config = useShield
      ? shieldTypes[enemy.shield.type]
      : enemyTypes[enemy.type];

    const enemyImage = useShield
      ? shieldImages.get(enemy.shield.type)
      : enemyImages.get(enemy.type);

    if (!image.complete || !image.naturalWidth ||
        !enemyImage?.complete || !enemyImage.naturalWidth) return false;

    // Centro y semitamaños en coordenadas internas del tablero.
    let x = entity.x;
    let y = entity.y;
    let halfW = entity.size / 2;
    let halfH = halfW;

    if (isPlanet) {
      const layout = getPlanetLayout(board);
      if (!layout) return false;

      halfW = layout.width / 2;
      halfH = layout.height / 2;
      x = layout.x + halfW;
      y = layout.y + halfH;

    } else if (!isBullet) {
      const layout = getPlayerLayout(board, entity);
      x = layout.centerX / sx;
      y = layout.centerY / sy;
      // El jugador se dibuja girado 90°.
      halfW = layout.height / (2 * sx);
      halfH = layout.width / (2 * sy);
    }

    // const config = enemyTypes[enemy.type];
    const scale = getEnemyScale(enemy, sx, sy);
    const cos = Math.abs(Math.cos(config.rotation));
    const sin = Math.abs(Math.sin(config.rotation));
    const enemyHalfW = (config.frameWidth * cos + config.frameHeight * sin)
      * scale / (2 * sx);
    const enemyHalfH = (config.frameWidth * sin + config.frameHeight * cos)
      * scale / (2 * sy);

    const left = Math.max(0, Math.floor(Math.max(x - halfW, enemy.x - enemyHalfW)));
    const top = Math.max(0, Math.floor(Math.max(y - halfH, enemy.y - enemyHalfH)));
    const right = Math.min(board.width, Math.ceil(Math.min(x + halfW, enemy.x + enemyHalfW)));
    const bottom = Math.min(board.height, Math.ceil(Math.min(y + halfH, enemy.y + enemyHalfH)));
    const width = right - left;
    const height = bottom - top;
    if (width <= 0 || height <= 0) return false;

    // Reutiliza la superficie entre comprobaciones.
    if (mask.width < width) mask.width = width;
    if (mask.height < height) mask.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(-left, -top);

    if (isPlanet) {
      drawPlanet(ctx, entity, planetImage, board);
    } else if (isBullet) {
      drawPlayerBullet(ctx, entity, bulletImage);
    } else {
      drawPlayer(ctx, entity, playerImage, board);
    }

    ctx.globalCompositeOperation = "source-in";
    drawEnemy(ctx, enemy, enemyImage, board, config);
    ctx.restore();

    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let alpha = 3; alpha < pixels.length; alpha += 4) {
      if (pixels[alpha] > 0) return true;
    }
    return false;
  };
}

function drawPlanet(context, planet, image, board = context.canvas) {
  if (planet.hp <= 0) return;
  if (!image.complete || !image.naturalWidth) return;

  const layout = getPlanetLayout(board);
  if (!layout) return;

  const frameSize = 200;
  const frameCount = 80;
  const rotationSeconds = 20; // Velocidad de la animación
  const frame = Math.floor(planet.age * frameCount / rotationSeconds) % frameCount;

  context.drawImage(
    image,
    frame * frameSize, 0, frameSize, frameSize,
    layout.x, layout.y, layout.width, layout.height,
  );
}

export function createRenderer(context, playerSpriteUrl, planet) {
  const styles = getComputedStyle(context.canvas);
  const bossColors = {
    surface: styles.getPropertyValue("--dialog-header-top").trim(),
    border: styles.getPropertyValue("--button-border-light").trim(),
    energy: styles.getPropertyValue("--game-energy").trim(),
    warning: styles.getPropertyValue("--game-warning").trim(),
    text: styles.getPropertyValue("--color-text").trim(),
  };
  const planetImage = loadImage(planetTypes[planet.type].spriteUrl);
  const playerImage = loadImage(playerSpriteUrl);
  const playerImages = new Map(Object.entries(roles).map(([role, config]) => [role, loadImage(config.ship)]));
  const playerBulletImage = loadImage(playerBulletSpriteUrl);
  const enemyBulletImage = loadImage(enemyBulletSpriteUrl);
  const beamImage = loadImage(dreadnoughtBeamUrl);
  const drawPlayerEffects = createPlayerEffects(loadImage);
  const medkitView = createMedkitView(context, loadImage, getPlayerLayout);
  const enemyImages = new Map([
    ["scout", loadImage(scoutImg)],
    ["bomber", loadImage(bomberImg)],
    ["fighter", loadImage(fighterImg)],
    ["dreadnought", loadImage(dreadnoughtImg)],
  ]);
  const shieldImages = new Map([["round", loadImage(roundShieldImg)]]);

  function render(playerShip, enemies, playerBullets, medkits, players, enemyBullets = []) {
    const canvas = context.canvas;
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawPlanet(context, planet, planetImage);
    medkitView.drawItems(medkits);

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      const beam = getEnemyBeamBounds(enemy);

      if (beam) {
        drawDreadnoughtBeam(context, enemy, beam, beamImage);
      }

      drawEnemy(context, enemy, enemyImages.get(enemy.type));

      if (enemy.shield?.phase === "active") {
        const type = enemy.shield.type;

        context.save();
        context.globalAlpha = 0.55;
        drawEnemy(context, enemy, shieldImages.get(type), canvas, shieldTypes[type]);
        context.restore();
      }
    }

    for (const playerBullet of playerBullets) {
      drawPlayerBullet(context, playerBullet, playerBulletImage);
    }
    for (const bullet of enemyBullets) drawEnemyBullet(context, bullet, enemyBulletImage);

    // Valora que la vida del jugador no sea 0
    if (playerShip.hp > 0) drawPlayer(context, playerShip, playerImage);
    drawPlayerEffects(context, playerShip, getPlayerLayout(canvas, playerShip));
    medkitView.drawAuras(players);
    for (const enemy of enemies) drawBossFeedback(context, enemy, canvas, bossColors);
  }

  function renderSquad(plazas, proyectiles = [], enemigos = [], medkits = [], enemyBullets = []) {
    const { canvas } = context;
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawPlanet(context, planet, planetImage, tableroLogico);
    medkitView.drawItems(medkits, tableroLogico);

    for (const enemigo of enemigos) {
      const beam = getEnemyBeamBounds(enemigo);
      if (beam) drawDreadnoughtBeam(context, enemigo, beam, beamImage);
      drawEnemy(context, enemigo, enemyImages.get(enemigo.type), tableroLogico);
      if (enemigo.shield?.phase === "active") {
        const type = enemigo.shield.type;
        context.save();
        context.globalAlpha = 0.55;
        drawEnemy(context, enemigo, shieldImages.get(type), tableroLogico, shieldTypes[type]);
        context.restore();
      }
    }

    for (const proyectil of proyectiles) {
      drawPlayerBullet(context, proyectil, playerBulletImage);
    }
    for (const bullet of enemyBullets) drawEnemyBullet(context, bullet, enemyBulletImage);

    for (const nave of plazas) {
      if (nave && nave.hp > 0) {
        drawPlayer(context, nave, playerImages.get(nave.role) ?? playerImage, tableroLogico);
        drawPlayerEffects(context, nave, getPlayerLayout(tableroLogico, nave));
      }
    }
    medkitView.drawAuras(new Map(plazas.filter(Boolean).map(nave => [nave.id, nave])), tableroLogico);
    for (const enemy of enemigos) drawBossFeedback(context, enemy, tableroLogico, bossColors);
  }

  return {
    render,
    renderSquad,
    touchesMedkit: medkitView.touchesMedkit,
    hitsEnemy: createEnemyHitTest(
      context.canvas, playerImage, playerBulletImage, enemyImages, planetImage, shieldImages
    ),
    beamTouchesPlayer: (ship, beam) => beamTouchesPlayer(context.canvas, ship, beam),
  };
}
