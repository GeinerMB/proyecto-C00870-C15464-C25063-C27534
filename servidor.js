import express from "express";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { moveShip } from "./src/js/game/entities/player.js";
import { tryCreatePlayerBullet, updatePlayerCombat, updatePlayerBullets } from "./src/js/game/entities/playerBullet.js";
import { updateEnemyBullets } from "./src/js/game/entities/enemyBullet.js";
import { updateEnemyAttacks } from "./src/js/game/systems/enemyAttackSystem.js";
import { getPlayerMuzzle, tableroLogico } from "./src/js/game/shipGeometry.js";
import { hasNextLevel } from "./src/js/game/levels.js";
import { createLevelBoss, updateEnemies } from "./src/js/game/entities/enemies.js";
import { beamHitsPlayer, entityHitsEnemy, resolveBeamHits, resolveHits, resolveEnemyBulletHits } from "./src/js/game/systems/collisionSystem.js";
import { updateSpawners } from "./src/js/game/systems/spawnersSystem.js";
import {
  activateAbility,
  updateAbility,
  SPECIALIST_ABILITY,
} from "./src/js/game/systems/abilitySystem.js";
import { dropMedkit, resolveMedkits, touchesMedkitOnBoard } from "./src/js/game/entities/medkit.js";
import {
  createRoom,
  expelPlayer,
  getPublicRoomState,
  joinDirectRoom,
  joinRoom,
  markPlayerDisconnected,
  reconnectRoom,
  removePlayerFromRoom,
  resetMatchInRoom,
  returnRoomToLobby,
  setPlayerRole,
  startRoomMatch,
  togglePlayerReady,
  toggleRoomPrivacy,
  validateStartRoom,
} from "./modelos/salas.js";

const app = express();
const server = createServer(app);
const io = new Server(server);
const PUERTO = Number(process.env.PORT) || 3000;
const DIRECTORIO_ACTUAL = path.dirname(fileURLToPath(import.meta.url));
const DIRECTORIO_PUBLICO = path.join(DIRECTORIO_ACTUAL, "dist");
const RUTA_BASE = "/proyecto-C00870-C15464-C25063-C27534/";

// Registra cada petición y permite que continúe hacia su ruta.
app.use((peticion, respuesta, siguiente) => {
  console.log(peticion.method, peticion.url);
  siguiente();
});

// Permite comprobar que el servidor está funcionando.
app.get("/api/estado", (peticion, respuesta) => {
  respuesta.json({
    nombre: "Galactic Squadrons",
    estado: "activo",
  });
});

// Envía al usuario a la dirección base de la aplicación.
app.get("/", (peticion, respuesta) => {
  respuesta.redirect(RUTA_BASE);
});

// Entrega el HTML, JavaScript, CSS e imágenes compilados por Vite.
app.use(RUTA_BASE, express.static(DIRECTORIO_PUBLICO));

// Responde cuando ninguna ruta anterior coincide.
app.use((peticion, respuesta) => {
  respuesta.status(404).json({
    error: "Ruta no encontrada",
  });
});

const partida = io.of("/partida");
const salas = new Map();
const direcciones = ["arriba", "abajo", "izquierda", "derecha"];
const PASOS_POR_SEGUNDO = 30;

function obtenerEstadoPartida(sala) {
  const { partida: match } = sala;
  return {
    plazas: match.naves,
    proyectiles: match.proyectiles,
    proyectilesEnemigos: match.proyectilesEnemigos,
    enemigos: match.enemigos,
    botiquines: match.botiquines.map(({ x, y, width, height }) => ({ x, y, width, height })),
    planeta: match.planeta,
    fase: match.fase,
    motivo: match.motivo,
    intentoId: match.intentoId,
    nivelId: match.nivel.id,
    jefeEnCamino: match.jefeEnCamino,
    anfitrionId: sala.anfitrionId,
    salaCodigo: sala.codigo,
  };
}

