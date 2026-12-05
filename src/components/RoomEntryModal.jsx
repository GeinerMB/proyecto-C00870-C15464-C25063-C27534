import { useEffect, useRef, useState } from "react";
import { loadPlayerName, savePlayerName } from "../js/network/roomSocket.js";
import GameModal from "./GameModal.jsx";
import "../styles/room-entry.css";

export default function RoomEntryModal({ mode, onContinue, onCancel }) {
  const dialogRef = useRef(null);
  const [playerName, setPlayerName] = useState(() => loadPlayerName());
  const [roomCode, setRoomCode] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const requestRef = useRef({ generation: 0 });
  const busyRef = useRef(false);
  const errorRef = useRef(null);
  const joining = mode === "join";

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const tracker = requestRef.current;

    return () => {
      tracker.generation++;
      if (dialog.open) dialog.close();
    };
  }, []);

  function cancel(event) {
    event.preventDefault();
    requestRef.current.generation++;
    dialogRef.current.close();
    onCancel();
  }

  async function submit(event) {
    event.preventDefault();
    if (busyRef.current) return;
    const name = playerName.trim();
    const code = roomCode.trim().toUpperCase();
    const nextErrors = {};

    if (!name) nextErrors.playerName = "Escribe tu nombre para continuar.";
    if (joining) {
      if (!code) nextErrors.roomCode = "Escribe el código de la sala.";
      else if (!/^[A-Z0-9-]+$/.test(code)) {
        nextErrors.roomCode = "Usa únicamente letras, números o guiones.";
      }
    }

    setErrors(nextErrors);
    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      event.currentTarget.elements.namedItem(firstInvalidField).focus();
      return;
    }

    const request = ++requestRef.current.generation;
    busyRef.current = true;
    setSubmitting(true);
    try {
      const response = await onContinue({
        action: mode,
        playerName: name,
        ...(joining ? { roomCode: code } : {}),
      });
      if (request !== requestRef.current.generation) return;
      if (response?.ok) savePlayerName(name);
      else {
        setErrors({ remote: response?.error ?? "No se pudo ingresar a la sala. Inténtalo de nuevo." });
        requestAnimationFrame(() => errorRef.current?.focus());
      }
    } catch {
      if (request === requestRef.current.generation) setErrors({ remote: "No se pudo conectar con la sala. Inténtalo de nuevo." });
    } finally {
      if (request === requestRef.current.generation) {
        busyRef.current = false;
        setSubmitting(false);
      }
    }
  }

  return (
    <GameModal
      id="room-entry-modal"
      className="room-entry-modal"
      dialogRef={dialogRef}
      onCancel={cancel}
      title={joining ? "Unirse a una sala" : "Crear una sala"}
      description={joining
        ? "Usa el código compartido por quien crea la sala."
        : "El código de la sala estará disponible cuando se confirme su creación."}
      actions={
        <>
          <button type="submit" form="room-entry-form" disabled={submitting}>
            {submitting ? "Conectando…" : "Continuar"}
          </button>
          <button type="button" onClick={cancel}>Cancelar</button>
        </>
      }
    >
      <form id="room-entry-form" className="room-entry-form" onSubmit={submit} noValidate aria-busy={submitting}>
        {errors.remote && (
          <p ref={errorRef} className="room-entry-error room-entry-server-error" role="alert" tabIndex={-1}>
            {errors.remote}
          </p>
        )}
        <div className="room-entry-field">
          <label htmlFor="room-entry-name">Tu nombre</label>
          <input
            id="room-entry-name"
            className="room-entry-input"
            name="playerName"
            type="text"
            autoComplete="nickname"
            autoFocus
            required
            disabled={submitting}
            value={playerName}
            onChange={(event) => {
              setPlayerName(event.target.value);
              setErrors((previous) => ({ ...previous, playerName: undefined, remote: undefined }));
            }}
            aria-invalid={Boolean(errors.playerName)}
            aria-describedby={errors.playerName ? "room-entry-name-error" : undefined}
          />
          {errors.playerName && (
            <p id="room-entry-name-error" className="room-entry-error" role="alert">
              {errors.playerName}
            </p>
          )}
        </div>
        {joining && (
          <div className="room-entry-field">
            <label htmlFor="room-entry-code">Código de la sala</label>
            <input
              id="room-entry-code"
              className="room-entry-input"
              name="roomCode"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              disabled={submitting}
              value={roomCode}
              onChange={(event) => {
                setRoomCode(event.target.value.toUpperCase());
                setErrors((previous) => ({ ...previous, roomCode: undefined, remote: undefined }));
              }}
              aria-invalid={Boolean(errors.roomCode)}
              aria-describedby={`room-entry-code-hint${errors.roomCode ? " room-entry-code-error" : ""}`}
            />
            <p id="room-entry-code-hint" className="room-entry-hint">
              Letras, números y guiones. No se distinguen mayúsculas de minúsculas.
            </p>
            {errors.roomCode && (
              <p id="room-entry-code-error" className="room-entry-error" role="alert">
                {errors.roomCode}
              </p>
            )}
          </div>
        )}
      </form>
    </GameModal>
  );
}
