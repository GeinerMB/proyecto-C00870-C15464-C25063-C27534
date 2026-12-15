import { roles } from "../js/game/roles.js";

export default function PlayerCard({
  player,
  isCurrentPlayer,
  canExpel = false,
  onRoleChange,
  onReady,
  onControls,
  onExpel,
  leaveModalId,
}) {
  const titleId = `${player.id}-title`;
  const roleSelectId = `${player.id}-role`;
  const displayedRole = roles[player.role];
  const remoteStatus = player.connected === false
    ? "Desconectado"
    : player.ready ? "Listo" : "En preparación";

  return (
    <li>
      <article
        aria-labelledby={titleId}
        className={`player-card${isCurrentPlayer ? " player-card-host" : ""}`}
      >
        <h2 id={titleId} className="player-card_name">
          {player.name}
          {player.isHost ? " (Anfitrión)" : ""}
        </h2>

        <figure className="player-ship-preview">
          <img
            className="player-card-ship"
            src={displayedRole.ship}
            alt={`Nave del rol ${displayedRole.label}`}
            width="96"
            height="96"
          />
        </figure>

        {isCurrentPlayer ? (
          <>
            <div className="player-card-role">
              <label
                className="player-card-role-label"
                htmlFor={roleSelectId}
              >
                Rol
              </label>

              <select
                id={roleSelectId}
                name={roleSelectId}
                className="player-card-role-select"
                value={player.role}
                disabled={player.ready}
                onChange={(event) => onRoleChange(event.target.value)}
              >
                {Object.entries(roles).map(([value, role]) => (
                  <option key={value} value={value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="player-card-actions">
              <button
                type="button"
                className="player-card-button"
                onClick={onControls}
                disabled={player.ready}
              >
                Controles
              </button>

              <button
                type="button"
                className="player-card-button player-card-button-ready"
                data-ready={player.ready}
                onClick={onReady}
              >
                {player.ready ? "Cancelar" : "Listo"}
              </button>

              <button
                type="button"
                className="player-card-button player-card-button-abandon"
                command="show-modal"
                commandfor={leaveModalId}
              >
                Abandonar
              </button>
            </div>
          </>
        ) : (
          <div className="player-card-status">
            <p>{displayedRole.label} · {remoteStatus}</p>

            {canExpel && (
              <button
                type="button"
                className="player-card-button player-card-button-expel"
                onClick={() => onExpel?.(player.id)}
              >
                Expulsar
              </button>
            )}
          </div>
        )}
      </article>
    </li>
  );
}
