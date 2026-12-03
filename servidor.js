import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createPlayerShip, moveShip } from "./src/js/game/entities/player.js";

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

setInterval(() => {
  let huboMovimiento = false;

  for (const nave of plazas) {
    if (!nave) continue;

    const movimiento = movimientos.get(nave.id);
    if (!movimiento) continue;

    const { x, y } = nave;
    moveShip(nave, movimiento, 1 / PASOS_POR_SEGUNDO);

    if (nave.x !== x || nave.y !== y) huboMovimiento = true;
  }

  if (huboMovimiento) {
    partida.emit("partida:posiciones", plazas);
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

  socket.on("partida:mover", (entrada) => {
    if (!entrada || !direcciones.every((d) => typeof entrada[d] === "boolean")) {
      return;
    }

    const { arriba, abajo, izquierda, derecha } = entrada;
    movimientos.set(socket.id, { arriba, abajo, izquierda, derecha });
  });

  console.log(`${nave.name} conectado: ${socket.id}`);
  publicarEscuadron();

  socket.on("disconnect", () => {
    plazas[indice] = null;
    movimientos.delete(socket.id);
    publicarEscuadron();
  });
});

server.listen(PUERTO, () => {
  console.log(`Servidor en http://localhost:${PUERTO}`);
});