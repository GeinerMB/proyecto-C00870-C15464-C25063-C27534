import { useNavigate } from "react-router";
import { useEffect, useRef, useState } from "react";

import GameModal from "../components/GameModal.jsx";
import RoomEntryModal from "../components/RoomEntryModal.jsx";
import { createGameSession } from "../js/game/gameSession.js";
import { leaveRoom } from "../js/network/roomSocket.js";
import "../styles/home.css";

export default function Home() {
  const navigate = useNavigate();
  const selectionRef = useRef(null);
  const entryTriggerRef = useRef(null);
  const [entryMode, setEntryMode] = useState(null);

  useEffect(() => {
    leaveRoom();
  }, []);

  function openRoomEntry(mode, event) {
    entryTriggerRef.current = event.currentTarget;
    selectionRef.current.close();
    setEntryMode(mode);
  }

  function cancelRoomEntry() {
    setEntryMode(null);
    selectionRef.current.showModal();
    entryTriggerRef.current?.focus();
  }

  function prepareRoomRequest(roomRequest) {
    const session = createGameSession({ name: roomRequest.playerName });
    navigate("/lobby", { state: { session, roomRequest } });
  }

  return (
    <>
      <section className="home" aria-labelledby="home-title">
        <h1 id="home-title" className="home_title">Galactic Squadrons</h1>
        
        <nav aria-label="Menú principal">
          <ul className="home_navigation">
            <li>
              <button type="button" className="home_menu_button" command="show-modal" commandfor="go-to-lobby">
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
