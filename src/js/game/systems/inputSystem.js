import { clearInputState } from "../gameState.js";

// Define las teclas válidas para mover al jugador.
const movementKeys = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD",
  "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight",
]);

function createFallbackState() {
  return {
    phase: "playing",
    clock: { previousTime: null },
    input: {
      enabled: true,
      pressedKeys: new Set(),
      movement: { arriba: false, abajo: false, izquierda: false, derecha: false },
      pendingShots: 0,
      shooting: false,
      abilityRequested: false,
    },
  };
}

// Crea el controlador de eventos y entrada asociado al canvas y al estado único del juego.
export function createInput(canvas, gameState = createFallbackState(), handlers = {}) {
  const { input } = gameState;

  function syncMovement() {
    const { pressedKeys, movement } = input;
    movement.arriba = pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp");
    movement.abajo = pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown");
    movement.izquierda = pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft");
    movement.derecha = pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight");
    handlers.onMovementChange?.({ ...movement });
  }

  function clearKeys() {
    clearInputState(gameState);
    handlers.onFireChange?.(false, true);
    handlers.onMovementChange?.({ ...input.movement });
  }

  function handleKeyDown(event) {
    if (event.code === "Escape" && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (handlers.onEscape) {
        event.preventDefault();
        if (!event.repeat) handlers.onEscape();
      }
      return;
    }

    if (!input.enabled || gameState.phase !== "playing" || event.target !== canvas) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.code === "KeyE") {
      event.preventDefault();
      if (!event.repeat) {
        if (handlers.onAbility) handlers.onAbility();
        else input.abilityRequested = true;
      }
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) {
        input.shooting = true;
        input.pendingShots = 1;
        handlers.onFireChange?.(true);
      }
      return;
    }

    if (!movementKeys.has(event.code)) return;

    event.preventDefault();
    input.pressedKeys.add(event.code);
    syncMovement();
  }

  function handleKeyUp(event) {
    if (event.code === "Space" && input.shooting) {
      input.shooting = false;
      handlers.onFireChange?.(false);
    }
    if (input.pressedKeys.delete(event.code)) {
      syncMovement();
    }
  }

  function handlePointerDown() {
    if (gameState.phase === "playing") {
      canvas.focus();
    }
  }

  function handleVisibilityChange() {
    if (!document.hidden) return;

    clearKeys();
    if (gameState.clock) {
      gameState.clock.previousTime = null;
    }
    handlers.onVisibilityHidden?.();
  }

  function setEnabled(value) {
    input.enabled = Boolean(value);
    clearKeys();
  }

  function readMovement() {
    return { ...input.movement };
  }

  function consumeShots() {
    const shots = input.pendingShots;
    input.pendingShots = 0;
    return input.shooting ? 1 : shots;
  }

  function consumeAbility() {
    const requested = input.abilityRequested;
    input.abilityRequested = false;
    return requested;
  }

  // Registra todos los gestores de eventos del juego mediante addEventListener.
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", clearKeys);
  canvas.addEventListener("blur", clearKeys);
  canvas.addEventListener("pointerdown", handlePointerDown);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  // Elimina todos los gestores de eventos y limpia las entradas al salir del nivel.
  function dispose() {
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    window.removeEventListener("blur", clearKeys);
    canvas.removeEventListener("blur", clearKeys);
    canvas.removeEventListener("pointerdown", handlePointerDown);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    clearKeys();
  }

  return { readMovement, consumeShots, consumeAbility, setEnabled, dispose };
}
