import { io } from "socket.io-client";

import { useLocation, useNavigate } from "react-router";
import { useEffect, useRef, useState } from "react";
import { createGameState, getHudSnapshot } from "../js/game/gameState.js";
import { roles } from "../js/game/roles.js";
import { getLobbySession } from "../js/game/gameSession.js";
import { saveHighScores } from "../js/game/highScores.js";
import { createRenderer } from "../js/game/systems/renderSystem.js";
import { createInput } from "../js/game/systems/inputSystem.js";
import { startGame } from "../js/game/gameLoop.js";
import { createAudioSystem } from "../js/game/systems/audioSystem.js";
import { getBossBeamAudioTime, shieldTypes } from "../js/game/entities/enemies.js";
import { combatRules, getLevelConfig } from "../js/game/levels.js";
import { getAbilityPercent } from "../js/game/systems/abilitySystem.js";
import { planetTypes } from "../js/game/entities/planet.js";
import { emitWithAck, getRoomSocket, leaveRoom, reconnectSavedRoom } from "../js/network/roomSocket.js";
import GameModal from "../components/GameModal.jsx";

import fighterShip from "../assets/player/fighter_ship.svg";
import shieldShip from "../assets/player/shield_ship.svg";
import medicShip from "../assets/player/medic_ship.svg";
import healthIcon from "../assets/ui/icons/status_health.png";
import energyIcon from "../assets/ui/icons/status_energy.png";
import "../styles/game.css";

const squad = [
  { id: "one", number: 1, role: "Cazador", ship: fighterShip },
  { id: "two", number: 2, role: "Guardián", ship: shieldShip },
  { id: "three", number: 3, role: "Especialista", ship: medicShip },
  { id: "four", number: 4, role: "Cazador", ship: fighterShip },
];

function ResourceMeter({ label, value, maxValue = 100, variant, icon }) {
  const safeMaxValue = Math.max(0, maxValue);
  const safeValue = Math.max(0, Math.min(value, safeMaxValue));
  const percentage = safeMaxValue > 0 ? (safeValue / safeMaxValue) * 100 : 0;

  return (
    <div className={`game-meter game-meter-${variant}`}>
      <img src={icon} alt="" width="20" height="20" />
      <span
        className="game-meter-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMaxValue}
        aria-valuenow={safeValue}
        aria-valuetext={`${safeValue} de ${safeMaxValue}`}
      >
        <span className="game-meter-fill" style={{ width: `${percentage}%` }} />
      </span>
    </div>
  );
}

