"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Flag,
  Globe2,
  MapPin,
  Play,
} from "lucide-react";
import { api, type Dashboard } from "../lib/api";
import { Brand, Modal } from "./Chrome";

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
type Mode = "login" | "signup";
type Sample = { prompt: string; text: string; options: string[] };

function AccountForm({
  mode,
  setMode,
  course,
  close,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  course: Course;
  close: () => void;
}) {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false),
    [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const signup = mode === "signup";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/auth/" + mode, "POST", {
        username: username.trim(),
        password,
        ...(signup
          ? { course_id: course.id, adult: agree, accepted: agree }
          : {}),
      });
      location.assign("/field/");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={signup ? "Create your account" : "Welcome back"}
      close={close}
      icon={<Compass />}
    >
      <p>
        {signup
          ? `Start your own ${course.name} path at 0 XP and save progress across devices. Guest progress stays with the demo.`
          : "Log in to continue your learning path."}
      </p>
      <form className="account-form" onSubmit={submit}>
        <label>
          Username
          <input
            required
            autoComplete="username"
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9_]{3,32}"
            title="3–32 letters, numbers or underscores"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        {signup && (
          <small>
            Use a nickname with 3–32 letters, numbers or underscores.
          </small>
        )}
        <label>
          Password
          <span className="password-box">
            <input
              required
              type={visible ? "text" : "password"}
              minLength={signup ? 12 : 1}
              maxLength={128}
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {signup && (
          <>
            <small>
              Use at least 12 characters. Keep your password somewhere safe.
              This demo has no email recovery.
            </small>
            <label className="agree">
              <input
                required
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
              />
              <span>
                I’m 18 or older and accept the{" "}
                <a href="/policies/" target="_blank" rel="noreferrer">
                  privacy policy and terms
                </a>
                .
              </span>
            </label>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary wide" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}{" "}
          <ArrowRight size={16} />
        </button>
      </form>
      <button
        className="mode-switch"
        onClick={() => setMode(signup ? "login" : "signup")}
      >
        {signup ? "Already registered? Log in" : "New to Lingovia? Sign up"}
      </button>
    </Modal>
  );
}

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
          <p>{sample.prompt}</p>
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
  const [mode, setMode] = useState<Mode | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const panel = useRef<HTMLElement>(null);
  function choose(language: number) {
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
        if (!current.username && (form === "login" || form === "signup"))
          setMode(form);
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [retry]);
  const course = courses.find((c) => c.id === id);
  async function enter() {
    if (!course || busy) return;
    setBusy(true);
    setError("");
    try {
      if (account?.consented) await api("/courses/" + id + "/select", "POST");
      location.assign("/learn/?course=" + id);
    } catch (e) {
      setError((e as Error).message);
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
            {account?.username ? (
              <a className="secondary" href="/learn/">
                {account.username}’s path <ArrowRight size={16} />
              </a>
            ) : (
              <>
                <button
                  className="secondary"
                  disabled={!course}
                  onClick={() => setMode("login")}
                >
                  Log in
                </button>
                <button
                  className="primary"
                  disabled={!course}
                  onClick={() => setMode("signup")}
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
            Pick a course, see what you’ll learn, and try your first question.
          </p>
          {account?.username && <a className="field-invite" href="/field/">
            🧭 Explore Passport adventures <span>→</span>
          </a>}
          <a className="tour-entry" href="/guides/">Watch the tour</a>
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
              {courses.map((c) => (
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
                    <small lang={c.locale}>{c.native}</small>
                  </span>
                  {id === c.id && (
                    <i>
                      <Check size={14} />
                    </i>
                  )}
                </button>
              ))}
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
                <img src="/art/pip.webp" alt="Pip the fox with a travel pack" />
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
                  onClick={enter}
                >
                  {busy
                    ? "Opening…"
                    : account?.username
                      ? "Open course"
                      : "Explore as a guest"}{" "}
                  <ArrowRight size={17} />
                </button>
                {!account?.username && (
                  <button
                    className="mode-switch"
                    onClick={() => setMode("signup")}
                  >
                    Create an account to save across devices
                  </button>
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
          course={course}
          close={() => setMode(null)}
        />
      )}
    </div>
  );
}
