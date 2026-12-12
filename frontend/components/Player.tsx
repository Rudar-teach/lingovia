import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleCheck,
  Gem,
  Heart,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { api, type Session, type Value, type Feedback } from "../lib/api";
import { useHearts } from "../lib/hearts";
import {
  hasSpeech,
  localeForLanguage,
  speakSequence,
  speakText,
  stopSpeaking,
} from "../lib/speech";
import { Brand, Modal, ThemeToggle, useTheme } from "./Chrome";
import { Exercises } from "./Exercises";
import { HintButton } from "./HintButton";

const kinds = {
  choice: "Multiple choice",
  bank: "Word bank",
  match: "Match pairs",
  blank: "Fill in the blank",
  typed: "Typed answer",
};

export function Player({
  initial,
  exit,
}: {
  initial: Session;
  exit: () => void;
}) {
  const [session, setSession] = useState(initial);
  const [value, setValue] = useState<Value | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [planned, setPlanned] = useState("");
  const [leave, setLeave] = useState(false);
  const [reset, setReset] = useState(0);
  const [audioOn, setAudioOn] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("lingovia-audio") !== "off"
      : true,
  );
  const [speed, setSpeed] = useState(1.5);
  const [speaking, setSpeaking] = useState(false);
  const [sprint, setSprint] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const { dark, toggleDark } = useTheme();
  const retryId = useRef("");
  const inFlight = useRef(false);
  const shown = feedback?.session ?? session;
  const item = session.exercise;
  const targetLocale = localeForLanguage(session.language);

  function readPrompt(rate = speed) {
    if (!item || !hasSpeech()) return;
    const parts = [{ text: item.prompt, lang: "en-US", rate }];
    if (item.text) {
      parts.push({
        text: item.text,
        lang: item.kind === "typed" ? "en-US" : targetLocale,
        rate,
      });
    }
    if (
      !speakSequence(
        parts,
        () => setSpeaking(false),
        () => setSpeaking(true),
      )
    ) {
      setSpeaking(false);
    }
  }

  function changeSpeed(next: number) {
    setSpeed(next);
    if (audioOn && item) readPrompt(next);
  }

  function toggleAudio() {
    const next = !audioOn;
    setAudioOn(next);
    try {
      localStorage.setItem("lingovia-audio", next ? "on" : "off");
    } catch {}
    if (!next) {
      stopSpeaking();
      setSpeaking(false);
    }
  }

  async function act() {
    if (inFlight.current) return;
    setError("");
    const readyToFinish = shown.position === shown.total;
    if (feedback && !readyToFinish) {
      setSession(feedback.session);
      setFeedback(null);
      setValue(null);
      setReset((n) => n + 1);
      retryId.current = "";
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      if (readyToFinish) {
        setSession(
          await api<Session>(`/sessions/${session.id}/complete`, "POST"),
        );
        setFeedback(null);
      } else if (item && value !== null) {
        retryId.current ||= crypto.randomUUID();
        const result = await api<Feedback>(
          `/sessions/${session.id}/answers`,
          "POST",
          { exercise_id: item.id, value, request_id: retryId.current },
        );
        setFeedback(result);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const meter = useHearts(shown.hearts, shown.next_heart_at);
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => stopSpeaking();
  }, []);
  useEffect(() => {
    if (!audioOn || !item) return;
    readPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, audioOn]);
  const finished = session.status === "completed";
  const earnedXp = session.awarded ?? 0;
  const empty = shown.status === "empty";
  useEffect(() => {
    if (!sprint || finished || empty) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprint, finished, empty]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (finished || empty || leave || session.status === "closed" || busy) return;
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
        if (e.key === "Enter" && !e.shiftKey && value !== null && !feedback) {
          e.preventDefault();
          void act();
        }
        return;
      }
      if (!feedback && item && (item.kind === "choice" || item.kind === "blank")) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < (item.options?.length ?? 0) && /^[1-4]$/.test(e.key)) {
          document.querySelectorAll<HTMLButtonElement>(".choices button.choice")[idx]?.click();
          return;
        }
      }
      if (
        e.key === "Enter" &&
        !(target instanceof HTMLButtonElement) &&
        !(target instanceof HTMLAnchorElement) &&
        (feedback || !item || value !== null)
      ) {
        e.preventDefault();
        void act();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="player">
      <header className="lesson-header">
        <button onClick={() => setLeave(true)} className="brand-button">
          <Brand />
        </button>
        <div className="lesson-header-meta">
          <span>{session.language} course</span>
          <ThemeToggle dark={dark} toggle={toggleDark} />
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-progress">
          <button
            onClick={() => setLeave(true)}
            className="icon-button"
            aria-label="Leave lesson"
          >
            <X />
          </button>
          <div
            className="lesson-meter"
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={session.total}
            aria-valuenow={shown.position}
          >
            <i
              style={{ width: (shown.position / session.total) * 100 + "%" }}
            />
          </div>
          <span title="Day streak">🔥 {shown.streak ?? 0}</span>
          {meter.timer && (
            <small aria-label="Time to next heart">{meter.timer}</small>
          )}
          <span className="stat heart">
            <Heart />
            {meter.hearts}
          </span>
          <button
            type="button"
            className={"secondary sprint-toggle" + (sprint ? " active" : "")}
            aria-pressed={sprint}
            title="Toggle 2-minute timed challenge"
            onClick={() => {
              if (!sprint) setSecondsLeft(120);
              setSprint((v) => !v);
            }}
          >
            <Timer size={15} />
            {sprint
              ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`
              : "Timed"}
          </button>
          <button
            type="button"
            className="icon-button audio-toggle"
            aria-pressed={audioOn}
            aria-label={
              audioOn ? "Mute audio instructions" : "Enable audio instructions"
            }
            title={
              audioOn ? "Audio instructions on" : "Audio instructions muted"
            }
            onClick={toggleAudio}
          >
            {audioOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
        <section className="question">
          <div className="eyebrow">
            {session.title} <span> / </span>{" "}
            {item
              ? `Exercise ${session.position + 1} of ${session.total}`
              : "Lesson review"}
          </div>
          {item ? (
            <>
              <h1>{item.prompt}</h1>
              <div className="question-tools">
                <button
                  type="button"
                  className="secondary audio-btn"
                  onClick={() => {
                    if (speaking) {
                      stopSpeaking();
                      setSpeaking(false);
                    } else {
                      readPrompt();
                    }
                  }}
                >
                  <Volume2 size={16} />{" "}
                  {speaking ? "Stop audio" : "Listen to instruction"}
                </button>
                <div className="speed-group" role="group" aria-label="Speed multiplier">
                  {[0.7, 1, 1.5].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      className={
                        "secondary audio-btn" + (speed === rate ? " active" : "")
                      }
                      aria-pressed={speed === rate}
                      onClick={() => changeSpeed(rate)}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
                {!feedback && (
                  <HintButton
                    key={item.id}
                    path={"/hints/lesson/" + session.id + "/" + item.id}
                    disabled={busy}
                  />
                )}
              </div>
              <span className="kind">{kinds[item.kind]}</span>
              <Exercises
                language={session.language}
                key={item.id + "-" + reset}
                item={item}
                disabled={busy || !!feedback}
                change={(v) => {
                  setValue(v);
                  retryId.current = "";
                }}
              />
            </>
          ) : (
            <div className="wrap-up">
              <img src="/art/pip.webp" alt="Pip celebrating" />
              <h1>{finished ? "Lesson complete" : "All exercises complete"}</h1>
              <p>{finished ? "Your progress is saved." : "Finish the lesson to save your progress."}</p>
            </div>
          )}
        </section>
      </main>
      {!finished && <footer
        className={
          "feedback " +
          (feedback ? (feedback.correct ? "correct" : "incorrect") : "")
        }
      >
        <div aria-live="polite">
          <div>
            {error ? (
              <p role="alert">{error}</p>
            ) : feedback ? (
              <>
                <h3>
                  {feedback.correct ? <CircleCheck /> : <RotateCcw />}
                  {feedback.correct ? "Nicely done!" : "Let’s try that again"}
                </h3>
                <p>
                  {feedback.correct
                    ? item?.kind === "bank" && item.text
                        ? item.text + " → " + feedback.solution
                        : "That’s correct."
                    : "Correct answer: " + feedback.solution}{" "}
                  <button
                    type="button"
                    className="text-link inline-audio"
                    onClick={() =>
                      speakText(
                        feedback.solution,
                        item && (item.kind === "blank" || item.kind === "typed")
                          ? targetLocale
                          : "en-US",
                        speed,
                      )
                    }
                  >
                    <Volume2 size={14} /> Hear answer
                  </button>
                </p>
              </>
            ) : (
              <span className="footer-hint">
                {item
                  ? "Pick your answer and tap Check answer when ready."
                  : "One tap away from your XP!"}
              </span>
            )}
          </div>
          <button
            className="primary"
            disabled={busy || (!feedback && !!item && value === null)}
            onClick={act}
          >
            {busy
              ? "Saving…"
              : feedback
                ? feedback.correct
                  ? "Continue"
                  : "Try again"
                : item
                  ? "Check answer"
                  : "Finish lesson"}
            <ArrowRight size={17} />
          </button>
        </div>
      </footer>}
      {finished && (
        <Modal
          className="modal-complete"
          title="Lesson complete!"
          close={exit}
          icon={<PartyPopper size={22} />}
        >
          <div className="completion-hero">
            <img className="reward-fox" src="/art/pip.webp" alt="" />
            <div className={"reward" + (earnedXp > 0 ? "" : " replay")}>
              <Zap size={18} fill="currentColor" />
              {earnedXp > 0 ? `+${earnedXp} XP` : "0 XP"}
            </div>
          </div>
          <div className="completion-meta">
            <p className="completion-lesson">
              You finished <b>{session.title}</b>.
            </p>
            <p className="completion-stats">
              {session.total_xp} total XP · Leaderboard position #{session.rank}
            </p>
          </div>
          {(typeof session.daily_xp === "number" &&
            typeof session.goal === "number") ||
          session.next_skill ? (
            <div className="reward-summary">
              {typeof session.daily_xp === "number" &&
                typeof session.goal === "number" && (
                  <div className="completion-goal">
                    <div>
                      <span>Daily goal</span>
                      <b>
                        {session.daily_xp} / {session.goal} XP
                      </b>
                    </div>
                    <div
                      className="meter"
                      role="progressbar"
                      aria-label="Updated daily XP goal"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.min(
                        100,
                        Math.round((session.daily_xp / session.goal) * 100),
                      )}
                    >
                      <i
                        style={{
                          width:
                            Math.min(
                              100,
                              Math.round((session.daily_xp / session.goal) * 100),
                            ) + "%",
                        }}
                      />
                    </div>
                  </div>
                )}
              {session.next_skill && (
                <div className="unlocked-pill" role="status">
                  <Sparkles size={16} />
                  Unlocked next: <b>{session.next_skill}</b>
                </div>
              )}
            </div>
          ) : null}
          {error && (
            <p className="completion-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary wide completion-cta" onClick={exit}>
            Back to learning path <ArrowRight size={17} />
          </button>
          <div className="completion-mission">
            <p className="completion-mission-title">
              <span className="mission-optional">Optional</span>
              Choose tomorrow’s field mission
            </p>
            <div className="completion-mission-actions">
              {["rail", "cafe"].map((k) => (
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={planned === k}
                  key={k}
                  onClick={async () => {
                    try {
                      await api("/field/note", "POST", {
                        name: "tomorrow",
                        value: k,
                      });
                      setPlanned(k);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  {k === "rail" ? "Train station" : "Café conversation"}
                </button>
              ))}
            </div>
            {planned && (
              <p className="completion-mission-status" role="status">
                Saved in your <a href="/field/">travel journal</a>.
              </p>
            )}
          </div>
        </Modal>
      )}
      {empty && (
        <Modal
          title="Out of hearts"
          close={exit}
          icon={<Heart fill="#ee667c" stroke="#dc5268" />}
        >
          <p>
            {meter.hearts
              ? "A heart is ready. Restart the lesson from your path."
              : "Next heart in " +
                meter.timer +
                ". One heart returns every five minutes."}
          </p>
          {error && <p role="alert">{error}</p>}
          {!meter.hearts && (
            <button
              type="button"
              className="secondary wide"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await api("/hearts/gems-refill", "POST");
                  exit();
                } catch (e) {
                  setError((e as Error).message);
                  setBusy(false);
                }
              }}
            >
              <Gem size={16} /> Refill hearts (50 gems)
            </button>
          )}
          <button className="primary wide" onClick={exit}>
            Return to path
          </button>
        </Modal>
      )}
      {session.status === "closed" && (
        <Modal title="Lesson closed" close={exit}>
          <p>Looks like you started another lesson in a different tab.</p>
          <button className="primary wide" onClick={exit}>
            Back to path
          </button>
        </Modal>
      )}
      {leave && !finished && !empty && (
        <Modal title="Back to the trail?" close={() => setLeave(false)}>
          <p>
            You’re doing great! If you step away now, you can pick right back up
            from the path anytime.
          </p>
          <button className="primary wide" onClick={() => setLeave(false)}>
            Keep learning
          </button>
          <button className="secondary wide" onClick={exit}>
            Leave lesson
          </button>
        </Modal>
      )}
    </div>
  );
}
