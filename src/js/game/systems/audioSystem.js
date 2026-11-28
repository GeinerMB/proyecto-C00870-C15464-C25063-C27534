import playerShotSfx from "../../../assets/sfx/player_shot.mp3";
import medkitHealSfx from "../../../assets/sfx/medkit_heal.mp3";
import specialistAbilitySfx from "../../../assets/sfx/special_ability.mp3";
import guardianHunterAbilitySfx from "../../../assets/sfx/guar_hunt_ability.mp3";
import guardianHunterAbilityEndSfx from "../../../assets/sfx/guar_hunt_ability_reversa.wav";

function createSound(sfx) {
  const sound = new Audio(sfx);
  sound.preload = "auto";
  sound.volume = 0.4;
  return sound;
}

function playSound(sound) {
  sound.currentTime = 0;
  sound.play().catch((error) => {
    if (error.name !== "AbortError") {
      console.warn("No se pudo reproducir el efecto de sonido.", error);
    }
  });
}

export function createAudioSystem() {
  const shotSounds = Array.from({ length: 4 }, () => createSound(playerShotSfx));
  const medkitHeal = createSound(medkitHealSfx);
  const specialistAbility = createSound(specialistAbilitySfx);
  const guardianHunterAbility = createSound(guardianHunterAbilitySfx);
  const guardianHunterAbilityEnd = createSound(guardianHunterAbilityEndSfx);

  let nextShot = 0;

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
        guardianHunterAbilityEnd
    ]) {
      sound.pause();
    }
  }

  return {
    playPlayerShot,
    playMedkitHeal: () => playSound(medkitHeal),
    playSpecialistAbility: () => playSound(specialistAbility),
    playGuardianHunterAbility: () => playSound(guardianHunterAbility),
    playGuardianHunterAbilityEnd: () => playSound(guardianHunterAbilityEnd),
    dispose,
  };
}