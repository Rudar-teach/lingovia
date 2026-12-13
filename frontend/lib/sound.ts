let audioCtx: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("lingovia-sfx") !== "off";
}

export function isHapticsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("lingovia-haptics") !== "off";
}

export function triggerHaptic(pattern: number | number[] = 14): void {
  if (!isHapticsEnabled()) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {}
  }
}

export function playChime(kind: "correct" | "incorrect" | "combo" | "complete" | "tap"): void {
  if (kind === "correct") triggerHaptic(18);
  else if (kind === "incorrect") triggerHaptic([24, 30, 24]);
  else if (kind === "complete") triggerHaptic([20, 30, 40]);

  if (!isSfxEnabled()) return;
  const ac = ctx();
  if (!ac) return;

  const now = ac.currentTime;
  const notes =
    kind === "correct"
      ? [523.25, 659.25]
      : kind === "combo"
        ? [587.33, 783.99, 1046.5]
        : kind === "complete"
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === "incorrect"
            ? [293.66, 220.0]
            : [440];

  notes.forEach((freq, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = kind === "incorrect" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, now + i * 0.08);
    gain.gain.setValueAtTime(0.001, now + i * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.16);
    osc.connect(gain).connect(ac.destination);
    osc.start(now + i * 0.08);
    osc.stop(now + i * 0.08 + 0.18);
  });
}
