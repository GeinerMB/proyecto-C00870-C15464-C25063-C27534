import { useLocation, useNavigate } from "react-router";
import { useState } from "react";
import { createGameSession } from "../js/game/gameSession.js";
import { getLevelConfig } from "../js/game/levels.js";
import { planetTypes } from "../js/game/entities/planet.js";

import GameModal from "../components/GameModal.jsx";
import PlayerCard from "../components/PlayerCard.jsx";
import "../styles/lobby.css";

// const initialPlayers = [
//   {
//     id: "player-1",
//     name: "Jugador 1",
//     role: "cazador",
//     ready: false,
//   },
//   {
//     id: "player-2",
//     name: "Jugador 2",
//     role: "cazador",
//     ready: true,
//   },
//   {
//     id: "player-3",
//     name: "Jugador 3",
//     role: "guardian",
//     ready: false,
//   },
// ];

export default function Lobby() {
  const location = useLocation();

  return (
    <LocalLobby
      key={location.key}
      progress={location.state?.session}
      roomRequest={location.state?.roomRequest}
    />
  );
}

function LocalLobby({ progress, roomRequest }) {
  const navigate = useNavigate();

  const session = progress ?? createGameSession();
  const currentPlayerId = session.localPlayerId;
  const currentPlayer = session.players.find(({ id }) => id === currentPlayerId);

  const [role, setRole] = useState(currentPlayer.role);
  const [ready, setReady] = useState(false);
  // The room service must confirm admission before a request can start a match.
  const roomPending = Boolean(roomRequest);

  const level = getLevelConfig(session.levelId);
  const levelId = level.id;
  const planet = planetTypes[level.planetType];

  function play() {
    if (!ready || roomPending) return;

    const nextSession = {
      ...session,
      players: session.players.map((player) =>
        player.id === currentPlayerId ? { ...player, role } : player
      ),
    };

    navigate("/game", {
      replace: true,
      state: { session: nextSession, attemptId: crypto.randomUUID() },
    });
  }
  
  return (
    <>
      <div className={roomPending ? "lobby lobby-entry-pending" : "lobby"}>
        <section id="lobby-room" className="lobby-room" aria-labelledby="lobby-room-title">
          <header className="lobby-room_header">
            <h1 id="lobby-room-title" className="lobby-room_title">
              Prepara tu escuadrón
            </h1>
            <p id="lobby-room_occupancy" className="lobby-room_occupancy">
              {roomPending ? "Acceso a la sala pendiente" : "1 jugador"}
            </p>
          </header>

          {roomPending && (
            <div id="room-entry-status" className="lobby-entry-status" role="status">
              <p>
                <strong>
                  {roomRequest.action === "create"
                    ? "Solicitud de creación preparada."
                    : "Solicitud de ingreso preparada."}
                </strong>
              </p>
              <p>El acceso a salas aún no está disponible. Tus datos están preparados para la conexión.</p>
            </div>
          )}

          <ul id="players-list" className="players-list" aria-label="squad-players">
            <PlayerCard
              player={{ ...currentPlayer, role, ready }}
              isCurrentPlayer
              onRoleChange={setRole}
              onReady={() => setReady((wasReady) => !wasReady)}
              onControls={() => navigate("/rules")}
              leaveModalId="leave-from-lobby"
            />

            {[2, 3, 4].map((slot) => (
              <li key={slot}>
                <article className="player-card player-card-empty">
                  <p>Espacio libre</p>
                  <button
                    type="button"
                    className="player-card-button player-card-button-invite"
                  >
                    Invitar
                  </button>
                </article>
              </li>
            ))}
          </ul>

          <footer className="lobby-room_footer">
            <dl className="lobby-room_details">
              <div className="lobby-room_detail">
                <dt>Sala:</dt>
                <dd>{roomPending ? "Por confirmar" : "GS-001"}</dd>
              </div>

              <div className="lobby-room_detail">
                <dt>{roomRequest?.action === "join" ? "Código solicitado:" : "Código:"}</dt>
                <dd>{roomPending ? roomRequest.roomCode ?? "Pendiente de creación" : "ABC-123"}</dd>
              </div>
            </dl>
          </footer>       
        </section>

        <section id="lobby-mission" className="lobby-mission" aria-labelledby="lobby-mission-title">
          <header className="lobby-mission_header">
            <h2 id="lobby-mission-title" className="lobby-mission_title">
              Misión · Nivel {levelId}
            </h2>
          </header>

          <figure className="lobby-mission-preview">
            <span
              className="lobby-mission-planet"
              role="img"
              aria-label={`Planeta ${planet.name}`}
              style={{ "--mission-planet-sprite": `url(${planet.spriteUrl})` }}
            />
          </figure>

          <dl className="lobby-mission-details">
            <dt>Planeta:</dt>
            <dd>{planet.name}</dd>

            <dt>Dificultad:</dt>
            <dd>{level.difficulty}</dd>
          </dl>

          {progress?.outcome && (
            <p role="status">
              {progress.outcome === "victory"
                ? "¡Misión completada! Puedes comenzar una nueva partida."
                : progress.outcome === "defeat"
                  ? `Reintentarás el nivel ${levelId} con el puntaje que tenías al comenzarlo.`
                  : `Continúa al nivel ${levelId} con tu puntaje acumulado.`}
              {" "}Puntos: {progress.players.find(({ id }) => id === currentPlayerId)?.score ?? 0}.
            </p>
          )}

          <div className="lobby-mission-actions">
            <button type="button" className="lobby-mission-button lobby-mission-privacy">
              <span className="privacy-icon" aria-hidden="true"></span>
              <span>Privada</span>
            </button>  

            <button
              type="button"
              className="lobby-mission-button lobby-mission-play"
              onClick={play}
              disabled={!ready || roomPending}
              aria-describedby={roomPending ? "room-entry-status" : undefined}
            >
              Jugar
            </button>  
          </div>        
        </section>
      </div>
      

      <GameModal
        id="leave-from-lobby"
        title="¿Abandonar la partida?"
        description="¿Seguro que deseas abandonar la partida y volver al inicio?"
        actions={
          <>
            <button type="button" onClick={() => navigate("/")}>
              Abandonar
            </button>

            <button type="button" command="close" commandfor="leave-from-lobby">
              Cancelar
            </button>
          </>
        }
      />
    </>
  );
}
