import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleCheck,
  Heart,
  PartyPopper,
  RotateCcw,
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
import { Brand, Modal } from "./Chrome";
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
  const [speaking, setSpeaking] = useState(false);
  const retryId = useRef("");
  const inFlight = useRef(false);
  const shown = feedback?.session ?? session;
  const item = session.exercise;
  const targetLocale = localeForLanguage(session.language);

  function readPrompt(rate = 0.92) {
    if (!item || !hasSpeech()) return;
    setSpeaking(true);
    const parts = [{ text: item.prompt, lang: "en-US", rate: 0.95 }];
    if (item.text) {
      parts.push({
        text: item.text,
        lang: item.kind === "typed" ? "en-US" : targetLocale,
        rate,
      });
    }
    if (!speakSequence(parts, () => setSpeaking(false))) setSpeaking(false);
  }

  function readSlow() {
    if (!item || !hasSpeech()) return;
    setSpeaking(true);
    const line = item.text || item.prompt;
    const lang = item.text && item.kind !== "typed" ? targetLocale : "en-US";
    if (!speakText(line, lang, 0.72, () => setSpeaking(false)))
      setSpeaking(false);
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
  const empty = shown.status === "empty";
  return (
    <div className="player">
      <header className="lesson-header">
        <button onClick={() => setLeave(true)} className="brand-button">
          <Brand />
        </button>
        <span>{session.language} course</span>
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
                <button
                  type="button"
                  className="secondary audio-btn"
                  onClick={readSlow}
                >
                  Slow (0.7×)
                </button>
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
              <h1>All five, nicely done!</h1>
              <p>Finish your lesson to save your progress.</p>
            </div>
          )}
        </section>
      </main>
      <footer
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
                    ? "That’s correct."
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
                        0.85,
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
                  ? "Choose your answer, then check it."
                  : "Ready to finish?"}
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
      </footer>
      {finished && (
        <Modal
          title="Lesson complete!"
          close={exit}
          icon={<PartyPopper size={32} />}
        >
          <div className="confetti" aria-hidden="true">
            ✦　✧　✦
          </div>
          <img className="reward-fox" src="/art/pip.webp" alt="" />
          <p>
            {session.total_xp} total XP · Leaderboard position #{session.rank}
          </p>
          <p>Choose tomorrow’s field mission</p>
          {["rail", "cafe"].map((k) => (
            <button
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
          {planned && (
            <p role="status">
              Saved in your <a href="/field/">travel journal</a>.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <p>
            You finished <b>{session.title}</b>.
          </p>
          <div className="reward">
            <Zap size={20} fill="currentColor" />
            {session.awarded ? `+${session.awarded} XP` : "Practice complete"}
          </div>
          <button className="primary wide" onClick={exit}>
            Back to learning path <ArrowRight size={17} />
          </button>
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
          <button className="primary wide" onClick={exit}>
            Return to path
          </button>
        </Modal>
      )}
      {session.status === "closed" && (
        <Modal title="Lesson closed" close={exit}>
          <p>Another lesson was started for this learner.</p>
          <button className="primary wide" onClick={exit}>
            Back to path
          </button>
        </Modal>
      )}
      {leave && !finished && !empty && (
        <Modal title="Back to the trail?" close={() => setLeave(false)}>
          <p>You can resume this lesson from its skill on the path.</p>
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
