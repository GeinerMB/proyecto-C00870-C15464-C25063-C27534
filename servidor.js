import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Server } from "socket.io";
import { createPlayerShip, moveShip } from "./src/js/game/entities/player.js";
import { createPlayerBullet, updatePlayerBullets } from "./src/js/game/entities/playerBullet.js";
import { getPlayerMuzzle, tableroLogico } from "./src/js/game/shipGeometry.js";
import { DEFAULT_LEVEL_ID, getLevelConfig, hasNextLevel } from "./src/js/game/levels.js";
import { createLevelBoss, updateEnemies } from "./src/js/game/entities/enemies.js";
import { beamHitsPlayer, entityHitsEnemy, resolveBeamHits, resolveHits } from "./src/js/game/systems/collisionSystem.js";
import { createPlanet } from "./src/js/game/entities/planetData.js";
import { createSpawners, updateSpawners } from "./src/js/game/systems/spawnersSystem.js";
import { activateAbility, updateAbility, isHunterActive, isGuardianActive, HUNTER_ABILITY, SPECIALIST_ABILITY } from "./src/js/game/systems/abilitySystem.js";
import { dropMedkit, resolveMedkits, touchesMedkitOnBoard } from "./src/js/game/entities/medkit.js";

const app = express();
const server = createServer(app);
const io = new Server(server);
const PUERTO = 3000;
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

// app.listen(PUERTO, () => {
//   console.log(`Servidor en http://localhost:${PUERTO}`);
// });

const partida = io.of("/partida");
const plazas = Array(4).fill(null);
const movimientos = new Map();
const direcciones = ["arriba", "abajo", "izquierda", "derecha"];
const PASOS_POR_SEGUNDO = 30;
const proyectiles = [];
const disparosPendientes = new Set();
const habilidadesPendientes = new Set();
const botiquines = [];
let nivel = getLevelConfig(DEFAULT_LEVEL_ID);
const enemigos = [];
let generadores = createSpawners(nivel.spawners);
let planeta = createPlanet(nivel.planetType);
const contactos = new Map();
let fase = "playing";
let motivo = null;
let intentoId = randomUUID();
let oleadaCompletada = false;
let jefeEnCamino = false;
let puntajesIniciales = new Map();

function obtenerEstadoPartida() {
  return { plazas, proyectiles, enemigos, botiquines: botiquines.map(({ x, y, width, height }) => ({ x, y, width, height })), planeta, fase, motivo, intentoId, nivelId: nivel.id, jefeEnCamino };
}

function reiniciarPartida(nivelId = DEFAULT_LEVEL_ID, conservarPuntajes = false) {
  nivel = getLevelConfig(nivelId);
  enemigos.length = 0;
  proyectiles.length = 0;
  botiquines.length = 0;
  movimientos.clear();
  disparosPendientes.clear();
  habilidadesPendientes.clear();
  contactos.clear();
  generadores = createSpawners(nivel.spawners);
  planeta = createPlanet(nivel.planetType);
  fase = "playing";
  motivo = null;
  intentoId = randomUUID();
  oleadaCompletada = false;
  jefeEnCamino = false;
  for (let i = 0; i < plazas.length; i++) {
    const anterior = plazas[i];
    if (!anterior) continue;
    const nave = createPlayerShip(anterior.id);
    nave.y = 150 + i * 120;
    nave.name = anterior.name;
    nave.role = anterior.role;
    nave.score = conservarPuntajes ? anterior.score : (puntajesIniciales.get(anterior.id) ?? 0);
    plazas[i] = nave;
  }
  puntajesIniciales = new Map(plazas.filter(Boolean).map(nave => [nave.id, nave.score]));
}

function comprobarDerrota() {
  if (fase !== "playing" || !plazas.some(Boolean)) return false;
  if (planeta.hp > 0 && plazas.some(nave => nave && nave.hp > 0)) return false;
  fase = "defeat";
  motivo = planeta.hp <= 0 ? "planet-destroyed" : "players-eliminated";
  movimientos.clear();
  disparosPendientes.clear();
  habilidadesPendientes.clear();
  return true;
}

