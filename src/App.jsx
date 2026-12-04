import { useEffect, useRef } from "react";
import { Route, Routes, useMatch } from "react-router";
import mainMusic from "./assets/music/game_music.mp3";
import lobbyMusic from "./assets/music/wait_music.mp3";
import Home from "./pages/Home.jsx";
import Lobby from "./pages/Lobby.jsx";
import Rules from "./pages/Rules.jsx";
import Game from "./pages/Game.jsx";
import Scoreboard from "./pages/Scoreboard.jsx";
import AboutUs from "./pages/About-us.jsx";
import useButtonSounds from "./js/components/useButtonSounds.js";

function BackgroundMusic() {
  const mainAudioRef = useRef(null);
  const lobbyAudioRef = useRef(null);
  const gameAudioRef = useRef(null);
  const wasInLobbyOrGame = useRef(false);

  const isLobby = useMatch("/lobby") !== null;
  const isGame = useMatch("/game") !== null;
  const isHome = useMatch("/") !== null;

  useEffect(() => {
    if (isHome && wasInLobbyOrGame.current) {
      mainAudioRef.current.currentTime = 0;
    }
    wasInLobbyOrGame.current = isLobby || isGame;
  }, [isHome, isLobby, isGame]);

  useEffect(() => {
    let audio = mainAudioRef.current;
    if (isLobby) audio = lobbyAudioRef.current;
    if (isGame) audio = gameAudioRef.current;

    if (isLobby || isGame) audio.currentTime = 0;

    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    audio.volume = isLobby ? 0.3 : 0.8;

    function play() {
      audio.play().then(() => listeners.abort()).catch((error) => {
        if (error.name !== "NotAllowedError" && error.name !== "AbortError") {
          listeners.abort();
          console.warn("No se pudo reproducir la música de fondo.", error);
        }
      });
    }

    // Un clic o una tecla permiten iniciar la pista si el navegador bloquea el primer intento.
    window.addEventListener("click", play, options);
    window.addEventListener("keydown", play, options);
    play();

    return () => {
      listeners.abort();
      audio.pause();
    };
  }, [isLobby, isGame]);

  return (
    <>
      <audio ref={mainAudioRef} src={mainMusic} loop />
      <audio ref={lobbyAudioRef} src={lobbyMusic} loop />
      <audio ref={gameAudioRef} src={mainMusic} loop />
    </>
  );
}

export default function App() {
  const isGame = useMatch("/game") !== null;
  useButtonSounds();

  return (
    <>
      <BackgroundMusic />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/lobby" element={<Lobby />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/game" element={<Game />} />
          <Route path="/scoreboard" element={<Scoreboard />} />
          <Route path="/about-us" element={<AboutUs />} />
        </Routes>
      </main>

      {!isGame && (
        <footer>
          <p>Galactic Squadrons — Proyecto académico.</p>
        </footer>
      )}
    </>
  );
}
