import { useState, useEffect, useRef } from "react";
import { api } from "../lib/api";
import { type Scene, type Entry, speak } from "../lib/field";
import { useHearts } from "../lib/hearts";
import { HintButton } from "./HintButton";
import { PassportSeal } from "./TravelDetails";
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
import { usePassport } from "../lib/passport";
export function FieldMission({
  scene,
  saving,
  finish,
  close,
  plan,
  viewJournal,
}: {
  scene: Scene;
  saving: boolean;
  finish: () => Promise<void>;
  close: () => void;
  plan: (key: string) => Promise<void>;
  viewJournal: () => void;
}) {
  const { t, course, labels } = usePassport();
  const [id] = useState(() => crypto.randomUUID()),
    [entries, setEntries] = useState<Entry[]>([]),
    [state, S] = useState<State | null>(null),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [value, V] = useState(""),
    [guess, G] = useState(false),
    [caption, C] = useState(false),
    [words, W] = useState<string[]>([]),
    [stampDay, setStampDay] = useState(""),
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
    const isCafe = /cafe|bakery|menu/i.test(scene.key);
    const isStation = /rail|station/i.test(scene.key);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1;
      // Shape texture per location: deeper rumble at the station, warm chatter + steam at the café
      last = isStation
        ? (last + 0.04 * white) / 1.02
        : isCafe
          ? (last + 0.07 * white) / 1.04
          : (last + 0.055 * white) / 1.03;
      const harmonic = isStation
        ? 0.02 * Math.sin((i / ctx.sampleRate) * 2 * Math.PI * 110)
        : isCafe
          ? 0.012 * Math.sin((i / ctx.sampleRate) * 2 * Math.PI * 330)
          : 0.01 * Math.sin((i / ctx.sampleRate) * 2 * Math.PI * 220);
      samples[i] = last + harmonic;
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = isCafe ? 950 : isStation ? 480 : 720;
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = ambience / 150;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return () => {
      source.stop();
      void ctx.close();
    };
  }, [ambience, scene.key]);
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
    const result = await api<{ awarded: number; day: string }>("/field/finish", "POST", {
      key: scene.key,
      id,
      entries: history,
    });
    setStampDay(result.day);
    setAward(result.awarded);
    await finish();
  }
  const q = saving && meter.hearts === 0 ? null : state?.question;
  function listen(line: string, index: number) {
    audio.current?.pause();
    const a = new Audio(
      "/audio/passport/" +
        course.id +
        "/" +
        (line === t("A coffee, please.") ? "coffee" : "tea") +
        (index === 1 ? "2" : "") +
        ".wav",
    );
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
      <button onClick={close}>← {t("Back")}</button>
      <h2>
        {scene.icon} {scene.title}
      </h2>
      {state && (
        <p>
          ♥ {meter.hearts}/5{" "}
          {meter.timer && " · " + t("Next heart") + " " + meter.timer} · 🔥{" "}
          {state.streak} {t("Streak")}
        </p>
      )}
      {!state && !error && <p>{t("Loading…")}</p>}
      {q && (
        <>
          <p className="field-prompt">{q.prompt}</p>
          {q.speech && (
            <div className="field-audio">
              <label>
                {t("Slow")}{" "}
                <input
                  type="checkbox"
                  checked={speed < 1}
                  onChange={(e) => T(e.target.checked ? 0.72 : 1)}
                />
              </label>
              <label>
                ☕{" "}
                <input
                  aria-label={t("Café")}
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
                    ▶ {t("Listen")} {i + 1}
                  </button>
                  {caption &&
                    line.split(" ").map((w, j) => (
                      <button
                        key={j}
                        className={active === w ? "selected" : ""}
                        onClick={() => speak(w, course.locale, speed)}
                      >
                        {w}
                      </button>
                    ))}
                </div>
              ))}
              <button onClick={() => C(!caption)}>{t("Transcript")}</button>
            </div>
          )}
          {scene.key.endsWith("-bakery") && (
            <details>
              <summary>{t("Bakery")}</summary>
              {["Bread", "Croissant", "Cake"].map((w, i) => (
                <button key={w} onClick={() => speak(t(w), course.locale)}>
                  {["🥖", "🥐", "🍰"][i]} {t(w)}
                </button>
              ))}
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
                aria-label={t("Your answer")}
                placeholder={t("Your answer")}
                value={value}
                onChange={(e) => V(e.target.value)}
              />
              <button disabled={busy || !value.trim()}>
                {t("Check answer")}
              </button>
            </form>
          ) : q.kind === "order" ? (
            <>
              <p>{words.join(" ")}</p>
              {q.options.map((w) => (
                <button
                  key={w}
                  disabled={words.includes(w)}
                  onClick={() => W([...words, w])}
                >
                  {w}
                </button>
              ))}
              <button onClick={() => W([])}>{t("Reset")}</button>
              <button
                disabled={busy || words.length !== q.options.length}
                onClick={() => act(words.join(" "))}
              >
                {t("Check answer")}
              </button>
            </>
          ) : (
            <div className="field-options">
              {q.options.map((o) => (
                <button key={o} disabled={busy} onClick={() => act(o)}>
                  {o}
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
            {t("I guessed")}
          </label>
          {state && (
            <HintButton
              key={state.position}
              labels={labels}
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
          )}
        </>
      )}
      {state?.last && (
        <p role="status" className="field-feedback">
          <b>{t(state.last.correct ? "Correct" : "Try again")}</b> ·{" "}
          {state.last.reason}
        </p>
      )}
      {state?.done && (
        <>
          <h3>{t(stampDay ? "Passport stamped" : "Done")}</h3>
          {stampDay && (
            <div className="mission-seal">
              <PassportSeal courseId={course.id} locale={course.locale} day={stampDay} title={scene.title} icon={scene.icon} fresh />
              <button onClick={viewJournal}>{t("Travel journal")}</button>
            </div>
          )}
          {award > 0 && <p>+{award} XP</p>}
          {!stampDay && (
            <button onClick={() => persist(entries).catch(() => E("retry"))}>
              {t("Save")}
            </button>
          )}
          <p>{t("Tomorrow’s challenge")}</p>
          {["rail", "menu"].map((k, i) => (
            <button key={k} onClick={() => plan(k)}>
              {t(["Catch the train", "Choose from a menu"][i])}
            </button>
          ))}
          <button onClick={close}>{t("Back")}</button>
        </>
      )}
      {error && <p role="alert">{t("Please try again.")}</p>}
    </section>
  );
}
