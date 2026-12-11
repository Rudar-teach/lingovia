export type Scene = {
  key: string;
  title: string;
  place: string;
  icon: string;
  language: string;
};
export type Entry = { value: string; guessed: boolean };
export type Term = { term: string; clue: string; reason: string };
export type RecordRun = {
  id: string;
  scene: string;
  day: string;
  entries: Entry[];
  mistakes: Term[];
  learned: Term[];
};
export type Journal = {
  lesson_review?: Term[];
  runs: RecordRun[];
  skills: {
    id: number;
    title: string;
    course: string;
    unit: string;
    unit_id: number;
    unit_size: number;
    day: string;
  }[];
  notes: Record<string, string>;
  week_start: string;
};
export const emptyJournal: Journal = {
  runs: [],
  skills: [],
  notes: {},
  week_start: "",
};
export type Actions = {
  journal: Journal;
  scenes: Scene[];
  play: (key: string) => void;
  save: (name: string, value: string) => Promise<void>;
};
export function arrayNote(
  notes: Record<string, string>,
  key: string,
): string[] {
  try {
    return JSON.parse(notes[key] || "[]");
  } catch {
    return [];
  }
}
export const vocabulary = [
  ["agua", "water", "💧"],
  ["pan", "bread", "🥖"],
  ["leche", "milk", "🥛"],
  ["té", "tea", "🍵"],
  ["sal", "salt", "🧂"],
  ["café", "coffee", "☕"],
  ["mesa", "table", "🪑"],
  ["libro", "book", "📖"],
  ["lámpara", "lamp", "💡"],
];
export function speak(line: string, lang = "es-ES", rate = 0.85) {
  if (!("speechSynthesis" in window)) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(line);
  u.lang = lang;
  u.rate = rate;
  speechSynthesis.speak(u);
  return true;
}
