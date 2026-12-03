import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createPlayerShip, moveShip } from "./src/js/game/entities/player.js";
import { createPlayerBullet, updatePlayerBullets } from "./src/js/game/entities/playerBullet.js";
import { getPlayerMuzzle, tableroLogico } from "./src/js/game/shipGeometry.js";
import { DEFAULT_LEVEL_ID, getLevelConfig } from "./src/js/game/levels.js";
import { updateEnemies } from "./src/js/game/entities/enemies.js";
import { entityHitsEnemy, resolveHits } from "./src/js/game/systems/collisionSystem.js";
import { createPlanet } from "./src/js/game/entities/planetData.js";
import { createSpawners, updateSpawners } from "./src/js/game/systems/spawnersSystem.js";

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
const nivel = getLevelConfig(DEFAULT_LEVEL_ID);
const enemigos = [];
let generadores = createSpawners(nivel.spawners);
let planeta = createPlanet(nivel.planetType);
const contactos = new Map();

function obtenerEstadoPartida() {
  return { plazas, proyectiles, enemigos, planeta };
}

setInterval(() => {
  if (!plazas.some(Boolean)) return;

  const dt = 1 / PASOS_POR_SEGUNDO;
  const habiaProyectiles = proyectiles.length > 0;
  const habiaEnemigos = enemigos.length > 0;
  let huboMovimiento = false;

  updateEnemies(enemigos, dt);
  updateSpawners(generadores, enemigos, dt);

  // Primero avanzan las balas que ya aparecieron en pantalla.
  updatePlayerBullets(proyectiles, dt, tableroLogico.width);

  for (const nave of plazas) {
    if (!nave) continue;

    const movimiento = movimientos.get(nave.id);
    if (movimiento && nave.hp > 0) {
      const { x, y } = nave;
      moveShip(nave, movimiento, dt);
      if (nave.x !== x || nave.y !== y) huboMovimiento = true;
    }

    // La bala nueva aparece en la punta de la nave en su posición actual.
    if (disparosPendientes.delete(nave.id)) {
      const punta = getPlayerMuzzle(tableroLogico, nave);
      proyectiles.push(createPlayerBullet(punta, nave.id));
    }
  }

  const jugadores = new Map(plazas.filter(Boolean).map(nave => [nave.id, nave]));
  const estadoAnterior = plazas.map(nave => nave && { hp: nave.hp, score: nave.score });
  const vidaPlanetaAnterior = planeta.hp;
  resolveHits(jugadores, enemigos, proyectiles, entityHitsEnemy, contactos, planeta);
  const cambioJugadores = plazas.some((nave, i) => nave && (
    nave.hp !== estadoAnterior[i].hp || nave.score !== estadoAnterior[i].score
  ));
  if (cambioJugadores) publicarEscuadron();

  if (huboMovimiento || habiaProyectiles || proyectiles.length > 0 ||
      habiaEnemigos || enemigos.length > 0 || cambioJugadores ||
      vidaPlanetaAnterior !== planeta.hp) {
    partida.emit("partida:estado", obtenerEstadoPartida());
  }
}, 1000 / PASOS_POR_SEGUNDO);


function publicarEscuadron() {
  partida.emit("partida:escuadron", plazas);
}

partida.on("connection", (socket) => {
  const indice = plazas.indexOf(null);

  if (indice === -1) {
    socket.emit("partida:error", "La partida está llena.");
    socket.disconnect(true);
    return;
  }

  const nave = createPlayerShip(socket.id);
  nave.y = 150 + indice * 120;
  nave.name = `Jugador ${indice + 1}`;
  nave.role = "cazador";
  plazas[indice] = nave;
  socket.emit("partida:estado", obtenerEstadoPartida());

  socket.on("partida:mover", (entrada) => {
    if (!entrada || !direcciones.every((d) => typeof entrada[d] === "boolean")) {
      return;
    }

    const { arriba, abajo, izquierda, derecha } = entrada;
    movimientos.set(socket.id, { arriba, abajo, izquierda, derecha });
  });

  socket.on("partida:disparar", () => {
    if (nave.hp > 0) disparosPendientes.add(socket.id);
  });

  console.log(`${nave.name} conectado: ${socket.id}`);
  publicarEscuadron();

  socket.on("disconnect", () => {
    plazas[indice] = null;
    movimientos.delete(socket.id);
    contactos.delete(socket.id);
    disparosPendientes.delete(socket.id);
    if (!plazas.some(Boolean)) {
      enemigos.length = 0;
      proyectiles.length = 0;
      generadores = createSpawners(nivel.spawners);
      planeta = createPlanet(nivel.planetType);
      contactos.clear();
    }
    publicarEscuadron();
  });
});

server.listen(PUERTO, () => {
  console.log(`Servidor en http://localhost:${PUERTO}`);
});
