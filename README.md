# proyecto-C00870-C15464-C25063-C27534
Proyecto de desarrollo de un videojuego multijugador en linea.

## Nombre del Juego:
Galactic Squadrons

## Integrantes del equipo:
| Nombre                    | Carnet | Rol                        |
| ------------------------- | ------ | -------------------------- |
| Josué Badilla Paredes     | C00870 | Servidor / Comunicación    |
| Werner Naranjo Navarro    | C15464 | Cliente / Lógica de Juego  |
| Alejandro Solano Barboza  | C27534 | Diseño / QA / Coordinación |
| Geiner Montoya Barrientos | C25063 | Frontend / Maquetado       |

## Github Pages
https://geinermb.github.io/proyecto-C00870-C15464-C25063-C27534/

## Índice
- [Descripción](#descripción)
- [Reglas](#reglas)
- [Justificación de los requisitos](#justificación-de-los-requisitos)
- [Diseño](#diseño)
- [Tecnología de la interfaz](#tecnología-de-la-interfaz)
- [Requisitos de desarrollo](#requisitos-de-desarrollo)
- [Dependencias](#dependencias)
- [Instalación y ejecución local](#instalación-y-ejecución-local)
- [Comandos disponibles](#comandos-disponibles)
- [Flujo multijugador, salas, reconexión y marcadores](#flujo-multijugador-salas-reconexión-y-marcadores)
- [Balance de combate](#balance-de-combate)
- [Archivos de dependencias y compilación](#archivos-de-dependencias-y-compilación)
- [Validación HTML con W3C](#validación-html-con-w3c)

## Descripción:
El juego transcurre de forma individual o cooperativa, entre 2 personas y 
tentativamente un máximo 4. Cada partida va por rondas, donde cada una buscará 
que los jugadores defiendan un planeta de naves enemigas. El objetivo es defender
el planeta y alcanzar la mayor cantidad de puntos posibles. Cada nave enemiga 
dará una cantidad determinada de puntos. Estos puntos se pueden aumentar utilizando
potenciadores, que se explicarán más adelante. Tentativamente, se espera que cada 
ronda contenga al final un jefe para pasar a la siguiente.

## Reglas:
1. Durante una partida, cada jugador puede desplazarse libremente por el escenario utilizando su nave espacial con las teclas de movimiento WASD. El movimiento ocurre en tiempo real y está limitado por la velocidad y características de la empleada nave.
2. Cada jugador posee un contador de puntos que aumenta al destruir enemigos e ir avanzando entre niveles. Al finalizar una partida por victoria o derrota, los resultados individuales se clasifican por puntaje y se guardan los cinco mejores en el navegador mediante LocalStorage. El registro en servidor y la clasificación global quedan pendientes de la integración multijugador.
3. Al final de cada nivel, los jugadores se deben enfrentar a un jefe. Este cuenta con una mayor cantidad de puntos de vida y genera disparos de vuelta a los jugadores con el fin de eliminarlos. Una vez derrotado el jefe, se muestran los resultados y se vuelve al lobby con Continuar para preparar el nivel siguiente.
4. Los jugadores no pueden atravesar los obstáculos o enemigos presentes en el escenario. Al colisionar con ellos, las naves de los jugadores perderán puntos de vida. Una vez se agoten los puntos de salud de su nave, el jugador será eliminado de la ronda y deberán esperar a que todos sus compañeros sean eliminados o, por el contrario, se pase de nivel.
5. Cada jugador al inicio de la partida elegirá un rol para su nave. Cada rol posee habilidades especiales (mayor velocidad, escudo protector y sanación).
    1. **Rol Furtivo:** su habilidad le otorga una leve mejora en velocidad de movimiento y un número de disparos mayor.
    2. **Rol Tanque:** su habilidad le otorga un escudo de invulnerabilidad, una leve mejora en velocidad de movimiento, pero disminuye su cadencia de fuego.
    3. **Rol Apoyo:** su habilidad le permite generar un botiquín para curarse a sí mismo o a los aliados.
6. Tentativa: Durante la partida aparecen otros power-ups en diferentes ubicaciones del escenario que el jugador puede obtener al entrar en contacto con ellos, provocando que el power-up desaparezca temporalmente del mapa.

## Justificación de los Requisitos:

### Multijugador real:
Durante cada partida, se puede optar por jugar de forma colaborativa, con un 
mínimo de 2 jugadores o tentativamente en máximo de 4. Se implementará un cliente
y un servidor para establecer y mantener la comunicación y coordinación entre
ambos en tiempo real.

### Mérito sobre el azar:
El progreso y condición de victoria dependen mayormente de las deciciones y/o
habilidades de los jugadores. Cada jugador es libre de elegir su estilo de juego
y estrategia empleando los recursos y habilidades que obtenga durante cada
partida.

### Tiempo Real:
El juego cuenta con reglas claras que definene cómo progresar en el juego, además
de un servidor que registra y gestiona el estado global del juego. 

### Condición de fin:
Una partida termina cuando:
- Se completen los 3 niveles implementados.
- Los jugadores sean eliminados tras agotar sus puntos de vida.
- El planeta que están defendiendo agote sus puntos de vida.

## Diseño:
[Diseño](./design/design.md)

## Tecnología de la interfaz

Se eligió el framework **React** para organizar la interfaz en componentes
reutilizables, separar el contenido de cada página y facilitar el trabajo en equipo. Esta estructura permitirá incorporar los estilos y la interacción en las siguientes entregas. La elección también responde al objetivo del equipo de adquirir experiencia con React.

**Vite** se utiliza para ejecutar la interfaz durante el desarrollo y generar los archivos compilados. **React Router** permite navegar entre las páginas.

## Requisitos de desarrollo

- **Node.js 24.21.0 LTS:** versión de referencia para el equipo.
- **npm:** gestor de paquetes incluido con Node.js.

Verificar las versiones desde la terminal que se utilizará para trabajar:

```bash
node --version
npm --version
```

Para instalar y seleccionar la versión de Node.js con **nvm** en WSL, Linux o
macOS:

```bash
nvm install 24.21.0
nvm use 24.21.0
nvm alias default 24.21.0
```

## Dependencias

Las dependencias se registran en `package.json` y sus versiones exactas en
`package-lock.json`.

| Dependencia | Tipo | Función |
| --- | --- | --- |
| `react` | Aplicación | Define los componentes de la interfaz. |
| `react-dom` | Aplicación | Renderiza los componentes en el navegador. |
| `react-router` | Aplicación | Gestiona la navegación entre páginas. |
| `express` | Aplicación | Sirve la aplicación compilada desde el servidor Node.js. |
| `vite` | Desarrollo | Ejecuta la interfaz localmente y genera la compilación. |
| `@vitejs/plugin-react` | Desarrollo | Integra React con Vite y habilita la actualización de componentes durante el desarrollo. |

No es necesario instalar estos paquetes individualmente: `npm install` instala
las dependencias del proyecto. Para reproducir las versiones exactas del archivo
de bloqueo después de obtener cambios del equipo, se puede utilizar `npm ci`.

## Instalación y ejecución local

1. Clonar el repositorio y entrar en su carpeta:

   ```bash
   git clone https://github.com/GeinerMB/proyecto-C00870-C15464-C25063-C27534.git
   cd proyecto-C00870-C15464-C25063-C27534
   ```

2. Instalar las dependencias desde la raíz, donde se encuentra `package.json`:

   ```bash
   npm install
   ```

3. Compilar la aplicación:

   ```bash
   npm run build
   ```

4. Iniciar el servidor Express:

   ```bash
   npm start
   ```

5. Abrir [http://localhost:3000/](http://localhost:3000/). El servidor redirige
   al camino base del proyecto, entrega los archivos de `dist/` y publica la
   dirección de red local (LAN) en la terminal para que otros jugadores de la
   misma red puedan unirse desde `http://<IP-LOCAL>:3000/`. Para detenerlo,
   presionar `Ctrl + C` en la terminal.

Durante el desarrollo de la interfaz, utilizar Vite como alternativa:

```bash
npm run dev
```

Abrir la URL indicada por la terminal. Vite actualiza la interfaz al guardar
cambios y redirige `/socket.io` al puerto `3000` si Express está ejecutando con
`npm run dev:server`. Para detenerlo, presionar `Ctrl + C`.

Express sirve la última compilación disponible: después de modificar la interfaz,
ejecutar nuevamente `npm run build` y recargar el navegador para ver los cambios
desde el puerto 3000. El servidor mediante Socket.IO gestiona las salas
de espera, el combate en tiempo real y la reconexión de jugadores.

## Comandos disponibles

Ejecutar los comandos desde la raíz del repositorio. Ambas columnas realizan
la misma función. En PowerShell de Windows, `npm.cmd` también funciona cuando
la política de ejecución bloquea `npm.ps1`.

| WSL | PowerShell (Windows) | Función |
| --- | --- | --- |
| `npm install` | `npm.cmd install` | Instala las dependencias del proyecto. |
| `npm ci` | `npm.cmd ci` | Reinstala las dependencias según `package-lock.json`. Usar después de obtener cambios en las dependencias. |
| `npm run dev` | `npm.cmd run dev` | Inicia Vite con actualización automática al guardar. Abrir la URL que indique la terminal, normalmente `http://localhost:5173/proyecto-C00870-C15464-C25063-C27534/`. |
| `npm run build` | `npm.cmd run build` | Genera la versión compilada en `dist/`. |
| `npm start` | `npm.cmd start` | Inicia Express en el puerto 3000 para servir la aplicación. Requiere una compilación previa. |
| `npm run dev:server` | `npm.cmd run dev:server` | Inicia Express y lo reinicia cuando cambia el código del servidor. Sirve la última compilación de la interfaz. |
| `npm run preview` | `npm.cmd run preview` | Permite revisar localmente la última compilación. |
| `npm run lint` | `npm.cmd run lint` | Revisa el código con ESLint. |
| `npm run lint:css:game` | `npm.cmd run lint:css:game` | Revisa los estilos del juego en `src/styles/game.css` con Stylelint. |

## Flujo multijugador, salas, reconexión y marcadores

El juego funciona tanto en red local (varias pestañas o dispositivos conectados al
servidor Express/Socket.IO en el puerto `3000`) como en partida local:

- **Crear o unirse a una sala:** desde `Jugar`, elegir **Crear sala** o
  **Unirse a una sala** mediante código (`XXX-XXX`). El nombre ingresado se
  recuerda automáticamente en `localStorage` (`galactic-squadrons.player-name.v1`).
  El formulario espera la confirmación del servidor antes de entrar al lobby.
  Los errores aparecen en el mismo modal y conservan nombre y código para
  corregirlos. Continuar se bloquea mientras se procesa la solicitud; Cancelar
  invalida las respuestas pendientes y abandona cualquier ingreso en curso.
  Las solicitudes tienen un tiempo de espera de 5 segundos y se pueden reintentar.
- **Sala de espera (Lobby):** muestra en tiempo real los jugadores conectados
  (máximo 4 por sala), su rol (`Cazador`, `Guardián`, `Especialista`) y su estado
  (`Listo` / `En preparación`). El anfitrión puede alternar privacidad, expulsar
  jugadores e iniciar la partida cuando todo el escuadrón esté listo.
- **Reconexión:** si un jugador pierde conexión o recarga la página, conserva su
  espacio, nave, rol y puntaje durante la ventana de espera (2 minutos). Al
  recargar la pestaña se reconecta automáticamente por token de sesión, o bien
  puede volver a unirse desde el inicio con el mismo código de sala y nombre.
- **Fin de ronda y marcadores:** al completar un nivel, perder o alcanzar la
  victoria final se muestran los puntajes acumulados de la partida, el ganador y
  las opciones para regresar a la sala de espera, abrir `Marcadores` o abandonar
  la sesión. Los 5 mejores puntajes se guardan en `localStorage` bajo la clave
  `galactic-squadrons.high-scores.v1`.
- **Controles:** mover con `WASD` o flechas direccionales, mantener `Espacio` para disparar,
  activar habilidad de rol con `E` y abrir menú/pausa con `Escape`.
  Al entrar, continuar o regresar a la ventana, el tablero obtiene el foco sin
  exigir un clic adicional. Los modales y sus campos conservan su propio foco.

## Balance de combate

Los valores iniciales se concentran en `combatRules` y `getCombatConfig` de
`src/js/game/levels.js`. Son parámetros de partida para calibrar con pruebas
humanas; la lógica se comparte entre el servidor y el modo local.

| Parámetro | Nivel 1 | Nivel 2 | Nivel 3 |
| --- | --- | --- | --- |
| Intervalo del jugador | 0,2 s | 0,2 s | 0,2 s |
| Intervalo de enemigo normal | 3 s | 2,4 s | 1,8 s |
| Velocidad de bala enemiga | 180 px/s | 200 px/s | 220 px/s |
| Daño de bala enemiga | 0,5 | 0,5 | 0,5 |
| Balas por descarga del jefe | 5 | 7 | 9 |
| Patrones del jefe | 2 | 3 | 4 |
| Intervalo de descarga del jefe | 1 s | 0,85 s | 0,7 s |
| Vida del escudo | 18 | 26 | 34 |
| Vida del casco | 18 | 24 | 30 |
| Daño para interrumpir | 6 | 8 | 10 |
| Carga del rayo | 6 s | 6 s | 6 s |
| Daño del rayo al planeta | 25 | 40 | 100 |

- El disparo sostenido admite como máximo 5 balas por segundo por jugador. El
  servidor comprueba el cooldown; enviar eventos repetidos no lo acelera.
  Soltar Espacio detiene la ráfaga; perder foco, abrir el menú, morir o
  desconectarse limpia el disparo. La habilidad del Cazador conserva su daño doble.
- La habilidad del Cazador aumenta la velocidad un 25 % durante 4 s. Después
  recarga durante 8 s, de modo que hay 12 s entre activaciones.
- Las balas enemigas son magenta, viajan en línea recta y solo colisionan con
  jugadores. No dañan al planeta. Las naves normales conservan su recorrido y
  su daño al llegar al planeta. Sus disparos apuntan al lanzar, sin perseguir.
- Cada impacto de bala quita medio punto de los 5 de vida y ofrece 0,75 s de
  protección frente a otras balas. Se reutiliza el efecto visual `player_hit.png`
  y el sonido de impacto existente. Disparar balas enemigas no genera sonido.
  El Guardián protegido absorbe las balas sin perder vida.
- El jefe entra con escudo y avisa antes de su primera descarga. El nivel 1
  alterna abanico frontal y doble abanico con corredor central. El nivel 2 añade
  un barrido que cambia de dirección entre descargas. El nivel 3 añade un anillo
  giratorio. Cada patrón dura dos descargas y la rotación sigue en orden al
  recuperar el escudo; no reinicia al primer patrón. Los patrones no apuntan al
  jugador y conservan la cantidad de balas, velocidad, daño y cadencia de cada
  nivel. `bossPatterns`, `volleySpread` y `bossPatternVolleys` permiten ajustar
  la secuencia. Hay un máximo de 120 balas
  hostiles simultáneas; se eliminan al salir del tablero o tras 8 segundos.
- Al romper el escudo se limpian las balas del jefe y comienza la carga de 6 s.
  El daño al casco es permanente. Alcanzar el umbral interrumpe el rayo,
  restaura solo el escudo y deja 0,8 s de recuperación antes de los patrones.
  Si el casco llega a cero, el jefe es derrotado.
- Si no se interrumpe, el rayo aplica daño al planeta una sola vez al extenderse.
  En el nivel 3 destruye el planeta, cuyo máximo actual es 100. El rayo mantiene
  su daño a jugadores atravesados y la protección del Guardián. Después de
  disparar, el jefe recupera el escudo e inicia otro ciclo.
- Casco, escudo y umbral se multiplican por `1 + 0.5 * (jugadores - 1)` y se
  redondean hacia arriba al aparecer el jefe, con entre 1 y 4 participantes.
  No cambian si alguien muere durante esa pelea.
- Los avisos de nivel y jefe vuelven a sus posiciones sobre el tablero con
  opacidad máxima del 80 % y sin interceptar los controles. El aviso de nivel
  conserva su animación de 3 s y respeta la preferencia de movimiento reducido.
- Las barras roja y azul de vida y escudo siguen al jefe justo encima de su nave,
  sin las palabras «Vida» y «Escudo» dibujadas. Al cargar el rayo,
  aparece energía creciente en el cañón; no se muestran contadores de daño ni
  de tiempo. Los lectores de pantalla conservan los medidores y la fase del jefe.
- El nivel 2 genera 65 enemigos: 48 exploradores, 12 cazas y 5 bombarderos. Cada
  generador de exploradores crea 6 naves y conserva su intervalo anterior. Con
  pasos de simulación de 1/30 s, la última aparición pasa de unos 105,7 s a
  50,6 s. Ese tiempo no incluye eliminar a los enemigos restantes ni al jefe.
  Al reducir la cantidad de enemigos también se reducen los puntos disponibles.

### Integración y comprobaciones

`enemyBullet.js` define el movimiento y `enemyAttackSystem.js` los ataques. Ambos
se usan en `gameLoop.js` y `servidor.js`. El snapshot de red conserva `proyectiles`
para los aliados y añade `proyectilesEnemigos`; los jefes incluyen `attackPhase`,
`phaseTime`, `chargeDamage`, `interruptDamage` y la vida máxima propia del escudo.
El cliente y el servidor deben actualizarse juntos.

`partida:disparar` recibe `{ active: true }` al mantener Espacio y
`{ active: false }` al soltarlo. `{ active: false, cancel: true }` también
descarta una pulsación pendiente al perder foco o pausar. Se conserva el evento
sin datos como disparo individual, sometido al mismo cooldown.

Para probar, compilar e iniciar con `npm.cmd run build` y `npm.cmd start`.
Abrir el juego desde dos navegadores o computadoras, crear una sala y unirse
con el código. Comprobar disparo sostenido, liberación al cambiar de ventana,
impactos de medio punto, protección del Guardián y avisos al 80 % sobre el tablero.
Comprobar que los medidores sigan al jefe durante su patrulla, que la carga sea
visible en el cañón y que los patrones aceleren con cada nivel.
Verificar dos descargas por patrón, la rotación de 2/3/4 patrones según el nivel
y su continuidad después de interrumpir el rayo o de que termine de disparar.
Repetir con un código inexistente: debe permanecer en el modal con el error.
El modo local se prueba entrando directamente a `#/lobby`.

Las verificaciones de balance deben incluir 1, 2 y 4 jugadores: cadencia con
eventos repetidos, interrupción a tiempo, carga fallida, daño único al planeta,
derrota del jefe y reinicio sin balas ni entradas pendientes. Una simulación
comprueba reglas y tiempos; la dificultad percibida requiere partidas humanas.

### Sprite y referencias

`src/assets/enemies/weapons/enemy_bullet.png` es una variante generada con la
herramienta integrada imagegen, tomando `player/player_bullet.png` como referencia.
El PNG tiene transparencia y cuatro celdas de 543 × 724 px; el renderer adapta
cada celda a 40 píxeles lógicos, con radio de colisión 4. Los originales se conservan.
Prompt de la variante: «Create a red-magenta hostile sibling of the referenced
player bullet sheet, bright pale centers, crisp pixel art, four evenly spaced
animation frames in one horizontal row, equal transparent cells, centered upward
projectiles with padding, no captions, borders, background or extra objects.»

Los patrones toman como referencia las direcciones y secuencias de
[BulletML, de ABA Games](https://www.asahi-net.or.jp/~cs8k-cyu/bulletml/index_e.html).
La separación y los avisos previos siguen el criterio de legibilidad descrito
por los [desarrolladores de Luna Abyss](https://www.unrealengine.com/developer-interviews/how-unreal-engine-empowered-a-small-team-to-build-luna-abyss-beautiful-bullet-hell-prison?lang=en-US).
El audio puede esperar a Jugar o a la primera tecla según la
[política de reproducción del navegador](https://developer.chrome.com/blog/autoplay/);
el funcionamiento del teclado y la simulación no dependen de ese permiso.

## Archivos de dependencias y compilación

- `package.json` y `package-lock.json` deben mantenerse en el repositorio.
- `node_modules/` y `dist/` están incluidos en `.gitignore`.
- `node_modules/` se genera localmente mediante `npm install` o `npm ci`.
- `dist/` se genera mediante `npm run build` y contiene los archivos que sirve Express.

## Validación HTML con W3C

El procedimiento, las evidencias y los resultados de las validaciones
se encuentran en la [documentación de validación HTML](design/validation/Validation.md).
