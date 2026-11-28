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
- [Flujo de juego y marcadores locales](#flujo-de-juego-y-marcadores-locales)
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
   al camino base del proyecto y entrega los archivos de `dist/`. Para detenerlo,
   presionar `Ctrl + C` en la terminal.

Durante el desarrollo de la interfaz, utilizar Vite como alternativa:

```bash
npm run dev
```

Abrir la URL indicada por la terminal. Vite actualiza la interfaz al guardar
cambios; este comando no inicia Express y no requiere una compilación previa.
Para detenerlo, presionar `Ctrl + C`.

Express sirve la última compilación disponible: después de modificar la interfaz,
ejecutar nuevamente `npm run build` y recargar el navegador para ver los cambios
desde el puerto 3000. El servidor básico ya está implementado; la sincronización
multijugador corresponde a una entrega posterior.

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

## Flujo de juego y marcadores locales

Esta entrega ejecuta una partida local con un jugador. Los otros jugadores del
lobby son ejemplos; no participan en el combate ni aparecen en los resultados.
El servidor Express sirve la interfaz; la sincronización multijugador queda pendiente.

- **Pausa:** presionar Escape o el botón Pausar abre un modal con Continuar y
  Abandonar. Durante la pausa se detienen enemigos, proyectiles, habilidades y
  entradas del teclado. Continuar o Escape reanuda; Abandonar vuelve al inicio.
- **Fin de nivel:** derrotar al jefe muestra el puntaje acumulado. Continuar
  lleva al lobby; Jugar inicia el nivel siguiente con los puntos conservados.
- **Derrota:** perder la nave o el planeta muestra los resultados y registra el
  puntaje alcanzado. Reintentar vuelve al lobby y Jugar repite el mismo nivel
  recuperando los puntos que había al comenzarlo, para no duplicarlos.
- **Inicio de nivel:** la nave y el planeta recuperan toda su vida. También se
  reinician posición, enemigos, proyectiles y habilidades.
- **Victoria final:** completar el nivel 3 muestra el modal final y registra los
  puntos acumulados. Volver al lobby prepara una partida nueva desde el nivel 1
  con cero puntos; Abandonar vuelve al inicio.
- **Marcadores:** se muestran los 5 mejores resultados individuales, de mayor a
  menor, con nombres repetidos permitidos. Los empates conservan el orden de
  registro. No se registran pausas, abandonos ni cierres intermedios de nivel.
  Cada intento terminado se registra una sola vez.

Los resultados se guardan bajo `galactic-squadrons.high-scores.v1` en LocalStorage,
por navegador y origen. Si los datos son inválidos, se omiten. Si el navegador no
permite guardar, el juego sigue funcionando y muestra un aviso; los resultados
solo quedan disponibles temporalmente mientras la página permanezca abierta.
El progreso viaja entre juego y lobby en el estado de navegación; no se guarda
como una partida persistente en LocalStorage.

Desde Jugar, entrar al lobby y comenzar. El tablero usa WASD o flechas para
moverse, Espacio para disparar y E para activar la habilidad.

Verificar pausa con botón y Escape, continuación por el lobby, reintento con
puntaje restaurado, abandono y victoria al completar el tercer nivel. Tras una
derrota o victoria, abrir Marcadores y recargar para comprobar la persistencia.
Para comprobar el estado vacío, eliminar únicamente la clave indicada desde las
herramientas de desarrollo del navegador y recargar Marcadores.

## Archivos de dependencias y compilación

- `package.json` y `package-lock.json` deben mantenerse en el repositorio.
- `node_modules/` y `dist/` están incluidos en `.gitignore`.
- `node_modules/` se genera localmente mediante `npm install` o `npm ci`.
- `dist/` se genera mediante `npm run build` y contiene los archivos que sirve Express.

## Validación HTML con W3C

El procedimiento, las evidencias y los resultados de las validaciones
se encuentran en la [documentación de validación HTML](design/validation/Validation.md).
