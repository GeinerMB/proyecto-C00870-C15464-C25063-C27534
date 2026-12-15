import { randomUUID } from "node:crypto";
import { createPlayerShip } from "../src/js/game/entities/player.js";
import { createPlanet } from "../src/js/game/entities/planetData.js";
import { createSpawners } from "../src/js/game/systems/spawnersSystem.js";
import { DEFAULT_LEVEL_ID, getLevelConfig } from "../src/js/game/levels.js";

export const MAX_PLAYERS = 4;
export const MAX_NAME_LENGTH = 20;
export const DIRECT_ROOM_CODE = "DIRECTA";
export const RECONNECT_GRACE_MS = 120_000;

const VALID_ROLES = new Set(["cazador", "guardian", "especialista"]);
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let nextRoomSequence = 1;

export function normalizePlayerName(rawName) {
  if (typeof rawName !== "string") {
    return { ok: false, error: "Escribe tu nombre para continuar." };
  }

  const value = rawName.trim().replace(/\s+/g, " ");
  if (!value) {
    return { ok: false, error: "Escribe tu nombre para continuar." };
  }

  if (value.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `El nombre no puede superar ${MAX_NAME_LENGTH} caracteres.` };
  }

  return { ok: true, value };
}

export function normalizeRoomCode(rawCode) {
  if (typeof rawCode !== "string") {
    return { ok: false, error: "Escribe el código de la sala." };
  }

  const value = rawCode.trim().toUpperCase();
  if (!value) {
    return { ok: false, error: "Escribe el código de la sala." };
  }

  if (!/^[A-Z0-9-]+$/.test(value)) {
    return { ok: false, error: "Usa únicamente letras, números o guiones." };
  }

  return { ok: true, value };
}