function PlayerCard({ slot, player }) {
  const selectedRole = player ? roles[player.role] : null;
  const ship = selectedRole?.ship ?? slot.ship;
  const roleLabel = selectedRole?.label ?? slot.role;
  const statusClass = !player
    ? "game-player-inactive"
    : player.hp > 0
      ? "game-player-active"
      : "game-player-eliminated";

  return (
    <article className={`game-player ${statusClass}`} aria-labelledby={`game-player-${slot.number}-title`}>
      <header className="game-player-header">
        <h3 id={`game-player-${slot.number}-title`}>
          {player?.name ?? `Jugador ${slot.number}`}
          {player?.esMiNave && " (tú)"}
        </h3>
        <p className="game-player-score">
          <span className="game-visually-hidden">Puntos: </span>
          {player?.score ?? "—"}
        </p>
      </header>
      <div className="game-player-body">
        <img
          className="game-player-ship"
          src={ship}
          alt={`Nave del rol ${roleLabel}`}
          width="48"
          height="48"
        />
        <div className="game-player-resources">
          {player && player.hp > 0 ? (
            <>
              <ResourceMeter
                label={`Vida de ${player.name}`}
                value={player.hp}
                maxValue={player.maxHp}
                variant="health"
                icon={healthIcon}
              />
              {Number.isFinite(player.abilityPercent) && (
                <ResourceMeter
                  label={`Carga de la habilidad de ${player.name}`}
                  value={player.abilityPercent}
                  variant="energy"
                  icon={energyIcon}
                />
              )}
            </>
          ) : (
            <span className="game-player-status">{player ? "Eliminado" : "Inactivo"}</span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Game() {
  const location = useLocation();

  return (
    <LocalGame
      key={location.key}
      setup={location.state?.player}
      progress={location.state?.session}
      attemptId={location.state?.attemptId}
      roomCode={location.state?.roomCode}
      testRole={new URLSearchParams(location.search).get("rol")}
    />
  );
}

function LocalGame({ setup, progress, attemptId, roomCode, testRole }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const plazasRef = useRef([]);
  const proyectilesRef = useRef([]);
  const enemyBulletsRef = useRef([]);
  const enemigosRef = useRef([]);
  const botiquinesRef = useRef([]);
  const dialogRef = useRef(null);
  const controllerRef = useRef(null);
  const networkInputRef = useRef(null);
  const socketRef = useRef(null);
  const audioRef = useRef(null);
  const savedRef = useRef(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [gameState] = useState(() => createGameState(setup, progress, attemptId));
  const [hud, setHud] = useState(() => getHudSnapshot(gameState));

  const [plazasEnRed, setPlazasEnRed] = useState([]);
  const [errorDeRed, setErrorDeRed] = useState("");
  const [networkHostId, setNetworkHostId] = useState(null);
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);

  const modoSala = Boolean(roomCode);
  const partidaDirecta = !progress && !modoSala;
  const enRed = modoSala || partidaDirecta;

  useEffect(() => {
    if (!enRed) return undefined;

    const socket = modoSala
      ? getRoomSocket()
      : io("/partida", { autoConnect: false, auth: { rol: testRole } });
    const audio = createAudioSystem();
    socketRef.current = socket;
    audioRef.current = audio;

    function handleSound(sonido) {
      const sonidos = {
        disparo: audio.playPlayerShot,
        impacto: audio.playPlayerHit,
        enemigo: audio.playEnemyDeath,
        "explosion-jugador": audio.playPlayerExplosion,
        "explosion-planeta": audio.playPlanetExplosion,
        "jefe-aparece": audio.playBossAppearance,
        "jefe-muerte": audio.playBossDeath,
        victoria: audio.playVictory,
        "habilidad-activar": audio.playGuardianHunterAbility,
        "habilidad-fin": audio.playGuardianHunterAbilityEnd,
        "habilidad-lista": audio.playAbilityCharged,
        "habilidad-especialista": audio.playSpecialistAbility,
        curacion: audio.playMedkitHeal,
      };
      sonidos[sonido]?.();
    }

    function handleSquad(plazas) {
      plazasRef.current = plazas;
      setErrorDeRed("");
      setPlazasEnRed(plazas.map((nave) => {
        if (!nave) return null;
        return { ...nave, abilityPercent: getAbilityPercent(nave), esMiNave: nave.id === socket.id };
      }));
    }

    const controles = createInput(canvasRef.current, undefined, {
      onMovementChange(movimiento) {
        if (socket.connected) {
          socket.emit("partida:mover", movimiento);
        }
      },
      onFireChange(active, cancel = false) {
        if (socket.connected) socket.emit("partida:disparar", { active, cancel });
      },
      onAbility() {
        if (socket.connected) socket.emit("partida:habilidad");
      },
      onEscape() {
        if (gameState.phase === "playing") {
          setNetworkMenuOpen((open) => !open);
        }
      },
    });
    networkInputRef.current = controles;

    function handleState({
      plazas,
      proyectiles,
      proyectilesEnemigos = [],
      enemigos,
      botiquines,
      planeta,
      fase,
      motivo,
      intentoId,
      nivelId,
      jefeEnCamino,
      anfitrionId,
    }) {
      plazasRef.current = plazas;
      proyectilesRef.current = proyectiles;
      enemyBulletsRef.current = proyectilesEnemigos;
      enemigosRef.current = enemigos;
      botiquinesRef.current = botiquines;
      setNetworkHostId(anfitrionId ?? null);
      setPlazasEnRed(plazas.map((nave) => nave && ({
        ...nave,
        abilityPercent: getAbilityPercent(nave),
        esMiNave: nave.id === socket.id,
      })));
      gameState.planet.hp = planeta.hp;
      gameState.planet.type = planeta.type;
      gameState.phase = fase;
      const jefe = enemigos.find((enemigo) => enemigo.isBoss);
      audio.syncBossBeam(fase === "playing" ? getBossBeamAudioTime(jefe) : null);
      if (gameState.attemptId !== intentoId) {
        gameState.attemptId = intentoId;
        savedRef.current = false;
      }
      if (fase !== "playing") {
        setNetworkMenuOpen(false);
      }
      setHud((anterior) => {
        const boss = jefe ? {
          type: jefe.type,
          hp: jefe.hp,
          maxHp: jefe.maxHp,
          attackPhase: jefe.attackPhase,
          phaseTime: jefe.phaseTime,
          chargeDamage: jefe.chargeDamage,
          interruptDamage: jefe.interruptDamage,
          shield: jefe.shield ? { ...jefe.shield, maxHp: jefe.shield.maxHp ?? shieldTypes[jefe.shield.type].maxHp } : null,
        } : null;
        if (anterior.planet.hp === planeta.hp && anterior.phase === fase &&
            anterior.levelId === nivelId && anterior.bossIncoming === jefeEnCamino &&
            anterior.boss?.hp === boss?.hp && anterior.boss?.shield?.hp === boss?.shield?.hp &&
            anterior.boss?.shield?.phase === boss?.shield?.phase &&
            anterior.boss?.attackPhase === boss?.attackPhase &&
            anterior.boss?.chargeDamage === boss?.chargeDamage &&
            (boss?.attackPhase !== "charging" || Math.floor(anterior.boss?.phaseTime * 10) === Math.floor(boss.phaseTime * 10)) &&
            anterior.players.length === plazas.filter(Boolean).length) {
          return anterior;
        }
        const level = getLevelConfig(nivelId);
        return {
          ...anterior,
          phase: fase,
          endReason: motivo,
          players: plazas.filter(Boolean),
          levelId: nivelId,
          levelName: level.name,
          difficulty: level.difficulty,
          bossIncoming: jefeEnCamino,
          boss,
          planet: {
            ...anterior.planet,
            type: planeta.type,
            name: planetTypes[planeta.type].name,
            hp: planeta.hp,
          },
        };
      });
    }

    function handleBackToLobby(sala) {
      const nextSession = {
        levelId: sala.nivelId,
        localPlayerId: socket.id,
        roomCode: sala.codigo,
        outcome: sala.outcome,
        players: sala.plazas.filter(Boolean).map(({ id, name, role, score }) => ({
          id,
          name,
          role,
          score,
        })),
      };
      navigate("/lobby", { replace: true, state: { session: nextSession } });
    }

    function handleExpelled(payload) {
      setErrorDeRed(payload?.reason ?? "Has sido expulsado de la sala.");
      navigate("/");
    }

    function handleConnectError() {
      setErrorDeRed("No se pudo conectar con el servidor de la partida.");
    }

    function handleDisconnect() {
      audio.syncBossBeam(null);
      plazasRef.current = [];
      proyectilesRef.current = [];
      enemyBulletsRef.current = [];
      enemigosRef.current = [];
      botiquinesRef.current = [];
      setPlazasEnRed([]);
      if (modoSala) {
        setErrorDeRed("Se perdió la conexión con la sala.");
      }
    }

    socket.on("partida:sonido", handleSound);
    socket.on("partida:escuadron", handleSquad);
    socket.on("partida:estado", handleState);
    socket.on("partida:error", setErrorDeRed);
    socket.on("sala:error", setErrorDeRed);
    socket.on("sala:en-lobby", handleBackToLobby);
    socket.on("sala:expulsado", handleExpelled);
    socket.on("connect_error", handleConnectError);
    socket.on("disconnect", handleDisconnect);

    if (modoSala) {
      if (socket.connected) {
        socket.emit("partida:sincronizar");
      } else {
        reconnectSavedRoom().then((response) => {
          if (!response.ok) {
            setErrorDeRed(response.error ?? "No hay conexión activa con la sala.");
            return;
          }
          if (response.sala?.estado === "lobby") {
            handleBackToLobby(response.sala);
          } else {
            socket.emit("partida:sincronizar");
          }
        });
      }
    } else {
      socket.connect();
    }

    return () => {
      controles.dispose();
      networkInputRef.current = null;
      socket.off("partida:sonido", handleSound);
      socket.off("partida:escuadron", handleSquad);
      socket.off("partida:estado", handleState);
      socket.off("partida:error", setErrorDeRed);
      socket.off("sala:error", setErrorDeRed);
      socket.off("sala:en-lobby", handleBackToLobby);
      socket.off("sala:expulsado", handleExpelled);
      socket.off("connect_error", handleConnectError);
      socket.off("disconnect", handleDisconnect);
      if (!modoSala) {
        socket.disconnect();
      }
      audio.dispose();
      socketRef.current = null;
      audioRef.current = null;
    };
  }, [enRed, gameState, modoSala, navigate, testRole]);

  useEffect(() => {
    if (!enRed) return;
    const enabled = !networkMenuOpen && hud.phase === "playing";
    networkInputRef.current?.setEnabled(enabled);
    if (enabled && !document.hidden && !dialogRef.current?.open) canvasRef.current?.focus({ preventScroll: true });
  }, [enRed, networkMenuOpen, hud.phase, hud.levelId]);

  useEffect(() => {
    function focusBoard() {
      if (!document.hidden && gameState.phase === "playing" && !dialogRef.current?.open) {
        canvasRef.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("focus", focusBoard);
    document.addEventListener("visibilitychange", focusBoard);
    focusBoard();
    return () => {
      window.removeEventListener("focus", focusBoard);
      document.removeEventListener("visibilitychange", focusBoard);
    };
  }, [gameState]);

  const activePlayer = hud.players.find(({ id }) => id === gameState.localPlayerId);
  const isNetworkHost = !modoSala || networkHostId === socketRef.current?.id;
  const effectivePhase = enRed && networkMenuOpen && hud.phase === "playing"
    ? "paused"
    : hud.phase;

  const defeatReason = hud.endReason === "planet-destroyed"
    ? `El planeta ${hud.planet.name} se quedó sin puntos de vida.`
    : enRed
      ? "Todas las naves del escuadrón fueron eliminadas."
      : `La nave de ${activePlayer?.name ?? "tu jugador"} se quedó sin puntos de vida.`;
  const paused = effectivePhase === "paused";
  const title = {
    paused: "Partida en pausa",
    "level-complete": `¡Nivel ${hud.levelId} completado!`,
    defeat: "¡Perdiste!",
    victory: "¡Victoria final!",
  }[effectivePhase];
  const description = {
    paused: enRed
      ? "Continúa en la partida o abandona la sala para volver al inicio."
      : "Continúa la partida o abandona para volver al inicio.",
    "level-complete": partidaDirecta
      ? "El escuadrón puede continuar al siguiente nivel."
      : "Regresa al lobby para preparar el siguiente nivel.",
    defeat: defeatReason,
    victory: `Completaste los ${hud.totalLevels} niveles y salvaste los planetas.`,
  }[effectivePhase];
  const continueLabel = effectivePhase === "defeat"
    ? "Reintentar"
    : effectivePhase === "victory"
      ? (partidaDirecta ? "Salir" : "Volver al lobby")
      : "Continuar";

  async function continueGame() {
    if (enRed && networkMenuOpen && hud.phase === "playing") {
      setNetworkMenuOpen(false);
      canvasRef.current?.focus();
      return;
    }

    if (modoSala) {
      const res = await emitWithAck("sala:volver-lobby");
      if (!res.ok) setErrorDeRed(res.error);
      return;
    }

    if (partidaDirecta && hud.phase === "defeat") {
      socketRef.current?.emit("partida:reintentar");
      return;
    }
    if (partidaDirecta && hud.phase === "level-complete") {
      socketRef.current?.emit("partida:continuar");
      return;
    }
    if (partidaDirecta && hud.phase === "victory") {
      navigate("/");
      return;
    }
    if (gameState.phase === "paused") {
      controllerRef.current?.resume();
    } else {
      const session = getLobbySession(gameState);
      if (session) navigate("/lobby", { replace: true, state: { session } });
    }
  }

  const sortedPlayers = [...hud.players].sort((a, b) => b.score - a.score);
  const topScorer = sortedPlayers[0];
  const winnerSummary = effectivePhase === "victory" && topScorer && sortedPlayers.length > 1
    ? `Mejor puntaje del escuadrón: ${topScorer.name} (${topScorer.score} pts).`
    : null;

  function viewScoreboard() {
    if (modoSala) leaveRoom();
    navigate("/scoreboard");
  }

  function abandonMatch() {
    if (modoSala) leaveRoom();
    navigate("/");
  }

  useEffect(() => {
    const canvas = canvasRef.current;

    if (enRed) {
      const context = canvas.getContext("2d");
      if (!context) return undefined;

      const renderer = createRenderer(context, roles.cazador.ship, gameState.planet);
      let frameId;

      function dibujar() {
        renderer.renderSquad(plazasRef.current, proyectilesRef.current, enemigosRef.current, botiquinesRef.current, enemyBulletsRef.current);
        frameId = requestAnimationFrame(dibujar);
      }

      dibujar();
      return () => cancelAnimationFrame(frameId);
    }

    const controller = startGame(canvas, gameState, setHud);
    controllerRef.current = controller;

    return () => {
      controller.stop();
      controllerRef.current = null;
    };
  }, [enRed, gameState, hud.levelId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (effectivePhase !== "playing" && !dialog.open) {
      dialog.showModal();
      if (hud.phase === "defeat") {
        if (enRed) audioRef.current?.playGameOverVoice();
        else controllerRef.current?.playGameOverVoice();
      }
    } else if (effectivePhase === "playing" && dialog.open) {
      dialog.close();
      canvasRef.current?.focus();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, [effectivePhase, enRed, hud.phase]);

  useEffect(() => {
    if (["defeat", "victory"].includes(hud.phase) && !savedRef.current) {
      savedRef.current = true;
      setStorageFailed(!saveHighScores(gameState.attemptId, hud.phase, hud.players));
    }
  }, [gameState.attemptId, hud.phase, hud.players]);

  return (
    <section id="game" className="game" aria-labelledby="game-title">
      <h1 id="game-title" className="game-visually-hidden">Defiende {hud.planet.name}</h1>
      <header className="game-status-bar" aria-label="Misión y estado del jefe">
        <strong>Nivel {hud.levelId} · {hud.planet.name}</strong>
        {hud.bossIncoming && !hud.boss && <span className="game-boss-warning" role="status">¡Jefe en camino!</span>}
        {hud.boss && (
          <div className="game-boss-status" aria-label="Estado del jefe">
            <ResourceMeter label="Vida del jefe" value={hud.boss.hp} maxValue={hud.boss.maxHp} variant="boss" icon={healthIcon} />
            <ResourceMeter label="Escudo del jefe" value={hud.boss.shield?.hp ?? 0} maxValue={hud.boss.shield?.maxHp ?? 1} variant="energy" icon={energyIcon} />
            <span role="status">
              {hud.boss.attackPhase === "charging" ? "¡Interrumpe el rayo!"
                : hud.boss.attackPhase === "firing" ? "¡Rayo activo!"
                  : hud.boss.attackPhase === "recovering" ? "Recargando escudo" : "¡Jefe en combate!"}
            </span>
            {hud.boss.attackPhase === "charging" && (
              <span className="game-boss-charge" aria-live="off">
                {Math.max(0, combatRules.bossChargeSeconds - hud.boss.phaseTime).toFixed(1)} s · Daño: {hud.boss.chargeDamage}/{hud.boss.interruptDamage}
              </span>
            )}
          </div>
        )}
      </header>
      <div className="game-board-area">
        <section className={enRed ? "game-board game-board-network" : "game-board"} aria-labelledby="game-board-title">
          <h2 id="game-board-title" className="game-visually-hidden">Zona de juego</h2>
          <p id="game-board-description" className="game-visually-hidden">
            Nivel {hud.levelId}: protege el planeta {hud.planet.name} de las naves enemigas.
          </p>
          <button
            type="button"
            className="game-menu"
            aria-haspopup="dialog"
            aria-controls="game-status-modal"
            onClick={() => {
              if (enRed) setNetworkMenuOpen(true);
              else controllerRef.current?.pause();
            }}
            disabled={effectivePhase !== "playing"}
          >
            <span aria-hidden="true">☰</span> Pausar
          </button>

          <div className="game-planet">
            <div className="game-planet-health">
              <span className="game-planet-name">{hud.planet.name}</span>
              <ResourceMeter
                label={`Vida del planeta ${hud.planet.name}`}
                value={hud.planet.hp}
                maxValue={hud.planet.maxHp}
                variant="health"
                icon={healthIcon}
              />
            </div>
          </div>
          <canvas
            ref={canvasRef}
            id="game-board"
            className={enRed ? "game-board-online" : undefined}
            width="1280"
            height="720"
            tabIndex={0}
            aria-labelledby="game-board-title"
            aria-describedby="game-board-description"
          >
            <p>
              Enfoca el tablero y usa WASD o las flechas para mover tu nave
            </p>
          </canvas>
        </section>
      </div>

      <section className="game-squad" aria-labelledby="game-squad-title">
        <h2 id="game-squad-title" className="game-visually-hidden">Estado del escuadrón</h2>
        {errorDeRed && <p role="alert">{errorDeRed}</p>}
        <ul className="game-squad-list" aria-label="Jugadores del escuadrón">
          {squad.map((slot, index) => {
            const player = enRed ? plazasEnRed[index] : hud.players[index];

            return (
              <li key={slot.id}>
                <PlayerCard slot={slot} player={player} />
              </li>
            );
          })}
        </ul>
      </section>
      <GameModal
        id="game-status-modal"
        className={`game-modal-${effectivePhase}`}
        dialogRef={dialogRef}
        onCancel={(event) => {
          event.preventDefault();
          if (gameState.phase === "paused") controllerRef.current?.resume();
          else if (enRed && networkMenuOpen) setNetworkMenuOpen(false);
        }}
        title={title}
        description={description}
        actions={
          <>
            <button
              type="button"
              onClick={continueGame}
              disabled={modoSala && !paused && !isNetworkHost}
            >
              {modoSala && !paused && !isNetworkHost
                ? "Esperando al anfitrión..."
                : continueLabel}
            </button>
            {["defeat", "victory"].includes(effectivePhase) && (
              <button type="button" onClick={viewScoreboard}>
                Ver marcadores
              </button>
            )}
            <button type="button" onClick={abandonMatch}>
              Abandonar
            </button>
          </>
        }
      >
        {!paused && (
          <>
            <span className={effectivePhase === "defeat" ? "game-defeat-icon" : "game-victory-icon"} aria-hidden="true">
              {effectivePhase === "defeat" ? "×" : "✓"}
            </span>
            {winnerSummary && <p>{winnerSummary}</p>}
            <table className="game-results">
              <caption>Puntajes acumulados de la partida</caption>
              <thead>
                <tr>
                  <th scope="col">Jugador</th>
                  <th scope="col">Puntos</th>
                </tr>
              </thead>
              <tbody>
                {sortedPlayers.map((player) => (
                  <tr key={player.id}>
                    <th scope="row">{player.name}</th>
                    <td>{player.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {storageFailed && <p role="status">No se pudo guardar el resultado en este navegador.</p>}
          </>
        )}
      </GameModal>
    </section>
  );
}
