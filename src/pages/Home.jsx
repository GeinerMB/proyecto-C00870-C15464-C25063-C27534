import { useNavigate } from "react-router";
import { useEffect, useRef, useState } from "react";

import GameModal from "../components/GameModal.jsx";
import RoomEntryModal from "../components/RoomEntryModal.jsx";
import { enterRoom, getRoomSocket, leaveRoom } from "../js/network/roomSocket.js";
import "../styles/home.css";

let nextRoomRequestId = 0;

function createRoomRequestId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  nextRoomRequestId += 1;
  return `room-${Date.now().toString(36)}-${nextRoomRequestId.toString(36)}`;
}

export default function Home() {
  const navigate = useNavigate();
  const selectionRef = useRef(null);
  const entryTriggerRef = useRef(null);
  const [entryMode, setEntryMode] = useState(null);
  const entryRef = useRef({ generation: 0, pending: false });

  useEffect(() => {
    leaveRoom();
    const tracker = entryRef.current;
    return () => {
      tracker.generation++;
      if (tracker.pending) leaveRoom();
    };
  }, []);

  function openRoomEntry(mode, event) {
    entryTriggerRef.current = event.currentTarget;
    selectionRef.current.close();
    setEntryMode(mode);
  }

  function cancelRoomEntry() {
    entryRef.current.generation++;
    entryRef.current.pending = false;
    leaveRoom();
    setEntryMode(null);
    selectionRef.current.showModal();
    entryTriggerRef.current?.focus();
  }

  async function prepareRoomRequest(roomRequest) {
    const request = ++entryRef.current.generation;
    entryRef.current.pending = true;
    const response = await enterRoom(createRoomRequestId(), roomRequest);
    if (request !== entryRef.current.generation) return { ok: false, cancelled: true };
    entryRef.current.pending = false;
    if (!response.ok || !response.sala) return response;
    const session = {
      levelId: response.sala.nivelId,
      localPlayerId: getRoomSocket().id,
      roomCode: response.sala.codigo,
      players: response.sala.plazas.filter(Boolean).map(({ id, name, role, score }) => ({ id, name, role, score })),
    };
    navigate("/lobby", { state: { session } });
    return response;
  }

  return (
    <>
      <section className="home" aria-labelledby="home-title">
        <h1 id="home-title" className="home_title">Galactic Squadrons</h1>
        
        <nav aria-label="Menú principal">
          <ul className="home_navigation">
            <li>
              <button type="button" className="home_menu_button" command="show-modal" commandfor="go-to-lobby" autoFocus>
                Jugar
              </button>
            </li>
            <li>
              <button type="button" className="home_menu_button" onClick={() => navigate("/rules")}>
                Instrucciones
              </button>
            </li>
            <li>
              <button type="button" className="home_menu_button" onClick={() => navigate("/scoreboard")}>
                Marcadores
              </button>
            </li>
            <li>
              <button type="button" className="home_menu_button" onClick={() => navigate("/settings")} disabled>
                Configuración
              </button>
            </li>
            <li>
              <button type="button" className="home_menu_button" onClick={() => navigate("/about-us")}>
                Quiénes somos
              </button>
            </li>
          </ul>
        </nav>

        <div className="home_background" aria-hidden="true">
          <span className="home_player" />
          {/* Dos enemigos independientes */}
          <span className="home_enemy_scout home_enemy_scout--one" />
          <span className="home_enemy_explosion home_enemy_explosion--one" />
          <span className="home_enemy_scout home_enemy_scout--two" />
          <span className="home_enemy_explosion home_enemy_explosion--two" />

          {/* Ataque contra el primer enemigo */}
          <span className="home_player_bullet home_player_bullet--miss-one" />
          <span className="home_player_bullet home_player_bullet--miss-two" />
          <span className="home_player_bullet home_player_bullet--hit-one" />

          {/* Ataque contra el segundo enemigo */}
          <span className="home_player_bullet home_player_bullet--miss-three" />
          <span className="home_player_bullet home_player_bullet--miss-four" />
          <span className="home_player_bullet home_player_bullet--hit-two" />
        </div>
      </section>

      <GameModal
        id="go-to-lobby"
        dialogRef={selectionRef}
        title="Comenzar partida"
        description="Selecciona una opción para continuar."
        actions={
          <>
            <button type="button" onClick={(event) => openRoomEntry("create", event)}>
              Crear sala
            </button>

            <button type="button" onClick={(event) => openRoomEntry("join", event)}>
              Unirse a una sala
            </button>

            <button type="button" command="close" commandfor="go-to-lobby">
              Cancelar
            </button>
          </>
        }
      >
        <p className="game-modal__question">
          ¿Deseas crear una sala o unirte a una ya existente?
        </p>
      </GameModal>
      {entryMode && (
        <RoomEntryModal
          key={entryMode}
          mode={entryMode}
          onContinue={prepareRoomRequest}
          onCancel={cancelRoomEntry}
        />
      )}
    </>
  );
}