function generateRoomCode(salas) {
  let code;
  do {
    let left = "";
    let right = "";
    for (let i = 0; i < 3; i++) {
      left += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      right += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    code = `${left}-${right}`;
  } while (salas.has(code));
  return code;
}

function clearPlayerTimer(player) {
  if (player?.disconnectTimer) {
    clearTimeout(player.disconnectTimer);
    player.disconnectTimer = null;
  }
}

function clearRoomTimers(sala) {
  if (sala.emptyTimer) {
    clearTimeout(sala.emptyTimer);
    sala.emptyTimer = null;
  }
  for (const player of sala.plazas) {
    clearPlayerTimer(player);
  }
}

function rekeyMap(map, oldKey, newKey) {
  if (!map || !map.has(oldKey)) return;
  const value = map.get(oldKey);
  map.delete(oldKey);
  map.set(newKey, value);
}

function rebindPlayerId(sala, player, newSocketId) {
  const oldId = player.id;
  if (oldId === newSocketId) return;

  player.id = newSocketId;
  if (sala.anfitrionId === oldId) {
    sala.anfitrionId = newSocketId;
  }

  const { partida } = sala;
  const ship = partida.naves.find((entry) => entry?.id === oldId);
  if (ship) {
    ship.id = newSocketId;
  }

  rekeyMap(partida.movimientos, oldId, newSocketId);
  rekeyMap(partida.contactos, oldId, newSocketId);
  rekeyMap(partida.puntajesIniciales, oldId, newSocketId);

  if (partida.disparosPendientes.delete(oldId)) {
    partida.disparosPendientes.add(newSocketId);
  }
  if (partida.disparando.delete(oldId)) partida.disparando.add(newSocketId);
  if (partida.habilidadesPendientes.delete(oldId)) {
    partida.habilidadesPendientes.add(newSocketId);
  }
  for (const botiquin of partida.botiquines) {
    if (botiquin.contacts.delete(oldId)) {
      botiquin.contacts.add(newSocketId);
    }
  }
  for (const enemigo of partida.enemigos) {
    rekeyMap(enemigo.nextBeamHit, oldId, newSocketId);
  }
}

export function createMatchState(nivelId = DEFAULT_LEVEL_ID) {
  const nivel = getLevelConfig(nivelId);

  return {
    movimientos: new Map(),
    proyectiles: [],
    proyectilesEnemigos: [],
    disparando: new Set(),
    disparosPendientes: new Set(),
    habilidadesPendientes: new Set(),
    botiquines: [],
    nivel,
    enemigos: [],
    generadores: createSpawners(nivel.spawners),
    planeta: createPlanet(nivel.planetType),
    contactos: new Map(),
    fase: "playing",
    motivo: null,
    intentoId: randomUUID(),
    oleadaCompletada: false,
    jefeEnCamino: false,
    puntajesIniciales: new Map(),
    naves: Array(MAX_PLAYERS).fill(null),
  };
}

export function createRoom({ salas, socketId, playerName, role = "cazador" }) {
  const nameCheck = normalizePlayerName(playerName);
  if (!nameCheck.ok) return { ok: false, error: nameCheck.error };

  const validRole = VALID_ROLES.has(role) ? role : "cazador";
  const codigo = generateRoomCode(salas);
  const id = `GS-${String(nextRoomSequence++).padStart(3, "0")}`;
  const token = randomUUID();

  const sala = {
    id,
    codigo,
    privada: true,
    estado: "lobby",
    anfitrionId: socketId,
    nivelId: DEFAULT_LEVEL_ID,
    outcome: null,
    directa: false,
    emptyTimer: null,
    plazas: Array(MAX_PLAYERS).fill(null),
    partida: createMatchState(DEFAULT_LEVEL_ID),
  };

  sala.plazas[0] = {
    id: socketId,
    token,
    name: nameCheck.value,
    role: validRole,
    ready: false,
    score: 0,
    connected: true,
    disconnectTimer: null,
  };

  salas.set(codigo, sala);
  return { ok: true, sala, playerToken: token };
}

export function joinRoom({ salas, socketId, playerName, roomCode, role = "cazador" }) {
  const nameCheck = normalizePlayerName(playerName);
  if (!nameCheck.ok) return { ok: false, error: nameCheck.error };

  const codeCheck = normalizeRoomCode(roomCode);
  if (!codeCheck.ok) return { ok: false, error: codeCheck.error };

  const sala = salas.get(codeCheck.value);
  if (!sala || sala.directa) {
    return { ok: false, error: "No se encontró ninguna sala con ese código." };
  }

  // Permite reconectar si existe un lugar desconectado con el mismo nombre.
  const disconnectedSlot = sala.plazas.find(
    (entry) => entry && !entry.connected && entry.name.toLowerCase() === nameCheck.value.toLowerCase()
  );
  if (disconnectedSlot) {
    clearRoomTimersForReconnect(sala, disconnectedSlot);
    rebindPlayerId(sala, disconnectedSlot, socketId);
    disconnectedSlot.connected = true;
    return {
      ok: true,
      sala,
      playerToken: disconnectedSlot.token,
      reconnected: true,
    };
  }

  if (sala.estado !== "lobby") {
    return { ok: false, error: "La partida de esa sala ya está en curso." };
  }

  const slot = sala.plazas.indexOf(null);
  if (slot === -1) {
    return { ok: false, error: "La sala está llena (máximo 4 jugadores)." };
  }

  const duplicateName = sala.plazas.some(
    (entry) => entry && entry.name.toLowerCase() === nameCheck.value.toLowerCase()
  );
  if (duplicateName) {
    return { ok: false, error: "Ya hay un jugador con ese nombre en la sala." };
  }

  const token = randomUUID();
  const validRole = VALID_ROLES.has(role) ? role : "cazador";
  sala.plazas[slot] = {
    id: socketId,
    token,
    name: nameCheck.value,
    role: validRole,
    ready: false,
    score: 0,
    connected: true,
    disconnectTimer: null,
  };

  return { ok: true, sala, playerToken: token, reconnected: false };
}

function clearRoomTimersForReconnect(sala, player) {
  if (sala.emptyTimer) {
    clearTimeout(sala.emptyTimer);
    sala.emptyTimer = null;
  }
  clearPlayerTimer(player);
}

export function reconnectRoom({ salas, socketId, roomCode, playerToken }) {
  if (typeof playerToken !== "string" || !playerToken) {
    return { ok: false, error: "Sesión de reconexión inválida." };
  }

  const codeCheck = normalizeRoomCode(roomCode);
  if (!codeCheck.ok) return { ok: false, error: codeCheck.error };

  const sala = salas.get(codeCheck.value);
  if (!sala || sala.directa) {
    return { ok: false, error: "La sala ya no existe o expiró." };
  }

  const player = sala.plazas.find((entry) => entry?.token === playerToken);
  if (!player) {
    return { ok: false, error: "Tu lugar en la sala ya no está disponible." };
  }

  clearRoomTimersForReconnect(sala, player);
  rebindPlayerId(sala, player, socketId);
  player.connected = true;

  return {
    ok: true,
    sala,
    playerToken: player.token,
    reconnected: true,
  };
}

export function joinDirectRoom({ salas, socketId, role = "cazador" }) {
  let sala = salas.get(DIRECT_ROOM_CODE);
  if (!sala) {
    sala = {
      id: "DIRECTA",
      codigo: DIRECT_ROOM_CODE,
      privada: true,
      estado: "playing",
      anfitrionId: socketId,
      nivelId: DEFAULT_LEVEL_ID,
      outcome: null,
      directa: true,
      emptyTimer: null,
      plazas: Array(MAX_PLAYERS).fill(null),
      partida: createMatchState(DEFAULT_LEVEL_ID),
    };
    salas.set(DIRECT_ROOM_CODE, sala);
  }

  if (sala.partida.fase !== "playing") {
    return { ok: false, error: "La partida ha terminado." };
  }

  const slot = sala.plazas.indexOf(null);
  if (slot === -1) {
    return { ok: false, error: "La partida está llena." };
  }

  const validRole = VALID_ROLES.has(role) ? role : "cazador";
  const nave = createPlayerShip(socketId);
  nave.y = 150 + slot * 120;
  nave.name = `Jugador ${slot + 1}`;
  nave.role = validRole;

  sala.plazas[slot] = {
    id: socketId,
    token: randomUUID(),
    name: nave.name,
    role: nave.role,
    ready: true,
    score: 0,
    connected: true,
    disconnectTimer: null,
  };
  sala.partida.naves[slot] = nave;
  sala.partida.puntajesIniciales.set(nave.id, 0);

  return { ok: true, sala, slot };
}

export function getPublicRoomState(sala) {
  return {
    id: sala.id,
    codigo: sala.codigo,
    privada: sala.privada,
    estado: sala.estado,
    anfitrionId: sala.anfitrionId,
    nivelId: sala.nivelId,
    outcome: sala.outcome,
    plazas: sala.plazas.map((player) => (player ? {
      id: player.id,
      name: player.name,
      role: player.role,
      ready: player.ready,
      score: player.score,
      connected: player.connected,
      isHost: player.id === sala.anfitrionId,
    } : null)),
  };
}

export function setPlayerRole(sala, socketId, role) {
  if (sala.estado !== "lobby") return { ok: false, error: "La partida ya comenzó." };
  if (!VALID_ROLES.has(role)) return { ok: false, error: "Rol inválido." };

  const player = sala.plazas.find((entry) => entry?.id === socketId);
  if (!player) return { ok: false, error: "Jugador no encontrado en la sala." };
  if (player.ready) return { ok: false, error: "Cancela tu estado Listo para cambiar de rol." };

  player.role = role;
  return { ok: true };
}

export function togglePlayerReady(sala, socketId) {
  if (sala.estado !== "lobby") return { ok: false, error: "La partida ya comenzó." };

  const player = sala.plazas.find((entry) => entry?.id === socketId);
  if (!player) return { ok: false, error: "Jugador no encontrado en la sala." };

  player.ready = !player.ready;
  return { ok: true };
}

export function toggleRoomPrivacy(sala, socketId) {
  if (sala.estado !== "lobby") return { ok: false, error: "La partida ya comenzó." };
  if (sala.anfitrionId !== socketId) {
    return { ok: false, error: "Solo el anfitrión puede cambiar la privacidad de la sala." };
  }

  sala.privada = !sala.privada;
  return { ok: true };
}

export function expelPlayer(sala, actorId, targetId) {
  if (sala.estado !== "lobby") return { ok: false, error: "Solo puedes expulsar jugadores en la sala." };
  if (sala.anfitrionId !== actorId) {
    return { ok: false, error: "Solo el anfitrión puede expulsar jugadores." };
  }
  if (actorId === targetId) {
    return { ok: false, error: "No puedes expulsarte a ti mismo." };
  }

  const index = sala.plazas.findIndex((entry) => entry?.id === targetId);
  if (index === -1) return { ok: false, error: "El jugador ya no está en la sala." };

  const [removed] = sala.plazas.splice(index, 1, null);
  clearPlayerTimer(removed);
  return { ok: true, removed };
}

export function validateStartRoom(sala, socketId) {
  if (sala.estado !== "lobby") return { ok: false, error: "La partida ya está en curso." };
  if (sala.anfitrionId !== socketId) {
    return { ok: false, error: "Solo el anfitrión puede iniciar la partida." };
  }

  const jugadores = sala.plazas.filter(Boolean);
  if (jugadores.length < 1 || jugadores.length > MAX_PLAYERS) {
    return { ok: false, error: "La sala debe tener entre 1 y 4 jugadores." };
  }

  if (jugadores.some((player) => !player.connected)) {
    return { ok: false, error: "Hay un jugador desconectado; espera su reconexión o expúlsalo." };
  }

  if (!jugadores.every((player) => player.ready)) {
    return { ok: false, error: "Todos los jugadores deben marcar Listo antes de iniciar." };
  }

  return { ok: true };
}

export function populateMatchShips(sala, conservarPuntajes = false) {
  const { partida } = sala;
  const anteriores = partida.naves;
  partida.naves = Array(MAX_PLAYERS).fill(null);

  for (let i = 0; i < MAX_PLAYERS; i++) {
    const player = sala.plazas[i];
    if (!player) continue;

    const prevShip = anteriores[i];
    const nave = createPlayerShip(player.id);
    nave.y = 150 + i * 120;
    nave.name = player.name;
    nave.role = player.role;
    nave.score = conservarPuntajes
      ? (prevShip?.score ?? player.score)
      : (partida.puntajesIniciales.get(player.id) ?? player.score ?? 0);

    partida.naves[i] = nave;
    player.score = nave.score;
  }

  partida.puntajesIniciales = new Map(
    partida.naves.filter(Boolean).map((nave) => [nave.id, nave.score])
  );
}

export function startRoomMatch(sala) {
  sala.estado = "playing";
  sala.outcome = null;
  sala.partida = createMatchState(sala.nivelId);
  populateMatchShips(sala, true);
}

export function resetMatchInRoom(sala, nivelId = sala.nivelId, conservarPuntajes = false) {
  const previousShips = sala.partida.naves;
  const previousCheckpoints = sala.partida.puntajesIniciales;

  sala.nivelId = getLevelConfig(nivelId).id;
  sala.partida = createMatchState(sala.nivelId);
  sala.partida.naves = previousShips;
  sala.partida.puntajesIniciales = previousCheckpoints;
  populateMatchShips(sala, conservarPuntajes);
}

export function returnRoomToLobby(sala, socketId) {
  if (sala.anfitrionId !== socketId) {
    return { ok: false, error: "Solo el anfitrión puede regresar el escuadrón al lobby." };
  }

  const { fase, naves, puntajesIniciales } = sala.partida;
  if (!["level-complete", "defeat", "victory"].includes(fase)) {
    return { ok: false, error: "La ronda actual aún no ha terminado." };
  }

  const retry = fase === "defeat";
  const finished = fase === "victory";
  const nextLevelId = finished ? DEFAULT_LEVEL_ID : sala.nivelId + (retry ? 0 : 1);

  sala.nivelId = getLevelConfig(nextLevelId).id;
  sala.outcome = fase;
  sala.estado = "lobby";

  for (let i = 0; i < MAX_PLAYERS; i++) {
    const player = sala.plazas[i];
    if (!player) continue;

    const ship = naves[i];
    player.ready = false;
    player.score = finished
      ? 0
      : retry
        ? (puntajesIniciales.get(player.id) ?? 0)
        : (ship?.score ?? player.score);
  }

  sala.partida = createMatchState(sala.nivelId);
  return { ok: true };
}

export function removePlayerFromRoom(salas, sala, socketId) {
  const index = sala.plazas.findIndex((entry) => entry?.id === socketId);
  if (index !== -1) {
    clearPlayerTimer(sala.plazas[index]);
    sala.plazas[index] = null;
  }

  const { partida } = sala;
  if (index !== -1 && partida.naves[index]?.id === socketId) {
    partida.naves[index] = null;
  }
  partida.movimientos.delete(socketId);
  partida.contactos.delete(socketId);
  partida.puntajesIniciales.delete(socketId);
  partida.disparosPendientes.delete(socketId);
  partida.disparando.delete(socketId);
  partida.habilidadesPendientes.delete(socketId);
  for (const botiquin of partida.botiquines) {
    botiquin.contacts.delete(socketId);
  }

  const remaining = sala.plazas.find((entry) => entry?.connected) ?? sala.plazas.find(Boolean);
  if (!remaining) {
    clearRoomTimers(sala);
    salas.delete(sala.codigo);
    return { deleted: true, hostChanged: false };
  }

  let hostChanged = false;
  if (sala.anfitrionId === socketId) {
    sala.anfitrionId = remaining.id;
    hostChanged = true;
  }

  return { deleted: false, hostChanged };
}

export function markPlayerDisconnected(salas, sala, socketId, { graceMs = RECONNECT_GRACE_MS, onExpire } = {}) {
  const player = sala.plazas.find((entry) => entry?.id === socketId);
  if (!player) return { found: false, hostChanged: false };

  player.connected = false;
  sala.partida.movimientos.delete(socketId);
  sala.partida.disparosPendientes.delete(socketId);
  sala.partida.disparando.delete(socketId);
  sala.partida.habilidadesPendientes.delete(socketId);

  let hostChanged = false;
  const connectedFallback = sala.plazas.find((entry) => entry?.connected);
  if (sala.anfitrionId === socketId && connectedFallback) {
    sala.anfitrionId = connectedFallback.id;
    hostChanged = true;
  }

  clearPlayerTimer(player);
  player.disconnectTimer = setTimeout(() => {
    player.disconnectTimer = null;
    if (player.connected || !salas.has(sala.codigo)) return;
    const outcome = removePlayerFromRoom(salas, sala, player.id);
    onExpire?.(outcome);
  }, graceMs);
  player.disconnectTimer.unref?.();

  if (!connectedFallback && !sala.emptyTimer) {
    sala.emptyTimer = setTimeout(() => {
      sala.emptyTimer = null;
      if (sala.plazas.some((entry) => entry?.connected)) return;
      clearRoomTimers(sala);
      salas.delete(sala.codigo);
    }, graceMs);
    sala.emptyTimer.unref?.();
  }

  return { found: true, hostChanged };
}
