import { createContext, useContext } from "react";
import type { Scene, Journal } from "./field";
export type NativeScene = Scene & { slug: string; place_key: string };
export type Passport = {
  course: { id: number; name: string; locale: string; flag: string };
  username: string;
  labels: Record<string, string>;
  scenes: NativeScene[];
  words: { key: string; text: string; icon: string }[];
};
export type TripActions = {
  journal: Journal;
  play: (slug: string) => void;
  save: (name: string, value: string) => Promise<void>;
};
export const PassportContext = createContext<Passport | null>(null);
export function usePassport() {
  const value = useContext(PassportContext);
  if (!value) throw Error("Passport unavailable");
  return { ...value, t: (key: string) => value.labels[key] ?? key };
}
export const adventureNames: Record<number, string> = {
  1: "Avventure del passaporto",
  2: "Passport adventures",
  3: "Aventuras del pasaporte",
  4: "Aventures du passeport",
  5: "Passport adventures",
  6: "여권 모험",
  7: "パスポートの冒険",
};
export function list(notes: Record<string, string>, k: string): string[] {
  try {
    return JSON.parse(notes[k] || "[]");
  } catch {
    return [];
  }
}