function comprobarDerrota(sala) {
  const { partida: match } = sala;
  if (match.fase !== "playing" || !match.naves.some(Boolean)) return false;
  if (match.planeta.hp > 0 && match.naves.some((nave) => nave && nave.hp > 0)) return false;

  match.fase = "defeat";
  match.motivo = match.planeta.hp <= 0 ? "planet-destroyed" : "players-eliminated";
  match.movimientos.clear();
  match.disparosPendientes.clear();
  match.disparando.clear();
  match.habilidadesPendientes.clear();
  return true;
}

function emitirASala(sala, evento, payload) {
  partida.to(sala.codigo).emit(evento, payload);
}

function actualizarPartidaSala(sala) {
  const { partida: match } = sala;
  if (sala.estado !== "playing" || !match.naves.some(Boolean) || match.fase !== "playing") return;

  const dt = 1 / PASOS_POR_SEGUNDO;
  const habiaProyectiles = match.proyectiles.length > 0;
  const habiaBalasEnemigas = match.proyectilesEnemigos.length > 0;
  const habiaEnemigos = match.enemigos.length > 0;
  const estadoAnterior = match.naves.map((nave) => nave && { hp: nave.hp, score: nave.score });
  const vidaPlanetaAnterior = match.planeta.hp;
  let habilidadesActivas = false;
  let huboMovimiento = false;

  updateEnemies(match.enemigos, dt);
  updateSpawners(match.generadores, match.enemigos, dt);
  updatePlayerBullets(match.proyectiles, dt, tableroLogico.width);
  updateEnemyBullets(match.proyectilesEnemigos, dt, tableroLogico);

  for (const nave of match.naves) {
    if (!nave) continue;
    updatePlayerCombat(nave, dt);

    const estabaActiva = nave.ability.remaining > 0;
    const estabaRecargando = nave.ability.readyIn > 0;
    const teniaEfectoCuracion = nave.healFxRemaining > 0;
    updateAbility(nave, dt);
    nave.healFxRemaining = Math.max(0, nave.healFxRemaining - dt);
    if (estabaActiva && nave.ability.remaining === 0) emitirASala(sala, "partida:sonido", "habilidad-fin");
    if (estabaRecargando && nave.ability.readyIn === 0 && nave.hp > 0) {
      emitirASala(sala, "partida:sonido", "habilidad-lista");
    }
    if (match.habilidadesPendientes.delete(nave.id) && activateAbility(nave)) {
      if (nave.role === "especialista") {
        dropMedkit(nave, match.botiquines, SPECIALIST_ABILITY.dropHealFraction);
        emitirASala(sala, "partida:sonido", "habilidad-especialista");
      } else {
        emitirASala(sala, "partida:sonido", "habilidad-activar");
      }
    }
    if (nave.ability.readyIn > 0 || estabaRecargando || teniaEfectoCuracion || nave.healFxRemaining > 0 || nave.hitFxRemaining > 0) {
      habilidadesActivas = true;
    }

    const movimiento = match.movimientos.get(nave.id);
    if (movimiento && nave.hp > 0) {
      const { x, y } = nave;
      moveShip(nave, movimiento, dt);
      if (nave.x !== x || nave.y !== y) huboMovimiento = true;
    }

    const requestedShot = match.disparosPendientes.delete(nave.id);
    if (match.disparando.has(nave.id) || requestedShot) {
      const punta = getPlayerMuzzle(tableroLogico, nave);
      const bullet = tryCreatePlayerBullet(nave, punta);
      if (bullet) {
        match.proyectiles.push(bullet);
        emitirASala(sala, "partida:sonido", "disparo");
      }
    }
  }

  const jugadores = new Map(match.naves.filter(Boolean).map((nave) => [nave.id, nave]));
  if (resolveMedkits(match.botiquines, jugadores, touchesMedkitOnBoard, SPECIALIST_ABILITY.pickupHealFraction)) {
    emitirASala(sala, "partida:sonido", "curacion");
  }
  resolveHits(jugadores, match.enemigos, match.proyectiles, entityHitsEnemy, match.contactos, match.planeta, {
    onPlayerHit: () => emitirASala(sala, "partida:sonido", "impacto"),
    onEnemyDestroyed: (enemigo) => emitirASala(sala, "partida:sonido", enemigo.isBoss ? "jefe-muerte" : "enemigo"),
  });
  updateEnemyAttacks(match.enemigos, match.proyectilesEnemigos, jugadores, match.planeta, match.nivel.id, dt);
  resolveEnemyBulletHits(jugadores, match.proyectilesEnemigos, {
    onPlayerHit: () => emitirASala(sala, "partida:sonido", "impacto"),
  });
  resolveBeamHits(jugadores, match.enemigos, beamHitsPlayer);

  for (let i = 0; i < match.naves.length; i++) {
    if (match.naves[i] && estadoAnterior[i]?.hp > 0 && match.naves[i].hp === 0) {
      match.disparando.delete(match.naves[i].id);
      match.disparosPendientes.delete(match.naves[i].id);
      emitirASala(sala, "partida:sonido", "explosion-jugador");
    }
  }
  if (vidaPlanetaAnterior > 0 && match.planeta.hp === 0) {
    emitirASala(sala, "partida:sonido", "explosion-planeta");
  }

  let termino = comprobarDerrota(sala);
  const todosGenerados = match.generadores.every((generador) => generador.spawned >= generador.maxEnemies);
  if (!termino && !match.oleadaCompletada && todosGenerados) {
    match.jefeEnCamino = match.enemigos.length > 0;
    if (match.enemigos.length === 0) {
      match.oleadaCompletada = true;
      match.jefeEnCamino = false;
      match.enemigos.push(createLevelBoss(match.nivel.bossType, tableroLogico, match.nivel.id, jugadores.size));
      emitirASala(sala, "partida:sonido", "jefe-aparece");
    }
  } else if (!termino && match.oleadaCompletada && !match.enemigos.some((enemigo) => enemigo.isBoss)) {
    match.fase = hasNextLevel(match.nivel.id) ? "level-complete" : "victory";
    match.motivo = match.fase === "victory" ? "campaign-cleared" : "level-cleared";
    match.movimientos.clear();
    match.disparosPendientes.clear();
    match.disparando.clear();
    termino = true;
    emitirASala(sala, "partida:sonido", "victoria");
  }

  const cambioJugadores = match.naves.some((nave, i) => nave && (
    nave.hp !== estadoAnterior[i]?.hp || nave.score !== estadoAnterior[i]?.score
  ));
  if (cambioJugadores) emitirASala(sala, "partida:escuadron", match.naves);

  if (huboMovimiento || habiaProyectiles || match.proyectiles.length > 0 || habiaBalasEnemigas || match.proyectilesEnemigos.length > 0 ||
      habiaEnemigos || match.enemigos.length > 0 || cambioJugadores ||
      vidaPlanetaAnterior !== match.planeta.hp || habilidadesActivas || termino) {
    emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
  }
}

