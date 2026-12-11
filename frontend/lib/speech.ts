const LANGUAGE_LOCALES: Record<string, string> = {
  Italian: "it-IT",
  English: "en-US",
  Spanish: "es-ES",
  French: "fr-FR",
  "British English": "en-GB",
  Korean: "ko-KR",
  Japanese: "ja-JP",
};

export function localeForLanguage(language: string): string {
  return LANGUAGE_LOCALES[language] || "en-US";
}

export function hasSpeech(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  if (hasSpeech()) window.speechSynthesis.cancel();
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const lower = lang.toLowerCase();
  const prefix = lower.split("-")[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === lower) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

export function speakText(
  line: string,
  lang = "en-US",
  rate = 0.9,
  onDone?: () => void,
  onStart?: () => void,
): boolean {
  if (!hasSpeech() || !line.trim()) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(line);
  u.lang = lang;
  u.rate = rate;
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  if (onStart) u.onstart = onStart;
  if (onDone) {
    u.onend = onDone;
    u.onerror = onDone;
  }
  window.speechSynthesis.speak(u);
  return true;
}

export function speakSequence(
  parts: { text: string; lang: string; rate?: number }[],
  onDone?: () => void,
  onStart?: () => void,
): boolean {
  const clean = parts.filter((p) => p.text.trim());
  if (!hasSpeech() || !clean.length) return false;
  window.speechSynthesis.cancel();
  let finished = 0;
  let started = false;
  for (const part of clean) {
    const u = new SpeechSynthesisUtterance(part.text);
    u.lang = part.lang;
    u.rate = part.rate ?? 0.92;
    const voice = pickVoice(part.lang);
    if (voice) u.voice = voice;
    u.onstart = () => {
      if (!started) {
        started = true;
        onStart?.();
      }
    };
    const doneOne = () => {
      finished += 1;
      if (finished >= clean.length) onDone?.();
    };
    u.onend = doneOne;
    u.onerror = doneOne;
    window.speechSynthesis.speak(u);
  }
  return true;
}
