import { useLocation, useNavigate } from "react-router";
import { useEffect, useState } from "react";
import { createGameSession } from "../js/game/gameSession.js";
import { getLevelConfig } from "../js/game/levels.js";
import { planetTypes } from "../js/game/entities/planet.js";
import {
  emitWithAck,
  enterRoom,
  getCachedRoom,
  getRoomSocket,
  leaveRoom,
  syncRoomState,
} from "../js/network/roomSocket.js";

import GameModal from "../components/GameModal.jsx";
import PlayerCard from "../components/PlayerCard.jsx";
import "../styles/lobby.css";

export default function Lobby() {
  const location = useLocation();

  return (
    <LocalLobby
      key={location.key}
      locationKey={location.key}
      progress={location.state?.session}
      roomRequest={location.state?.roomRequest}
    />
  );
}

function LocalLobby({ locationKey, progress, roomRequest }) {
  const navigate = useNavigate();

  const session = progress ?? createGameSession();
  const onlineMode = Boolean(roomRequest || progress?.roomCode);

  const [role, setRole] = useState(() => {
    const current = session.players.find(({ id }) => id === session.localPlayerId);
    return current?.role ?? "cazador";
  });
  const [ready, setReady] = useState(false);

  const [roomState, setRoomState] = useState(() => (onlineMode ? getCachedRoom() : null));
  const [roomStatus, setRoomStatus] = useState(() => {
    if (!onlineMode) return "ready";
    return getCachedRoom() ? "ready" : "connecting";
  });
  const [roomMessage, setRoomMessage] = useState("");
  const [inviteNotice, setInviteNotice] = useState("");

  useEffect(() => {
    if (!onlineMode) return undefined;

    let active = true;
    const socket = getRoomSocket();

    function handleRoomState(sala) {
      if (!active) return;
      setRoomState(sala);
      setRoomStatus("ready");
      setRoomMessage("");
    }

    function handleRoomError(message) {
      if (!active) return;
      setRoomMessage(message);
    }

    function handleExpelled(payload) {
      if (!active) return;
      setRoomState(null);
      setRoomStatus("kicked");
      setRoomMessage(payload?.reason ?? "Has sido expulsado de la sala.");
    }

    function handleMatchStarted(payload) {
      if (!active) return;
      const players = (payload?.sala?.plazas ?? []).filter(Boolean).map(({ id, name, role: playerRole, score }) => ({
        id,
        name,
        role: playerRole,
        score,
      }));
      const nextSession = {
        levelId: payload.levelId,
        localPlayerId: socket.id,
        roomCode: payload.roomCode,
        players,
      };
      navigate("/game", {
        replace: true,
        state: {
          session: nextSession,
          roomCode: payload.roomCode,
          online: true,
          attemptId: payload.attemptId,
        },
      });
    }

    socket.on("sala:estado", handleRoomState);
    socket.on("sala:error", handleRoomError);
    socket.on("sala:expulsado", handleExpelled);
    socket.on("sala:partida-iniciada", handleMatchStarted);

    const requestPromise = roomRequest
      ? enterRoom(locationKey, roomRequest)
      : syncRoomState();

    requestPromise.then((response) => {
      if (!active) return;
      if (response.ok && response.sala) {
        setRoomState(response.sala);
        setRoomStatus("ready");
        setRoomMessage("");
        if (response.sala.estado === "playing") {
          const players = (response.sala.plazas ?? []).filter(Boolean).map(({ id, name, role: playerRole, score }) => ({
            id,
            name,
            role: playerRole,
            score,
          }));
          navigate("/game", {
            replace: true,
            state: {
              session: {
                levelId: response.sala.nivelId,
                localPlayerId: socket.id,
                roomCode: response.sala.codigo,
                players,
              },
              roomCode: response.sala.codigo,
              online: true,
            },
          });
        }
      } else if (!response.ok) {
        if (!getCachedRoom()) {
          setRoomStatus("error");
        }
        setRoomMessage(response.error ?? "No se pudo ingresar a la sala.");
      }
    });

    return () => {
      active = false;
      socket.off("sala:estado", handleRoomState);
      socket.off("sala:error", handleRoomError);
      socket.off("sala:expulsado", handleExpelled);
      socket.off("sala:partida-iniciada", handleMatchStarted);
    };
  }, [locationKey, navigate, onlineMode, roomRequest]);

  const socketId = onlineMode ? getRoomSocket().id : null;
  const currentPlayerId = onlineMode ? socketId : session.localPlayerId;
  const localBaseline = session.players.find(({ id }) => id === session.localPlayerId) ?? session.players[0];

  const plazas = onlineMode
    ? (roomState?.plazas ?? [null, null, null, null])
    : [{ ...localBaseline, role, ready }, null, null, null];

  const activePlayers = plazas.filter(Boolean);
  const playerCount = activePlayers.length;
  const isHost = onlineMode ? roomState?.anfitrionId === currentPlayerId : true;
  const allReady = playerCount > 0 && activePlayers.every((player) => player.ready);
  const roomConfirmed = !onlineMode || (roomStatus === "ready" && Boolean(roomState));
  const roomPending = onlineMode && !roomConfirmed;
  const roomPrivate = onlineMode ? (roomState?.privada ?? true) : true;
  const canStart = roomConfirmed && isHost && allReady;

  const level = getLevelConfig(onlineMode ? (roomState?.nivelId ?? session.levelId) : session.levelId);
  const levelId = level.id;
  const planet = planetTypes[level.planetType];
  const outcome = onlineMode ? roomState?.outcome : progress?.outcome;
  const displayScore = onlineMode
    ? (activePlayers.find(({ id }) => id === currentPlayerId)?.score ?? 0)
    : (progress?.players?.find(({ id }) => id === currentPlayerId)?.score ?? 0);

  async function handleRoleChange(nextRole) {
    if (!onlineMode) {
      setRole(nextRole);
      return;
    }

    const res = await emitWithAck("sala:rol", { role: nextRole });
    if (!res.ok) setRoomMessage(res.error);
  }

  async function handleReady() {
    if (!onlineMode) {
      setReady((wasReady) => !wasReady);
      return;
    }

    const res = await emitWithAck("sala:listo");
    if (!res.ok) setRoomMessage(res.error);
  }

  async function handleExpel(playerId) {
    const res = await emitWithAck("sala:expulsar", { playerId });
    if (!res.ok) setRoomMessage(res.error);
  }

  async function handleTogglePrivacy() {
    if (!onlineMode || !isHost) return;
    const res = await emitWithAck("sala:privacidad");
    if (!res.ok) setRoomMessage(res.error);
  }

  async function handleInvite() {
    if (!onlineMode || !roomState?.codigo) return;
    try {
      await navigator.clipboard?.writeText(roomState.codigo);
      setInviteNotice(`Código ${roomState.codigo} copiado para invitar.`);
    } catch {
      setInviteNotice(`Comparte el código ${roomState.codigo} con tu escuadrón.`);
    }
  }

  async function play() {
    if (!canStart) return;

    if (onlineMode) {
      const res = await emitWithAck("sala:iniciar");
      if (!res.ok) setRoomMessage(res.error);
      return;
    }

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

  function abandonLobby() {
    if (onlineMode) leaveRoom();
    navigate("/");
  }

  let occupancyText = "1 de 4 espacios ocupados";
  if (onlineMode) {
    if (roomStatus === "connecting") occupancyText = "Conectando con la sala...";
    else if (roomStatus === "error" || roomStatus === "kicked") occupancyText = "Sin acceso a la sala";
    else occupancyText = `${playerCount} de 4 espacios ocupados`;
  }

  let statusBanner = null;
  if (onlineMode) {
    if (roomStatus === "connecting") {
      statusBanner = {
        isError: false,
        title: roomRequest?.action === "create"
          ? "Creando sala..."
          : "Uniéndose a la sala...",
        detail: "Validando acceso con el servidor.",
      };
    } else if (roomStatus === "error" || roomStatus === "kicked") {
      statusBanner = {
        isError: true,
        title: roomStatus === "kicked" ? "Fuiste expulsado de la sala" : "No se pudo ingresar a la sala",
        detail: roomMessage,
      };
    } else if (roomMessage) {
      statusBanner = {
        isError: true,
        title: "Aviso de sala",
        detail: roomMessage,
      };
    } else if (inviteNotice) {
      statusBanner = {
        isError: false,
        title: "Invitación lista",
        detail: inviteNotice,
      };
    } else if (!allReady) {
      statusBanner = {
        isError: false,
        title: "Esperando al escuadrón",
        detail: "Todos los jugadores conectados deben marcar Listo para iniciar.",
      };
    } else if (!isHost) {
      statusBanner = {
        isError: false,
        title: "Escuadrón listo",
        detail: "Esperando a que el anfitrión inicie la partida.",
      };
    }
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
              {occupancyText}
            </p>
          </header>

          {statusBanner && (
            <div
              id="room-entry-status"
              className={`lobby-entry-status${statusBanner.isError ? " lobby-entry-status--error" : ""}`}
              role={statusBanner.isError ? "alert" : "status"}
            >
              <p><strong>{statusBanner.title}</strong></p>
              {statusBanner.detail && <p>{statusBanner.detail}</p>}
              {(roomStatus === "error" || roomStatus === "kicked") && (
                <button
                  type="button"
                  className="player-card-button"
                  onClick={abandonLobby}
                >
                  Volver al inicio
                </button>
              )}
            </div>
          )}

          <ul id="players-list" className="players-list" aria-label="squad-players">
            {plazas.map((slotPlayer, index) => (
              slotPlayer ? (
                <PlayerCard
                  key={slotPlayer.id}
                  player={slotPlayer}
                  isCurrentPlayer={slotPlayer.id === currentPlayerId}
                  canExpel={onlineMode && isHost && slotPlayer.id !== currentPlayerId}
                  onRoleChange={handleRoleChange}
                  onReady={handleReady}
                  onControls={() => navigate("/rules")}
                  onExpel={handleExpel}
                  leaveModalId="leave-from-lobby"
                />
              ) : (
                <li key={`empty-${index}`}>
                  <article className="player-card player-card-empty">
                    <p>Espacio libre</p>
                    <button
                      type="button"
                      className="player-card-button player-card-button-invite"
                      onClick={handleInvite}
                      disabled={!onlineMode || !roomState?.codigo}
                    >
                      Invitar
                    </button>
                  </article>
                </li>
              )
            ))}
          </ul>

          <footer className="lobby-room_footer">
            <dl className="lobby-room_details">
              <div className="lobby-room_detail">
                <dt>Sala:</dt>
                <dd>{onlineMode ? (roomState?.id ?? "Por confirmar") : "GS-001"}</dd>
              </div>

              <div className="lobby-room_detail">
                <dt>{roomRequest?.action === "join" && !roomState ? "Código solicitado:" : "Código:"}</dt>
                <dd>
                  {onlineMode
                    ? (roomState?.codigo ?? roomRequest?.roomCode ?? "Pendiente de creación")
                    : "ABC-123"}
                </dd>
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

          {outcome && (
            <p role="status">
              {outcome === "victory"
                ? "¡Misión completada! Puedes comenzar una nueva partida."
                : outcome === "defeat"
                  ? `Reintentarás el nivel ${levelId} con el puntaje que tenías al comenzarlo.`
                  : `Continúa al nivel ${levelId} con tu puntaje acumulado.`}
              {" "}Puntos: {displayScore}.
            </p>
          )}

          <div className="lobby-mission-actions">
            <button
              type="button"
              className="lobby-mission-button lobby-mission-privacy"
              data-private={roomPrivate}
              onClick={handleTogglePrivacy}
              disabled={!onlineMode || !isHost || roomPending}
            >
              <span className="privacy-icon" aria-hidden="true"></span>
              <span>{roomPrivate ? "Privada" : "Pública"}</span>
            </button>

            <button
              type="button"
              className="lobby-mission-button lobby-mission-play"
              onClick={play}
              disabled={!canStart}
              aria-describedby={statusBanner ? "room-entry-status" : undefined}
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
            <button type="button" onClick={abandonLobby}>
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
