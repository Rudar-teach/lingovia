"use client";
import {adventureNames} from "../lib/passport";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Flag,
  Globe2,
  MapPin,
  Play,
  Volume2,
} from "lucide-react";
import { api, type Dashboard } from "../lib/api";
import { speakSequence } from "../lib/speech";
import { AccountForm, type AuthMode } from "./AccountForm";
import { Brand, ThemeToggle, useTheme } from "./Chrome";

type Course = {
  id: number;
  name: string;
  native: string;
  locale: string;
  flag: string;
  lessons: number;
  exercises: number;
  goals: string[];
};
type Sample = { prompt: string; text: string; options: string[] };

function TryQuestion({ course }: { course: Course }) {
  const [sample, setSample] = useState<Sample | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    answer: string;
  } | null>(null);
  async function tryIt(value?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    const path = "/courses/" + course.id + "/sample";
    try {
      if (value) setFeedback(await api(path, "POST", { value }));
      else setSample(await api(path));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sample-box">
      {sample ? (
        <>
          <p>
            {sample.prompt}{" "}
            <button
              type="button"
              className="text-link inline-audio"
              onClick={() =>
                speakSequence([
                  { text: sample.prompt, lang: "en-US", rate: 0.95 },
                  { text: sample.text, lang: course.locale, rate: 0.85 },
                ])
              }
            >
              <Volume2 size={14} /> Listen
            </button>
          </p>
          <h3 lang={course.locale}>{sample.text}</h3>
          <div className="sample-options">
            {sample.options.map((v) => (
              <button
                disabled={busy || !!feedback}
                key={v}
                onClick={() => tryIt(v)}
              >
                {v}
              </button>
            ))}
          </div>
          {feedback && (
            <p className="sample-result" role="status">
              {feedback.correct
                ? "Correct!"
                : `The answer is “${feedback.answer}”.`}{" "}
              <button onClick={() => setFeedback(null)}>Try again</button>
            </p>
          )}
        </>
      ) : (
        <button
          className="sample-trigger"
          disabled={busy}
          onClick={() => tryIt()}
        >
          <Play size={16} fill="currentColor" />{" "}
          {busy ? "Loading…" : "Try a sample question"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function Welcome() {
  const [courses, setCourses] = useState<Course[]>([]),
    [id, setId] = useState(2),
    [account, setAccount] = useState<Dashboard | null>(null);
  const [mode, setMode] = useState<AuthMode | null>(null),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const navigationVersion = useRef(0);
  // Serialize writes that can update the same demo cookie.
  const navigationQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    function resetNavigation() {
      navigationVersion.current++;
      setBusy(false);
    }
    window.addEventListener("pageshow", resetNavigation);
    return () => {
      navigationVersion.current++;
      window.removeEventListener("pageshow", resetNavigation);
    };
  }, []);
  function choose(language: number) {
    navigationVersion.current++;
    setBusy(false);
    setError("");
    setId(language);
    if (matchMedia("(max-width:760px)").matches) {
      panel.current?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    }
  }
  useEffect(() => {
    if (
      location.hash &&
      /^#(learn|league|profile|lesson\/)/.test(location.hash)
    ) {
      location.replace("/learn/" + location.hash);
      return;
    }
    let active = true;
    setError("");
    Promise.all([api<Course[]>("/courses"), api<Dashboard>("/dashboard")])
      .then(([list, current]) => {
        if (!active) return;
        setCourses(list);
        setAccount(current);
        const params = new URLSearchParams(location.search),
          spec = Number(params.get("course"));
        setId(
          list.some((c) => c.id === spec)
            ? spec
            : current.consented
              ? current.course.id
              : 2,
        );
        const form = params.get("auth");
        if (
          !current.cloud_unavailable &&
          (!current.username || current.demo) &&
          (form === "login" || form === "signup" || form === "required")
        ) {
          if (form === "required") {
            setNotice("Sign in first to start learning.");
            setMode("signup");
          } else {
            setNotice("");
            setMode(form);
          }
        }
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [retry]);
  const course = courses.find((c) => c.id === id);
  const signedIn = Boolean(account?.username && !account?.demo);
  const { dark, toggleDark } = useTheme();
  const storagePaused = account?.cloud_unavailable || account?.temporary;

  function navigate(courseId: number) {
    const ticket = ++navigationVersion.current;
    setBusy(true);
    setError("");
    navigationQueue.current = navigationQueue.current.then(async () => {
      if (ticket !== navigationVersion.current) return;
      try {
        await api("/courses/" + courseId + "/select", "POST");
        if (ticket === navigationVersion.current) {
          location.assign("/learn/?course=" + courseId + "#learn");
        }
      } catch (error) {
        if (ticket === navigationVersion.current) setError((error as Error).message);
      } finally {
        if (ticket === navigationVersion.current) setBusy(false);
      }
    });
  }

  function enter() {
    if (!course || busy) return;
    if (!signedIn) {
      setNotice(`Sign in first to start learning ${course.name}.`);
      setMode("signup");
      return;
    }
    navigate(course.id);
  }

  async function tryDemo() {
    if (!course || busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/auth/demo", "POST", { course_id: course.id });
      location.assign("/learn/?course=" + course.id + "#learn");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="welcome">
      <header className="welcome-nav">
        <div>
          <a aria-label="Lingovia home" href="/">
            <Brand />
          </a>
          <nav aria-label="Account">
            <ThemeToggle dark={dark} toggle={toggleDark} />
            {storagePaused ? null : signedIn ? (
              <a className="secondary" href="/learn/">
                {account!.username}’s path <ArrowRight size={16} />
              </a>
            ) : (
              <>
                {account?.demo && (
                  <a className="secondary" href="/learn/#learn">
                    Demo path <ArrowRight size={16} />
                  </a>
                )}
                <button
                  className="secondary"
                  disabled={!course}
                  onClick={() => {
                    setNotice("");
                    setMode("login");
                  }}
                >
                  Log in
                </button>
                <button
                  className="primary"
                  disabled={!course}
                  onClick={() => {
                    setNotice("");
                    setMode("signup");
                  }}
                >
                  Sign up
                </button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="welcome-main">
        <div className="welcome-heading">
          <div className="atlas-symbol">
            <Globe2 size={27} />
          </div>
          <h1>Which language would you like to learn?</h1>
          <p>
            Pick a language, hear how it sounds, and master your first phrase in
            under a minute.
          </p>
          {storagePaused && (
            <p role="status">Saved accounts are temporarily unavailable (cloud storage paused). Browser demo progress stays in this browser for 24 hours.</p>
          )}
          <div className="welcome-actions">
            {(!signedIn || storagePaused) && (
              <button
                type="button"
                className="primary"
                disabled={!course || busy}
                onClick={tryDemo}
              >
                <Play size={16} fill="currentColor" />
                {busy ? "Opening demo…" : storagePaused ? "Try browser demo" : "Try demo"}
              </button>
            )}
            {signedIn && (
              <a className="field-invite" href="/field/">
                🧭 {adventureNames[account!.course.id]} <span>→</span>
              </a>
            )}
            <a className="tour-entry" href="/guides/">
              <Play size={15} fill="currentColor" aria-hidden="true" />
              <span>Video &amp; audio guides</span>
            </a>
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}{" "}
            <button onClick={() => setRetry((v) => v + 1)}>Retry</button>
          </p>
        )}
        {course ? (
          <div className="catalog-layout">
            <section className="language-cards" aria-label="Choose a language">
              {courses.map((c) => {
                const prog = signedIn
                  ? account?.course_progress?.find((p) => p.course_id === c.id)
                  : undefined;
                return (
                  <button
                    key={c.id}
                    className={"language-card " + (id === c.id ? "chosen" : "")}
                    aria-pressed={id === c.id}
                    onClick={() => choose(c.id)}
                  >
                    <img
                      src={"/flags/" + c.flag + ".webp"}
                      alt=""
                      width="58"
                      height="44"
                    />
                    <span>
                      <b>{c.name}</b>
                      <small lang={c.locale}>
                        {c.native}
                        {prog && prog.completed > 0
                          ? ` · ${prog.completed}/${prog.total} skills`
                          : ""}
                      </small>
                    </span>
                    {id === c.id && (
                      <i>
                        <Check size={14} />
                      </i>
                    )}
                  </button>
                );
              })}
            </section>
            <section
              ref={panel}
              className="course-ticket"
              aria-label={course.name + " course preview"}
            >
              <div className="ticket-cover">
                <div className="ticket-map">
                  <MapPin size={22} />
                </div>
                <span>
                  <Flag size={14} /> Beginner
                </span>
                <h2>{course.name}</h2>
                <p>
                  {course.lessons} lessons · {course.exercises} exercises
                </p>
                <img src="/art/pip.webp" width="105" height="105" decoding="async" alt="Pip the fox with a travel pack" />
              </div>
              <div className="ticket-body">
                <h3>
                  <BookOpen size={18} /> What you’ll learn
                </h3>
                <ul>
                  {course.goals.map((g) => (
                    <li key={g}>
                      <Check size={16} />
                      {g}
                    </li>
                  ))}
                </ul>
                <TryQuestion key={id} course={course} />
                <button
                  className="primary wide"
                  disabled={busy}
                  onClick={storagePaused ? tryDemo : enter}
                >
                  {busy
                    ? "Opening…"
                    : storagePaused
                      ? "Try browser demo"
                      : signedIn
                        ? "Open course"
                      : "Start learning"}{" "}
                  <ArrowRight size={17} />
                </button>
                {!signedIn && !storagePaused && (
                  <>
                  <button type="button" className="secondary wide" disabled={busy} onClick={tryDemo}>
                    Try demo in {course.name}
                  </button>
                  <button
                    className="mode-switch"
                    onClick={() => {
                      setNotice("");
                      setMode("login");
                    }}
                  >
                    Already have an account? Log in
                  </button>
                  </>
                )}
              </div>
            </section>
          </div>
        ) : (
          !error && (
            <div
              className="catalog-skeleton"
              aria-label="Loading courses"
              aria-busy="true"
            />
          )
        )}
      </main>
      <footer className="welcome-footer">
        <a href="/policies/">Privacy & terms</a>
      </footer>
      {course && mode && (
        <AccountForm
          key={mode}
          mode={mode}
          setMode={setMode}
          courseId={course.id}
          courseName={course.name}
          notice={notice}
          isDemo={Boolean(account?.demo)}
          redirectTo={notice ? "/learn/" : "/field/"}
          close={() => {
            setMode(null);
            setNotice("");
          }}
        />
      )}
    </div>
  );
}
