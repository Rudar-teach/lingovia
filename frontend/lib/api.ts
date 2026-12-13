export type Skill = {
  id: number;
  lesson_id: number;
  title: string;
  status: "completed" | "available" | "locked";
  xp: number;
  legendary?: boolean;
  crown_level?: number;
};
export type Unit = {
  id: number;
  title: string;
  description: string;
  skills: Skill[];
};
export type Learner = {
  id: number;
  name: string;
  xp: number;
  hearts: number;
  next_heart_at?: number | null;
  streak: number;
  gems: number;
  goal: number;
  daily_xp: number;
  streak_week?: { day: string; practiced: boolean }[];
};
export type Rival = { name: string; xp: number; me: boolean };
export type TimedEntry = { name: string; score: number; me: boolean };
export type TimedSummary = {
  score: number;
  correct_count: number;
  bonus_xp: number;
  seconds_remaining: number;
  best_score: number;
  is_new_best: boolean;
};
export type Dashboard = {
  account_id?: string;
  username: string | null;
  demo?: boolean;
  consented: boolean;
  metrics: boolean;
  course: {
    id: number;
    name: string;
    level: string;
    flag: string;
    locale: string;
  };
  learner: Learner;
  units: Unit[];
  board: Rival[];
  timed_board?: TimedEntry[];
  timed_best?: { score: number; correct: number; runs: number };
  badges: { id: number; title: string; description: string }[];
  phrase: { italian: string; english: string };
};
export type Exercise = {
  id: number;
  kind: "choice" | "bank" | "match" | "blank" | "typed";
  prompt: string;
  text?: string;
  options?: string[];
  words?: string[];
  left?: string[];
  right?: string[];
};
export type Session = {
  language: string;
  streak?: number;
  rank?: number;
  total_xp?: number;
  daily_xp?: number;
  goal?: number;
  next_skill?: string | null;
  next_lesson_id?: number | null;
  mode?: "normal" | "timed" | "legendary";
  sprint_xp?: number;
  timed_summary?: TimedSummary | null;
  id: string;
  lesson_id: number;
  position: number;
  status: "active" | "completed" | "empty" | "closed";
  awarded: number;
  title: string;
  total: number;
  exercise: Exercise | null;
  hearts: number;
  next_heart_at?: number | null;
};
export type Value = string | Record<string, string>;
export type Feedback = {
  correct: boolean;
  solution: string;
  sprint_xp_awarded?: number;
  session: Session;
};

const reads = new Map<string, Promise<unknown>>();

export function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  if (method !== "GET") return request<T>(path, method, body);
  const current = reads.get(path);
  if (current) return current as Promise<T>;
  const promise = request<T>(path, method).finally(() => reads.delete(path));
  reads.set(path, promise);
  return promise;
}

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const origin =
    process.env.NEXT_PUBLIC_API_ORIGIN ??
    (process.env.NODE_ENV === "development"
      ? `http://${location.hostname}:8000`
      : "");
  const response = await fetch(`${origin}/api${path}`, {
    credentials: "include",
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
    headers:
      method !== "GET"
        ? {
            "X-Lingovia-Action": "1",
            ...(body ? { "Content-Type": "application/json" } : {}),
          }
        : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : "Could not load your lesson. Please try again.",
    );
  }
  return response.json() as Promise<T>;
}
