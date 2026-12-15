import { moveShip } from "./entities/player.js";
import { dropMedkit, resolveMedkits } from "./entities/medkit.js";
import { createLevelBoss, updateEnemies, getBossBeamAudioTime } from "./entities/enemies.js";
import { tryCreatePlayerBullet, updatePlayerCombat, updatePlayerBullets } from "./entities/playerBullet.js";
import { updateEnemyBullets } from "./entities/enemyBullet.js";
import { updateEnemyAttacks } from "./systems/enemyAttackSystem.js";
import { createInput } from "./systems/inputSystem.js";
import { createRenderer, getPlayerMuzzle } from "./systems/renderSystem.js";
import { updateSpawners } from "./systems/spawnersSystem.js";
import { resolveHits, resolveBeamHits, resolveEnemyBulletHits } from "./systems/collisionSystem.js";
import { createAudioSystem } from "./systems/audioSystem.js";
import { roles } from "./roles.js";
import { getHudSnapshot, resetLevelState, setGameOutcome } from "./gameState.js";
import { hasNextLevel } from "./levels.js";
import {
  SPECIALIST_ABILITY,
  activateAbility,
  isHunterActive,
  isGuardianActive,
  updateAbility,
  getAbilityPercent,
} from "./systems/abilitySystem.js";

