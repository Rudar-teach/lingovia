import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import { api } from "../lib/api";

type Wallet = {
  remaining: number;
  next_at: number | null;
  server_time: number;
  clue: string | null;
};
export function HintButton({
  path,
  term,
  disabled = false,
  labels,
}: {
  path: string;
  term?: string;
  disabled?: boolean;
  labels?: Record<string, string>;
}) {
  const [wallet, setWallet] = useState<Wallet | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [now, setNow] = useState(0);
  const offset = useRef(0),
    sequence = useRef(0),
    pending = useRef(false);
  async function load(spend = false) {
    if (pending.current) return;
    const ticket = ++sequence.current;
    if (spend) {
      pending.current = true;
      setBusy(true);
    }
    try {
      const data = await api<Wallet>(
        path,
        spend ? "POST" : "GET",
        spend && term ? { term } : undefined,
      );
      if (ticket === sequence.current) {
        offset.current = data.server_time - Math.floor(Date.now() / 1000);
        setNow(data.server_time);
        setWallet(data);
        setError("");
      }
    } catch (e) {
      if (ticket === sequence.current) setError((e as Error).message);
    } finally {
      if (spend) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    const sync = () => void load();
    sync();
    window.addEventListener("focus", sync);
    return () => {
      sequence.current++;
      window.removeEventListener("focus", sync);
    };
  }, [path]);
  useEffect(() => {
    if (!wallet?.next_at) return;
    const t = setInterval(
      () => setNow(Math.floor(Date.now() / 1000) + offset.current),
      1000,
    );
    return () => clearInterval(t);
  }, [wallet?.next_at]);
  const deadline = wallet?.next_at;
  const earned =
    deadline && now >= deadline ? 1 + Math.floor((now - deadline) / 300) : 0;
  const remaining = Math.min(3, (wallet?.remaining ?? 0) + earned);
  const seconds =
    deadline && remaining < 3 ? Math.max(0, deadline + earned * 300 - now) : 0;
  return (
    <aside className="hint-box" aria-label={labels?.Hints || "Question hint"}>
      <button
        type="button"
        className="secondary"
        disabled={
          disabled || busy || !wallet || remaining === 0 || !!wallet.clue
        }
        onClick={() => void load(true)}
      >
        <Lightbulb size={17} />
        {busy
          ? labels?.["Loading…"] || "Opening hint…"
          : wallet?.clue
            ? labels?.["Hint revealed"] || "Hint revealed"
            : labels?.["Use a hint"] || "Use a hint"}
      </button>
      <small>
        {wallet
          ? remaining + " / 3 " + (labels?.Hints || "hints")
          : labels?.["Loading…"] || "Loading hints…"}
        {seconds > 0 &&
          " · " +
            (labels?.["Next hint"] || "Next hint in") +
            " " +
            Math.floor(seconds / 60) +
            ":" +
            String(seconds % 60).padStart(2, "0")}
      </small>
      {wallet?.clue && <p role="status">{wallet.clue}</p>}
      {error && (
        <p role="alert">
          {labels?.["Please try again."] || error}{" "}
          <button onClick={() => void load()}>
            {labels?.["Try again"] || "Refresh hints"}
          </button>
        </p>
      )}
    </aside>
  );
}
