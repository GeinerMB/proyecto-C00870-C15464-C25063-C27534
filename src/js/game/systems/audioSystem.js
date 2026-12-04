import playerShotSfx from "../../../assets/sfx/game/player_shot.mp3";
import medkitHealSfx from "../../../assets/sfx/game/medkit_heal.mp3";
import specialistAbilitySfx from "../../../assets/sfx/game/special_ability.mp3";
import guardianHunterAbilitySfx from "../../../assets/sfx/game/guar_hunt_ability.mp3";
import guardianHunterAbilityEndSfx from "../../../assets/sfx/game/guar_hunt_ability_reversa.wav";
import abilityChargedSfx from "../../../assets/sfx/game/ability_charged.mp3";
import bossBeamSfx from "../../../assets/sfx/game/boss_beam.wav";
import bossDeathSfx from "../../../assets/sfx/game/boss_death.wav";
import enemyDeathSfx from "../../../assets/sfx/game/enemy_death.wav";
import playerExplotionSfx from "../../../assets/sfx/game/player_explosion.wav";
import playerHitSfx from "../../../assets/sfx/game/player_hit.mp3";
import planetExplotionSfx from "../../../assets/sfx/game/planet_explosion.mp3";
import gameOverVoice from "../../../assets/sfx/HUD/voice_game_over.wav";
import bossSfx from "../../../assets/sfx/game/boss.mp3";
import victorySfx from "../../../assets/sfx/game/victory.mp3";

function createSound(sfx) {
  const sound = new Audio(sfx);
  sound.preload = "auto";
  sound.volume = 0.3;
  return sound;
}

function playSound(sound, startTime = 0) {
  sound.currentTime = startTime;
  sound.play().catch((error) => {
    if (error.name !== "AbortError") {
      console.warn("No se pudo reproducir el efecto de sonido.", error);
    }
  });
}

// Dos colisiones en el mismo fotograma pueden sonar simultáneamente.
function playAvailableSound(sounds, sfx) {
  let sound = sounds.find((entry) => entry.paused || entry.ended);
  if (!sound) {
    sound = createSound(sfx);
    sounds.push(sound);
  }
  playSound(sound);
}

export function createAudioSystem() {
  const shotSounds = Array.from({ length: 4 }, () => createSound(playerShotSfx));
  const medkitHeal = createSound(medkitHealSfx);
  const specialistAbility = createSound(specialistAbilitySfx);
  const guardianHunterAbility = createSound(guardianHunterAbilitySfx);
  const guardianHunterAbilityEnd = createSound(guardianHunterAbilityEndSfx);
  const abilityCharged = createSound(abilityChargedSfx);
  const bossDeath = createSound(bossDeathSfx);
  const bossAppearance = createSound(bossSfx);
  const victory = createSound(victorySfx);
  const enemyDeaths = [createSound(enemyDeathSfx)];
  const playerExplosion = createSound(playerExplotionSfx);
  const planetExplosion = createSound(planetExplotionSfx);
  const playerHits = [createSound(playerHitSfx)];

  const bossBeam = createSound(bossBeamSfx);
  bossBeam.volume = 0.10;
  let beamSoundActive = false;

  const gameOver = createSound(gameOverVoice);

  let nextShot = 0;

  function syncBossBeam(audioTime) {
    const shouldPlay = audioTime !== null;
    if (shouldPlay === beamSoundActive) return;

    beamSoundActive = shouldPlay;
    if (shouldPlay) {
      playSound(bossBeam, audioTime);
    } else {
      bossBeam.pause();
    }
  }

  function playPlayerShot() {
    playSound(shotSounds[nextShot]);
    nextShot = (nextShot + 1) % shotSounds.length;
  }

  function dispose() {
    for (const sound of [
        ...shotSounds,
        medkitHeal,
        specialistAbility,
        guardianHunterAbility,
        guardianHunterAbilityEnd,
        abilityCharged,
        bossBeam,
        bossDeath,
        bossAppearance,
        victory,
        ...enemyDeaths,
        playerExplosion,
        planetExplosion,
        ...playerHits,
        gameOver
    ]) {
      sound.pause();
    }
  }

  return {
    playPlayerShot,
    syncBossBeam,
    playMedkitHeal: () => playSound(medkitHeal),
    playSpecialistAbility: () => playSound(specialistAbility),
    playGuardianHunterAbility: () => playSound(guardianHunterAbility),
    playGuardianHunterAbilityEnd: () => playSound(guardianHunterAbilityEnd),
    playAbilityCharged: () => playSound(abilityCharged),
    playBossDeath: () => playSound(bossDeath),
    playBossAppearance: () => playSound(bossAppearance),
    playVictory: () => playSound(victory),
    playEnemyDeath: () => playAvailableSound(enemyDeaths, enemyDeathSfx),
    playPlayerHit: () => playAvailableSound(playerHits, playerHitSfx),
    playPlayerExplosion: () => playSound(playerExplosion),
    playPlanetExplosion: () => playSound(planetExplosion),
    playGameOverVoice: () => playSound(gameOver),
    dispose,
  };
}