setInterval(() => {
  for (const sala of salas.values()) {
    actualizarPartidaSala(sala);
  }
}, 1000 / PASOS_POR_SEGUNDO);

function respond(ack, payload) {
  if (typeof ack === "function") ack(payload);
}

function obtenerSalaDelSocket(socket) {
  const codigo = socket.data.roomCode;
  return codigo ? salas.get(codigo) : null;
}

function notificarCambioSala(sala, hostChanged) {
  if (sala.estado === "lobby") {
    emitirASala(sala, "sala:estado", getPublicRoomState(sala));
    return;
  }

  if (comprobarDerrota(sala) || hostChanged) {
    emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
  }
  emitirASala(sala, "partida:escuadron", sala.partida.naves);
}

function abandonarSalaActual(socket) {
  const sala = obtenerSalaDelSocket(socket);
  if (!sala) return;

  socket.leave(sala.codigo);
  socket.data.roomCode = null;
  const { deleted, hostChanged } = removePlayerFromRoom(salas, sala, socket.id);
  if (deleted) return;

  notificarCambioSala(sala, hostChanged);
}

function desconectarSalaActual(socket) {
  const sala = obtenerSalaDelSocket(socket);
  if (!sala) return;

  if (sala.directa) {
    abandonarSalaActual(socket);
    return;
  }

  socket.leave(sala.codigo);
  socket.data.roomCode = null;
  const { found, hostChanged } = markPlayerDisconnected(salas, sala, socket.id, {
    onExpire(outcome) {
      if (!outcome.deleted) {
        notificarCambioSala(sala, outcome.hostChanged);
      }
    },
  });

  if (found) {
    notificarCambioSala(sala, hostChanged);
  }
}

