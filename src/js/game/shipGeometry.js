export const tableroLogico = {
  width: 1280,
  height: 720,
  clientWidth: 1280,
  clientHeight: 720,
};

const PLAYER_SPRITE_SCALE = 0.75;

export function getPlanetLayout(canvas) {
  const viewWidth = canvas.clientWidth;
  const viewHeight = canvas.clientHeight;
  if (!viewWidth || !viewHeight) return null;
  const diameter = Math.min(viewHeight * 0.85, viewWidth * 0.90);
  const scaleX = viewWidth / canvas.width;
  const scaleY = viewHeight / canvas.height;
  return {
    x: (-0.45 * diameter) / scaleX,
    y: ((viewHeight - diameter) / 2) / scaleY,
    width: diameter / scaleX,
    height: diameter / scaleY,
  };
}

export function getPlayerLayout(canvas, ship) {
  const viewWidth = canvas.clientWidth;
  const viewHeight = canvas.clientHeight;
  if (viewWidth === 0 || viewHeight === 0) return null;

  const scaleX = viewWidth / canvas.width;
  const scaleY = viewHeight / canvas.height;
  const shipScale = Math.min(1, scaleX, scaleY) * PLAYER_SPRITE_SCALE;

  const width = ship.width * shipScale;
  const height = ship.height * shipScale;
  const progressX = ship.x / (canvas.width - ship.width);
  const progressY = ship.y / (canvas.height - ship.height);

  // Centro que realmente ocupa la nave en la pantalla.
  const centerX = progressX * (viewWidth - width) + width / 2;
  const centerY = progressY * (viewHeight - height) + height / 2;

  return { centerX, centerY, width, height, scaleX, scaleY };
}

export function getPlayerMuzzle(canvas, ship) {
  const layout = getPlayerLayout(canvas, ship);
  if (!layout) return null;

  // En fighter_ship.svg, el centro está en (24, 24) y la punta en (24, 4.12).
  // Tras girar la nave 90°, esa distancia apunta hacia la derecha.
  const noseFraction = (24 - 4.12) / 48;
  const noseX = layout.centerX + layout.height * noseFraction;

  // El proyectil se mueve en coordenadas internas del canvas.
  return {
    x: noseX / layout.scaleX,
    y: layout.centerY / layout.scaleY,
  };
}