export function startGame(canvas, state, onHudChange) {
  const context = canvas.getContext("2d");
  if (!context) {
    return { pause() {}, resume() {}, togglePause() {}, restart() {}, stop() {}, playGameOverVoice() {} };
  }

  const playerShip = state.players.get(state.localPlayerId);
  const spriteUrl = roles[playerShip.role].ship;

  let renderer = createRenderer(context, spriteUrl, state.planet);
  const input = createInput(canvas, state, { onEscape: togglePause });
  const audio = createAudioSystem();
  const collisionEvents = {
    onPlayerHit(ship) {
      if (ship === playerShip) audio.playPlayerHit();
    },
    onEnemyDestroyed(enemy) {
      if (!enemy.isBoss) audio.playEnemyDeath();
    },
  };

  let frameId = null;

  function scheduleNextFrame() {
    if (frameId === null && state.phase === "playing") {
      frameId = requestAnimationFrame(frame);
    }
  }

  function cancelPendingFrame() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }

  function frame(time) {
    frameId = null;
    if (state.phase !== "playing") return;

    const { clock, players, planet, enemies, projectiles, enemyBullets, spawners, contacts, medkits } = state;
    const deltaTime = clock.previousTime === null
      ? 0
      : Math.min((time - clock.previousTime) / 1000, 0.5);
    clock.previousTime = time;
    clock.deltaTime = deltaTime;
    clock.elapsed += deltaTime;
    planet.age += deltaTime;

    const oldAbilityPercent = getAbilityPercent(playerShip);
    const oldHp = playerShip.hp;
    let pickupChangedHud = false;

    // Aplica la habilidad antes de procesar disparos del mismo fotograma.
    if (input.consumeAbility() && activateAbility(playerShip)) {
      if (playerShip.role === "especialista") {
        dropMedkit(playerShip, medkits, SPECIALIST_ABILITY.dropHealFraction);
        audio.playSpecialistAbility();
      } else if (playerShip.role === "cazador" || playerShip.role === "guardian") {
        audio.playGuardianHunterAbility();
      }
    }

    const shots = input.consumeShots();
    const oldScore = playerShip.score;
    const oldPlanetHp = planet.hp;
    const oldLevelId = state.levelId;
    const oldBossIncoming = state.bossIncoming;
    const bossType = state.level.bossType;
    const oldBoss = enemies.find((enemy) => enemy.type === bossType);
    const oldBossAttackPhase = oldBoss?.attackPhase;
    const oldBossHp = oldBoss?.hp;
    const oldBossShieldHp = oldBoss?.shield?.hp;
    const oldBossShieldPhase = oldBoss?.shield?.phase;
    const movement = input.readMovement();

    if (playerShip.hp > 0 && shots > 0 && !isGuardianActive(playerShip)) {
      const muzzle = getPlayerMuzzle(canvas, playerShip);
      if (muzzle) {
        const bullet = tryCreatePlayerBullet(playerShip, muzzle);
        if (bullet) {
          projectiles.push(bullet);
          audio.playPlayerShot();
        }
      }
    }

    const steps = Math.max(1, Math.ceil(deltaTime * 120));
    const dt = deltaTime / steps;

    for (let i = 0; i < steps; i++) {
      for (const ship of players.values()) {
        updatePlayerCombat(ship, dt);
        ship.healFxRemaining = Math.max(0, ship.healFxRemaining - dt);
      }

      if (playerShip.hp > 0) moveShip(playerShip, movement, dt);

      const wasActive = isHunterActive(playerShip) || isGuardianActive(playerShip);
      const wasRecharging = playerShip.ability.readyIn > 0;

      updateAbility(playerShip, dt);
      
      if (wasActive && playerShip.ability.remaining === 0) {
        audio.playGuardianHunterAbilityEnd();
      }

      if (wasRecharging && playerShip.ability.readyIn === 0 && playerShip.hp > 0) {
        audio.playAbilityCharged();
      }

      updateEnemies(enemies, dt);
      updatePlayerBullets(projectiles, dt, canvas.width);
      updateEnemyBullets(enemyBullets, dt, canvas);
      updateSpawners(spawners, enemies, dt);

      if (resolveMedkits(medkits, players, renderer.touchesMedkit, SPECIALIST_ABILITY.pickupHealFraction)) {
        pickupChangedHud = true;
        audio.playMedkitHeal();
      }

      resolveHits(players, enemies, projectiles, renderer.hitsEnemy, contacts, planet, collisionEvents);
      updateEnemyAttacks(enemies, enemyBullets, players, planet, state.levelId, dt, canvas);
      resolveEnemyBulletHits(players, enemyBullets, collisionEvents, canvas);
      resolveBeamHits(players, enemies, renderer.beamTouchesPlayer);

      const allSpawned = spawners.every((spawner) => spawner.spawned >= spawner.maxEnemies);
      if (!state.waveCleared && allSpawned && enemies.length > 0) {
        state.bossIncoming = true;
      }

      if (planet.hp === 0 || playerShip.hp === 0) {
        if (oldPlanetHp > 0 && planet.hp === 0) audio.playPlanetExplosion();
        if (oldHp > 0 && playerShip.hp === 0) audio.playPlayerExplosion();
        setGameOutcome(state, {
          phase: "defeat",
          winner: "enemies",
          endReason: planet.hp === 0 ? "planet-destroyed" : "players-eliminated",
        });
        break;
      }

      // Detecta el final de la oleada una sola vez para generar al jefe del nivel.
      if (!state.waveCleared && enemies.length === 0 && allSpawned) {
        state.waveCleared = true;
        state.bossIncoming = false;
        state.enemies.push(createLevelBoss(state.level.bossType, canvas, state.levelId, players.size));
      }

      const activeBossType = state.level.bossType;
      const bossIsDefeated = state.waveCleared
        && activeBossType
        && !enemies.some((enemy) => enemy.type === activeBossType);
      if (bossIsDefeated) {
        const nextExists = hasNextLevel(state.levelId);
        setGameOutcome(state, {
          phase: nextExists ? "level-complete" : "victory",
          winner: "squad",
          endReason: nextExists ? "level-cleared" : "campaign-cleared",
        });
        break;
      }
    }

    const currentBoss = enemies.find((enemy) => enemy.type === state.level.bossType);
    audio.syncBossBeam(state.phase === "playing" ? getBossBeamAudioTime(currentBoss) : null);

    if (oldBoss?.isBoss && oldBossHp > 0 && oldBoss.hp === 0) {
      audio.playBossDeath();
    }

    const hudChanged =
      pickupChangedHud ||
      getAbilityPercent(playerShip) !== oldAbilityPercent ||
      playerShip.hp !== oldHp ||
      playerShip.score !== oldScore ||
      planet.hp !== oldPlanetHp ||
      state.levelId !== oldLevelId ||
      state.bossIncoming !== oldBossIncoming ||
      oldBossHp !== currentBoss?.hp ||
      oldBossShieldHp !== currentBoss?.shield?.hp ||
      oldBossShieldPhase !== currentBoss?.shield?.phase ||
      currentBoss?.attackPhase === "charging" ||
      oldBossAttackPhase !== currentBoss?.attackPhase ||
      state.phase !== "playing";

    if (hudChanged) {
      onHudChange(getHudSnapshot(state));
    }

    renderer.render(playerShip, enemies, projectiles, medkits, players, enemyBullets);

    if (state.phase === "playing") {
      scheduleNextFrame();
    } else {
      input.setEnabled(false);
    }
  }

  function pause() {
    if (state.phase !== "playing") return;

    state.phase = "paused";
    audio.syncBossBeam(null);
    cancelPendingFrame();
    input.setEnabled(false);
    state.clock.previousTime = null;
    onHudChange(getHudSnapshot(state));
  }

  function resume() {
    if (state.phase !== "paused") return;

    state.phase = "playing";
    input.setEnabled(true);
    state.clock.previousTime = null;
    canvas.focus();
    onHudChange(getHudSnapshot(state));
    scheduleNextFrame();
  }

  function togglePause() {
    if (state.phase === "playing") pause();
    else if (state.phase === "paused") resume();
  }

  function restart(targetLevelId = state.levelId) {
    cancelPendingFrame();
    audio.syncBossBeam(null);
    audio.dispose();
    resetLevelState(state, targetLevelId);
    renderer = createRenderer(context, spriteUrl, state.planet);
    input.setEnabled(true);
    canvas.focus();
    onHudChange(getHudSnapshot(state));
    scheduleNextFrame();
  }

  function stop() {
    cancelPendingFrame();
    input.dispose();
    audio.dispose();
    state.clock.previousTime = null;
  }

  // Inicializa la partida sincronizando la vista y arrancando el bucle si está activa.
  state.clock.previousTime = null;
  input.setEnabled(state.phase === "playing");
  onHudChange(getHudSnapshot(state));
  if (state.phase === "playing") {
    canvas.focus();
    scheduleNextFrame();
  }

  return { pause, resume, togglePause, restart, stop, playGameOverVoice: audio.playGameOverVoice };
}