setInterval(() => {
  if (!plazas.some(Boolean) || fase !== "playing") return;

  const dt = 1 / PASOS_POR_SEGUNDO;
  const habiaProyectiles = proyectiles.length > 0;
  const habiaEnemigos = enemigos.length > 0;
  const estadoAnterior = plazas.map(nave => nave && { hp: nave.hp, score: nave.score });
  const vidaPlanetaAnterior = planeta.hp;
  let habilidadesActivas = false;
  let huboMovimiento = false;

  updateEnemies(enemigos, dt);
  updateSpawners(generadores, enemigos, dt);

  // Primero avanzan las balas que ya aparecieron en pantalla.
  updatePlayerBullets(proyectiles, dt, tableroLogico.width);

  for (const nave of plazas) {
    if (!nave) continue;

    const estabaActiva = nave.ability.remaining > 0;
    const estabaRecargando = nave.ability.readyIn > 0;
    const teniaEfectoCuracion = nave.healFxRemaining > 0;
    updateAbility(nave, dt);
    nave.healFxRemaining = Math.max(0, nave.healFxRemaining - dt);
    if (estabaActiva && nave.ability.remaining === 0) partida.emit("partida:sonido", "habilidad-fin");
    if (estabaRecargando && nave.ability.readyIn === 0 && nave.hp > 0) partida.emit("partida:sonido", "habilidad-lista");
    if (habilidadesPendientes.delete(nave.id) && activateAbility(nave)) {
      if (nave.role === "especialista") {
        dropMedkit(nave, botiquines, SPECIALIST_ABILITY.dropHealFraction);
        partida.emit("partida:sonido", "habilidad-especialista");
      } else {
        partida.emit("partida:sonido", "habilidad-activar");
      }
    }
    if (nave.ability.readyIn > 0 || estabaRecargando || teniaEfectoCuracion || nave.healFxRemaining > 0) habilidadesActivas = true;

    const movimiento = movimientos.get(nave.id);
    if (movimiento && nave.hp > 0) {
      const { x, y } = nave;
      moveShip(nave, movimiento, dt);
      if (nave.x !== x || nave.y !== y) huboMovimiento = true;
    }

    // La bala nueva aparece en la punta de la nave en su posición actual.
    if (disparosPendientes.delete(nave.id) && nave.hp > 0 && !isGuardianActive(nave)) {
      const punta = getPlayerMuzzle(tableroLogico, nave);
      const damage = isHunterActive(nave) ? HUNTER_ABILITY.bulletDamage : 1;
      proyectiles.push(createPlayerBullet(punta, nave.id, damage));
      partida.emit("partida:sonido", "disparo");
    }
  }

  const jugadores = new Map(plazas.filter(Boolean).map(nave => [nave.id, nave]));
  if (resolveMedkits(botiquines, jugadores, touchesMedkitOnBoard, SPECIALIST_ABILITY.pickupHealFraction)) {
    partida.emit("partida:sonido", "curacion");
  }
  resolveHits(jugadores, enemigos, proyectiles, entityHitsEnemy, contactos, planeta, {
    onPlayerHit: () => partida.emit("partida:sonido", "impacto"),
    onEnemyDestroyed: enemigo => partida.emit("partida:sonido", enemigo.isBoss ? "jefe-muerte" : "enemigo"),
  });
  resolveBeamHits(jugadores, enemigos, beamHitsPlayer);
  for (let i = 0; i < plazas.length; i++) {
    if (plazas[i] && estadoAnterior[i].hp > 0 && plazas[i].hp === 0) {
      partida.emit("partida:sonido", "explosion-jugador");
    }
  }
  if (vidaPlanetaAnterior > 0 && planeta.hp === 0) {
    partida.emit("partida:sonido", "explosion-planeta");
  }
  let termino = comprobarDerrota();
  const todosGenerados = generadores.every(generador => generador.spawned >= generador.maxEnemies);
  if (!termino && !oleadaCompletada && todosGenerados) {
    jefeEnCamino = enemigos.length > 0;
    if (enemigos.length === 0) {
      oleadaCompletada = true;
      jefeEnCamino = false;
      enemigos.push(createLevelBoss(nivel.bossType, tableroLogico));
      partida.emit("partida:sonido", "jefe-aparece");
    }
  } else if (!termino && oleadaCompletada && !enemigos.some(enemigo => enemigo.isBoss)) {
    fase = hasNextLevel(nivel.id) ? "level-complete" : "victory";
    motivo = fase === "victory" ? "campaign-cleared" : "level-cleared";
    movimientos.clear();
    disparosPendientes.clear();
    termino = true;
    partida.emit("partida:sonido", "victoria");
  }
  const cambioJugadores = plazas.some((nave, i) => nave && (
    nave.hp !== estadoAnterior[i].hp || nave.score !== estadoAnterior[i].score
  ));
  if (cambioJugadores) publicarEscuadron();

  if (huboMovimiento || habiaProyectiles || proyectiles.length > 0 ||
      habiaEnemigos || enemigos.length > 0 || cambioJugadores ||
      vidaPlanetaAnterior !== planeta.hp || habilidadesActivas || termino) {
    partida.emit("partida:estado", obtenerEstadoPartida());
  }
}, 1000 / PASOS_POR_SEGUNDO);


