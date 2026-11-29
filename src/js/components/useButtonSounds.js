import { useEffect } from "react";
import hoverButtonSfx from "../../assets/sfx/HUD/hover_button.wav";
import clickButtonSfx from "../../assets/sfx/HUD/clic_button.wav";
import roleSelectorSfx from "../../assets/sfx/HUD/rol_selector.wav";

export default function useButtonSounds() {
  useEffect(() => {
    const hoverSound = new Audio(hoverButtonSfx);
    hoverSound.preload = "auto";
    hoverSound.volume = 0.10;

    const clickSound = new Audio(clickButtonSfx);
    clickSound.preload = "auto";
    clickSound.volume = 0.20;

    const roleSelectorSound = new Audio(roleSelectorSfx);
    roleSelectorSound.preload = "auto";
    roleSelectorSound.volume = 0.15;

    function playSound(sound) {
      sound.currentTime = 0;
      sound.play().catch((error) => {
        if (error.name !== "NotAllowedError" && error.name !== "AbortError") {
          console.warn("No se pudo reproducir el sonido del botón.", error);
        }
      });
    }

    function handlePointerOver(event) {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;

      const button = event.target.closest("button:enabled");
      if (!button) return;

      // Pasar del texto al ícono dentro del mismo botón sigue siendo un solo hover.
      if (event.relatedTarget instanceof Node && button.contains(event.relatedTarget)) return;

      playSound(hoverSound);
    }

    function handleFocusIn(event) {
      if (event.target instanceof Element && event.target.matches("button:enabled:focus-visible")) {
        playSound(hoverSound);
      }
    }

    function handleClick(event) {
      if (!(event.target instanceof Element)) return;

      const button = event.target.closest("button:enabled");
      if (button) playSound(clickSound);
    }

    function isRoleSelector(target) {
      return target instanceof HTMLSelectElement
        && target.matches(".player-card-role-select:enabled");
    }

    function handleRolePointerDown(event) {
      if (event.button === 0 && isRoleSelector(event.target)) {
        playSound(roleSelectorSound);
      }
    }

    function handleRoleChange(event) {
      if (isRoleSelector(event.target)) {
        playSound(roleSelectorSound);
      }
    }

    document.addEventListener("pointerover", handlePointerOver);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("pointerdown", handleRolePointerDown, true);
    document.addEventListener("change", handleRoleChange, true);

    return () => {
      document.removeEventListener("pointerover", handlePointerOver);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("pointerdown", handleRolePointerDown, true);
      document.removeEventListener("change", handleRoleChange, true);
      roleSelectorSound.pause();
      hoverSound.pause();
      clickSound.pause();
    };
  }, []);
}