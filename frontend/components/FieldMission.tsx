import { useState, useEffect, useRef } from "react";
import { api } from "../lib/api";
import { type Scene, type Entry, speak } from "../lib/field";
import { useHearts } from "../lib/hearts";
import { HintButton } from "./HintButton";
type State = {
  hearts?: number;
  next_heart_at?: number | null;
  streak?: number;
  done: boolean;
  position: number;
  question: null | {
    prompt: string;
    options: string[];
    speech: string;
    kind: string;
  };
  last: null | { correct: boolean; reason: string };
};
export function FieldMission({
  scene,
  saving,
  finish,
  close,
  plan,
}: {
  scene: Scene;
  saving: boolean;
  finish: () => Promise<void>;
  close: () => void;
  plan: (key: string) => Promise<void>;
}) {
  const [id] = useState(() => crypto.randomUUID()),
    [entries, setEntries] = useState<Entry[]>([]),
    [state, S] = useState<State | null>(null),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [value, V] = useState(""),
    [guess, G] = useState(false),
    [caption, C] = useState(false),
    [words, W] = useState<string[]>([]),
    [saved, D] = useState(false),
    [award, setAward] = useState(0),
    [speed, T] = useState(1),
    [active, A] = useState(""),
    [ambience, M] = useState(0);
  const meter = useHearts(state?.hearts, state?.next_heart_at);
  const endpoint = saving ? "/field/turn" : "/field/play";
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    let live = true;
    api<State>(endpoint, "POST", { key: scene.key, id, entries: [] })
      .then((v) => live && S(v))
      .catch((e) => live && E(e.message));
    return () => {
      live = false;
      audio.current?.pause();
      window.speechSynthesis?.cancel();
    };
  }, [scene.key, id, endpoint]);
  useEffect(() => {
    if (!ambience) return;
    const ctx = new AudioContext();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + 0.09 * (Math.random() * 2 - 1)) / 1.04;
      samples[i] = last;
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = ambience / 150;
    source.connect(gain).connect(ctx.destination);
    source.start();
    return () => {
      source.stop();
      void ctx.close();
    };
  }, [ambience]);
  async function act(answer: string) {
    if (busy) return;
    B(true);
    E("");
    const next = [...entries, { value: answer, guessed: guess }];
    try {
      const v = await api<State>(endpoint, "POST", {
        key: scene.key,
        id,
        entries: next,
      });
      S(v);
      setEntries(next);
      if (v.last?.correct) {
        V("");
        W([]);
        C(false);
        G(false);
        audio.current?.pause();
        A("");
      }
      if (v.done && saving) await persist(next);
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  async function persist(history: Entry[]) {
    const result = await api<{ awarded: number }>("/field/finish", "POST", {
      key: scene.key,
      id,
      entries: history,
    });
    D(true);
    setAward(result.awarded);
    await finish();
  }
  const q = saving && meter.hearts === 0 ? null : state?.question;
  function listen(line: string, index: number) {
    audio.current?.pause();
    const file =
      scene.key === "voices"
        ? ["lola", "pablo"][index]
        : ["order1", "order2"][state!.position];
    const a = new Audio("/audio/" + file + ".wav");
    audio.current = a;
    a.playbackRate = speed;
    const tokens = line.split(" ");
    a.ontimeupdate = () =>
      A(
        tokens[
          Math.min(
            tokens.length - 1,
            Math.floor((a.currentTime / a.duration) * tokens.length),
          )
        ] || "",
      );
    a.onended = () => A("");
    a.play().catch(() =>
      E("Audio could not play. Open the transcript to continue."),
    );
  }
  return (
    <section className="field-panel">
      <button className="field-link" onClick={close}>
        ← All activities
      </button>
      <h2>
        {scene.icon} {scene.title}
      </h2>
      {saving && state && (
        <p>
          ♥ {meter.hearts}/5 {meter.timer && " · Next heart in " + meter.timer}{" "}
          · 🔥 {state.streak} day streak
        </p>
      )}
      {!state && !error && <p>Opening mission…</p>}
      {q && (
        <>
          <p className="field-prompt">{q.prompt}</p>
          {q.speech && (
            <div className="field-audio">
              <label>
                Playback{" "}
                <select value={speed} onChange={(e) => T(+e.target.value)}>
                  <option value={1}>Natural</option>
                  <option value={0.72}>Slow</option>
                </select>
              </label>
              <label>
                Café ambience{" "}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={ambience}
                  onChange={(e) => M(+e.target.value)}
                />
              </label>
              {q.speech.split("|").map((line, i) => (
                <div key={line}>
                  <button onClick={() => listen(line, i)}>
                    ▶{" "}
                    {scene.key === "voices" ? ["Lola", "Pablo"][i] : "Customer"}
                  </button>
                  {caption &&
                    line.split(" ").map((w, j) => (
                      <button
                        key={j}
                        className={active === w ? "selected" : ""}
                        onClick={() => speak(w, scene.language, speed)}
                      >
                        {w}
                      </button>
                    ))}
                </div>
              ))}
              <button onClick={() => C(!caption)}>
                {caption ? "Hide transcript" : "Show transcript"}
              </button>
            </div>
          )}
          {scene.key === "bakery" && (
            <details>
              <summary>Explore the display</summary>
              {[
                "🥖 Barra de pan · loaf",
                "🥐 Cruasán · croissant",
                "🍰 Tarta · cake",
              ].map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    V(x);
                    speak(x.split(" · ")[0].slice(3));
                  }}
                >
                  {x.split(" · ")[0]}
                </button>
              ))}
              <p>{value}</p>
            </details>
          )}
          {q.kind === "typed" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act(value);
              }}
            >
              <input
                required
                maxLength={256}
                placeholder="Write your reply…"
                aria-label="Your reply"
                value={value}
                onChange={(e) => V(e.target.value)}
              />
              <button disabled={busy || !value.trim()}>Check reply</button>
            </form>
          ) : q.kind === "order" ? (
            <>
              <p>{words.join(" ") || "Tap words in order."}</p>
              {q.options.map((w) => (
                <button
                  key={w}
                  disabled={words.includes(w)}
                  onClick={() => W([...words, w])}
                >
                  {w}
                </button>
              ))}
              <button onClick={() => W([])}>Reset</button>
              <button
                disabled={busy || words.length !== q.options.length}
                onClick={() => act(words.join(" "))}
              >
                Check sentence
              </button>
            </>
          ) : (
            <div className="field-options">
              {q.options.map((x) => (
                <button key={x} disabled={busy} onClick={() => act(x)}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <label>
            <input
              type="checkbox"
              checked={guess}
              onChange={(e) => G(e.target.checked)}
            />{" "}
            I’m guessing · review this later
          </label>
          {saving && state ? (
            <HintButton
              key={state.position}
              path={
                "/hints/field/" +
                id +
                "/" +
                state.position +
                "?scene=" +
                encodeURIComponent(scene.key)
              }
              disabled={busy}
            />
          ) : (
            <p>
              <a href="/learn/">Enable saved learning</a> to use your three
              rechargeable hints.
            </p>
          )}
        </>
      )}
      {state?.last && (
        <p role="status" className="field-feedback">
          <b>{state.last.correct ? "Correct." : "Try again."}</b>{" "}
          {state.last.reason}
        </p>
      )}
      {state?.done && (
        <>
          {award > 0 && <p>+{award} XP · Unit final complete</p>}
          <h3>{saved ? "Passport stamped" : "Mission complete"}</h3>
          {saving && !saved && (
            <button
              disabled={busy}
              onClick={() => persist(entries).catch((e) => E(e.message))}
            >
              Save stamp
            </button>
          )}
          {!saving && (
            <p>
              <a href="/?auth=signup">Create an account</a> to collect stamps on
              future trips.
            </p>
          )}
          <p>Choose tomorrow’s challenge</p>
          {["rail", "menu"].map((k) => (
            <button key={k} onClick={() => plan(k)}>
              {k === "rail" ? "Catch the train" : "Lunch for six euros"}
            </button>
          ))}
          <button onClick={close}>Back to field guide</button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