function publicarEscuadron() {
  partida.emit("partida:escuadron", plazas);
}

partida.on("connection", (socket) => {
  if (fase !== "playing") {
    socket.emit("partida:error", "La partida ha terminado.");
    socket.disconnect(true);
    return;
  }
  const indice = plazas.indexOf(null);

  if (indice === -1) {
    socket.emit("partida:error", "La partida está llena.");
    socket.disconnect(true);
    return;
  }

  const nave = createPlayerShip(socket.id);
  nave.y = 150 + indice * 120;
  nave.name = `Jugador ${indice + 1}`;
  const rol = socket.handshake.auth?.rol;
  nave.role = ["cazador", "guardian", "especialista"].includes(rol) ? rol : "cazador";
  plazas[indice] = nave;
  puntajesIniciales.set(nave.id, 0);
  socket.emit("partida:estado", obtenerEstadoPartida());

  socket.on("partida:mover", (entrada) => {
    if (fase !== "playing" || !plazas[indice] || plazas[indice].hp <= 0) return;
    if (!entrada || !direcciones.every((d) => typeof entrada[d] === "boolean")) {
      return;
    }

    const { arriba, abajo, izquierda, derecha } = entrada;
    movimientos.set(socket.id, { arriba, abajo, izquierda, derecha });
  });

  socket.on("partida:disparar", () => {
    if (fase === "playing" && plazas[indice]?.hp > 0) disparosPendientes.add(socket.id);
  });

  socket.on("partida:habilidad", () => {
    if (fase === "playing" && plazas[indice]?.hp > 0) habilidadesPendientes.add(socket.id);
  });

  socket.on("partida:reintentar", () => {
    if (fase !== "defeat" || plazas[indice]?.id !== socket.id) return;
    reiniciarPartida(nivel.id);
    publicarEscuadron();
    partida.emit("partida:estado", obtenerEstadoPartida());
  });

  socket.on("partida:continuar", () => {
    if (fase !== "level-complete" || plazas[indice]?.id !== socket.id) return;
    reiniciarPartida(nivel.id + 1, true);
    publicarEscuadron();
    partida.emit("partida:estado", obtenerEstadoPartida());
  });

  console.log(`${nave.name} conectado: ${socket.id}`);
  publicarEscuadron();

  socket.on("disconnect", () => {
    plazas[indice] = null;
    movimientos.delete(socket.id);
    contactos.delete(socket.id);
    puntajesIniciales.delete(socket.id);
    disparosPendientes.delete(socket.id);
    habilidadesPendientes.delete(socket.id);
    for (const botiquin of botiquines) botiquin.contacts.delete(socket.id);
    if (!plazas.some(Boolean)) {
      puntajesIniciales.clear();
      reiniciarPartida();
    } else if (comprobarDerrota()) {
      partida.emit("partida:estado", obtenerEstadoPartida());
    }
    publicarEscuadron();
  });
});

server.listen(PUERTO, () => {
  console.log(`Servidor en http://localhost:${PUERTO}`);
});
