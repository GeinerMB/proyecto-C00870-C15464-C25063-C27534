import { io } from "socket.io-client";

const PLAYER_NAME_KEY = "galactic-squadrons.player-name.v1";
const ACTIVE_ROOM_KEY = "galactic-squadrons.active-room.v1";

let socket = null;
let currentRoom = null;
let activeRequestKey = null;
let pendingEnterPromise = null;
let entryGeneration = 0;
const REQUEST_TIMEOUT_MS = 5000;

export function loadPlayerName() {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function savePlayerName(name) {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name);
    return true;
  } catch {
    return false;
  }
}

export function loadActiveRoomSession() {
  try {
    const raw = sessionStorage.getItem(ACTIVE_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.roomCode === "string" && typeof parsed?.playerToken === "string") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveActiveRoomSession(roomCode, playerToken) {
  if (!roomCode || !playerToken) return;
  try {
    sessionStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify({ roomCode, playerToken }));
  } catch {
    // El juego sigue funcionando aunque el navegador bloquee sessionStorage.
  }
}

export function clearActiveRoomSession() {
  try {
    sessionStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // Sin efecto si sessionStorage no está disponible.
  }
}

function ensureSocket() {
  if (!socket) {
    socket = io("/partida", {
      autoConnect: false,
      auth: { modo: "sala" },
    });

    socket.on("sala:estado", (sala) => {
      currentRoom = sala;
    });

    socket.on("sala:expulsado", () => {
      currentRoom = null;
      activeRequestKey = null;
      pendingEnterPromise = null;
      clearActiveRoomSession();
    });

    socket.on("disconnect", () => {
      currentRoom = null;
      activeRequestKey = null;
      pendingEnterPromise = null;
    });
  }

  return socket;
}

export function getRoomSocket() {
  return ensureSocket();
}

export function getCachedRoom() {
  return currentRoom;
}

function connectSocket(targetSocket) {
  if (targetSocket.connected) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const timer = setTimeout(onError, REQUEST_TIMEOUT_MS);
    const cleanup = () => {
      clearTimeout(timer);
      targetSocket.off("connect", onConnect);
      targetSocket.off("connect_error", onError);
      targetSocket.off("disconnect", onError);
    };

    const onConnect = () => {
      cleanup();
      resolve();
    };

    function onError() {
      cleanup();
      targetSocket.disconnect();
      reject(new Error("No se pudo conectar con el servidor de salas."));
    }

    targetSocket.once("connect", onConnect);
    targetSocket.once("connect_error", onError);
    targetSocket.once("disconnect", onError);
    targetSocket.connect();
  });
}

export function emitWithAck(event, payload) {
  const activeSocket = ensureSocket();
  if (!activeSocket.connected) {
    return Promise.resolve({ ok: false, error: "No hay conexión activa con la sala." });
  }

  return new Promise((resolve) => {
    const hasPayload = payload !== undefined;
    const handleAck = (error, response) => {
      resolve(error
        ? { ok: false, error: "El servidor no respondió a tiempo. Inténtalo de nuevo." }
        : response ?? { ok: true });
    };

    if (hasPayload) {
      activeSocket.timeout(REQUEST_TIMEOUT_MS).emit(event, payload, handleAck);
    } else {
      activeSocket.timeout(REQUEST_TIMEOUT_MS).emit(event, handleAck);
    }
  });
}

export async function reconnectSavedRoom() {
  const generation = entryGeneration;
  const saved = loadActiveRoomSession();
  if (!saved) {
    return { ok: false, error: "No hay una sesión previa para reconectar." };
  }

  const activeSocket = ensureSocket();
  if (activeSocket.connected && currentRoom?.codigo === saved.roomCode) {
    return emitWithAck("sala:obtener");
  }

  try {
    await connectSocket(activeSocket);
    if (generation !== entryGeneration) return { ok: false, cancelled: true };
    const response = await emitWithAck("sala:reconectar", {
      roomCode: saved.roomCode,
      playerToken: saved.playerToken,
    });
    if (generation !== entryGeneration) return { ok: false, cancelled: true };

    if (response.ok && response.sala) {
      currentRoom = response.sala;
      saveActiveRoomSession(response.sala.codigo, response.playerToken);
    } else {
      clearActiveRoomSession();
    }
    return response;
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export function enterRoom(requestKey, roomRequest) {
  const activeSocket = ensureSocket();

  if (activeRequestKey === requestKey && pendingEnterPromise) {
    return pendingEnterPromise;
  }

  if (activeRequestKey === requestKey && activeSocket.connected && currentRoom) {
    return emitWithAck("sala:obtener");
  }

  activeRequestKey = requestKey;
  const generation = ++entryGeneration;
  const cancelled = () => generation !== entryGeneration;
  pendingEnterPromise = (async () => {
    try {
      const saved = loadActiveRoomSession();
      if (saved && (!roomRequest?.roomCode || saved.roomCode === roomRequest.roomCode)) {
        const reconnected = await reconnectSavedRoom();
        if (cancelled()) return { ok: false, cancelled: true };
        if (reconnected.ok) {
          return reconnected;
        }
      }

      await connectSocket(activeSocket);
      if (cancelled()) return { ok: false, cancelled: true };
      const event = roomRequest.action === "create" ? "sala:crear" : "sala:unirse";
      const response = await emitWithAck(event, {
        playerName: roomRequest.playerName,
        roomCode: roomRequest.roomCode,
      });
      if (cancelled()) return { ok: false, cancelled: true };

      if (response.ok && response.sala) {
        currentRoom = response.sala;
        saveActiveRoomSession(response.sala.codigo, response.playerToken);
      } else {
        leaveRoom();
      }
      return response;
    } catch (error) {
      if (cancelled()) return { ok: false, cancelled: true };
      activeRequestKey = null;
      return { ok: false, error: error.message };
    } finally {
      if (!cancelled()) pendingEnterPromise = null;
    }
  })();

  return pendingEnterPromise;
}

export function syncRoomState() {
  const activeSocket = ensureSocket();
  if (!activeSocket.connected) {
    return reconnectSavedRoom();
  }
  return emitWithAck("sala:obtener");
}

export function leaveRoom() {
  entryGeneration++;
  currentRoom = null;
  activeRequestKey = null;
  pendingEnterPromise = null;
  clearActiveRoomSession();

  if (!socket) return;

  if (socket.connected) {
    socket.emit("sala:abandonar");
  }
  socket.disconnect();
}
