"use client";

import { useEffect, useRef } from "react";

export function AmbientBackground() {
  const background = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mountedBackground = background.current;
    if (!mountedBackground) return;
    const element = mountedBackground;

    const motion = window.matchMedia(
      "(min-width: 900px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let frame = 0;
    let x = 0;
    let y = 0;

    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX / window.innerWidth - 0.5;
      y = event.clientY / window.innerHeight - 0.5;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        element.style.setProperty("--ambient-x", `${x * 12}px`);
        element.style.setProperty("--ambient-y", `${y * 12}px`);
      });
    }

    function reset() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      element.style.removeProperty("--ambient-x");
      element.style.removeProperty("--ambient-y");
    }

    function syncMotion() {
      if (motion.matches) {
        window.addEventListener("pointermove", move, { passive: true });
        document.documentElement.addEventListener("pointerleave", reset);
        window.addEventListener("blur", reset);
      } else {
        removeMotion();
      }
    }

    function removeMotion() {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      reset();
    }

    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      motion.removeEventListener("change", syncMotion);
      removeMotion();
    };
  }, []);

  return (
    <div className="ambient-background" aria-hidden="true" ref={background}>
      <div className="journal-map">
        <i /><i /><i /><i />
      </div>
    </div>
  );
}