partida.on("connection", (socket) => {
  const modoSala = socket.handshake.auth?.modo === "sala";

  if (!modoSala) {
    const joined = joinDirectRoom({ salas, socketId: socket.id, role: socket.handshake.auth?.rol });
    if (!joined.ok) {
      socket.emit("partida:error", joined.error);
      socket.disconnect(true);
      return;
    }
    const { sala } = joined;
    socket.data.roomCode = sala.codigo;
    socket.join(sala.codigo);
    socket.emit("partida:estado", obtenerEstadoPartida(sala));
    emitirASala(sala, "partida:escuadron", sala.partida.naves);
  }

  socket.on("sala:crear", (datos = {}, ack) => {
    abandonarSalaActual(socket);
    const result = createRoom({
      salas,
      socketId: socket.id,
      playerName: datos.playerName,
      role: datos.role,
    });
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }

    const { sala, playerToken } = result;
    socket.data.roomCode = sala.codigo;
    socket.join(sala.codigo);
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala, playerToken });
  });

  socket.on("sala:unirse", (datos = {}, ack) => {
    abandonarSalaActual(socket);
    const result = joinRoom({
      salas,
      socketId: socket.id,
      playerName: datos.playerName,
      roomCode: datos.roomCode,
      role: datos.role,
    });
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }

    const { sala, playerToken, reconnected } = result;
    socket.data.roomCode = sala.codigo;
    socket.join(sala.codigo);
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala, playerToken, reconnected });

    if (reconnected && sala.estado === "playing") {
      socket.emit("sala:partida-iniciada", {
        roomCode: sala.codigo,
        levelId: sala.nivelId,
        attemptId: sala.partida.intentoId,
        sala: estadoSala,
      });
      emitirASala(sala, "partida:escuadron", sala.partida.naves);
      emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
    }
  });

  socket.on("sala:reconectar", (datos = {}, ack) => {
    const result = reconnectRoom({
      salas,
      socketId: socket.id,
      roomCode: datos.roomCode,
      playerToken: datos.playerToken,
    });
    if (!result.ok) {
      respond(ack, { ok: false, error: result.error });
      return;
    }

    const { sala, playerToken } = result;
    socket.data.roomCode = sala.codigo;
    socket.join(sala.codigo);
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala, playerToken, reconnected: true });

    if (sala.estado === "playing") {
      emitirASala(sala, "partida:escuadron", sala.partida.naves);
      emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
    }
  });

  socket.on("sala:obtener", (ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás conectado a ninguna sala." });
      return;
    }
    const estadoSala = getPublicRoomState(sala);
    socket.emit("sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:rol", (datos = {}, ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const result = setPlayerRole(sala, socket.id, datos.role);
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:listo", (ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const result = togglePlayerReady(sala, socket.id);
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:privacidad", (ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const result = toggleRoomPrivacy(sala, socket.id);
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:expulsar", (datos = {}, ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const result = expelPlayer(sala, socket.id, datos.playerId);
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }

    const targetSocket = partida.sockets.get(datos.playerId);
    if (targetSocket) {
      targetSocket.leave(sala.codigo);
      targetSocket.data.roomCode = null;
      targetSocket.emit("sala:expulsado", {
        reason: "Has sido expulsado de la sala por el anfitrión.",
      });
    }

    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:iniciar", (ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const validation = validateStartRoom(sala, socket.id);
    if (!validation.ok) {
      socket.emit("sala:error", validation.error);
      respond(ack, { ok: false, error: validation.error });
      return;
    }

    startRoomMatch(sala);
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:partida-iniciada", {
      roomCode: sala.codigo,
      levelId: sala.nivelId,
      attemptId: sala.partida.intentoId,
      sala: estadoSala,
    });
    emitirASala(sala, "partida:escuadron", sala.partida.naves);
    emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
    respond(ack, { ok: true });
  });

  socket.on("sala:volver-lobby", (ack) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala) {
      respond(ack, { ok: false, error: "No estás en una sala activa." });
      return;
    }
    const result = returnRoomToLobby(sala, socket.id);
    if (!result.ok) {
      socket.emit("sala:error", result.error);
      respond(ack, { ok: false, error: result.error });
      return;
    }
    const estadoSala = getPublicRoomState(sala);
    emitirASala(sala, "sala:estado", estadoSala);
    emitirASala(sala, "sala:en-lobby", estadoSala);
    respond(ack, { ok: true, sala: estadoSala });
  });

  socket.on("sala:abandonar", (ack) => {
    abandonarSalaActual(socket);
    respond(ack, { ok: true });
  });

  socket.on("partida:sincronizar", () => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    socket.emit("partida:escuadron", sala.partida.naves);
    socket.emit("partida:estado", obtenerEstadoPartida(sala));
  });

  socket.on("partida:mover", (entrada) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    const { partida: match } = sala;
    const nave = match.naves.find((entry) => entry?.id === socket.id);
    if (match.fase !== "playing" || !nave || nave.hp <= 0) return;
    if (!entrada || !direcciones.every((d) => typeof entrada[d] === "boolean")) return;

    const { arriba, abajo, izquierda, derecha } = entrada;
    match.movimientos.set(socket.id, { arriba, abajo, izquierda, derecha });
  });

  socket.on("partida:disparar", (datos) => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    const { partida: match } = sala;
    const nave = match.naves.find((entry) => entry?.id === socket.id);
    if (datos?.active === false) {
      match.disparando.delete(socket.id);
      if (datos.cancel === true) match.disparosPendientes.delete(socket.id);
      return;
    }
    if (match.fase === "playing" && nave?.hp > 0 && datos?.active === true) {
      match.disparando.add(socket.id);
      match.disparosPendientes.add(socket.id);
    } else if (match.fase === "playing" && nave?.hp > 0 && datos === undefined) {
      match.disparosPendientes.add(socket.id);
    }
  });

  socket.on("partida:habilidad", () => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    const { partida: match } = sala;
    const nave = match.naves.find((entry) => entry?.id === socket.id);
    if (match.fase === "playing" && nave?.hp > 0) {
      match.habilidadesPendientes.add(socket.id);
    }
  });

  socket.on("partida:reintentar", () => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    const { partida: match } = sala;
    const nave = match.naves.find((entry) => entry?.id === socket.id);
    if (match.fase !== "defeat" || !nave) return;

    resetMatchInRoom(sala, match.nivel.id, false);
    emitirASala(sala, "partida:escuadron", sala.partida.naves);
    emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
  });

  socket.on("partida:continuar", () => {
    const sala = obtenerSalaDelSocket(socket);
    if (!sala || sala.estado !== "playing") return;
    const { partida: match } = sala;
    const nave = match.naves.find((entry) => entry?.id === socket.id);
    if (match.fase !== "level-complete" || !nave) return;

    resetMatchInRoom(sala, match.nivel.id + 1, true);
    emitirASala(sala, "partida:escuadron", sala.partida.naves);
    emitirASala(sala, "partida:estado", obtenerEstadoPartida(sala));
  });

  socket.on("disconnect", () => {
    desconectarSalaActual(socket);
  });
});

server.listen(PUERTO, "0.0.0.0", () => {
  console.log(`Servidor en http://localhost:${PUERTO}`);
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const info of entries ?? []) {
      if (info.family === "IPv4" && !info.internal) {
        console.log(`Red local (LAN): http://${info.address}:${PUERTO}`);
      }
    }
  }
});
