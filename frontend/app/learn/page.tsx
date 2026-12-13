"use client";
import {adventureNames} from "../../lib/passport";

import { useCallback, useEffect, useRef, useState } from "react";
import { artForUnit, StreakWeek } from "../../components/TravelDetails";
import { useHearts } from "../../lib/hearts";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Gem,
  Heart,
  LockKeyhole,
  Map,
  Play,
  Settings,
  Shield,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { api, type Dashboard, type Session, type Skill } from "../../lib/api";
import { AccountForm, type AuthMode } from "../../components/AccountForm";
import {
  Avatar,
  Brand,
  GuideButton,
  Header,
  Modal,
  ThemeToggle,
  useTheme,
  type Page,
} from "../../components/Chrome";
import { LearningPath, PathHeading } from "../../components/Path";
import { BoardRows, Sidebar, TimedBoardRows } from "../../components/Sidebar";
const Player = dynamic(() =>
  import("../../components/Player").then((m) => m.Player),
);
const Privacy = dynamic(() =>
  import("../../components/Privacy").then((m) => m.Privacy),
);

export default function Home() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [page, setPage] = useState<Page>("learn");
  const [unit, setUnit] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [modal, setModal] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [gateError, setGateError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const pendingSkill = useRef<{ skill: Skill; mode: "normal" | "timed" | "legendary" } | null>(null);
  const started = useRef<Session | null>(null);
  const measured = useRef(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const { dark, toggleDark } = useTheme();
  async function refillWithGems() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/hearts/gems-refill", "POST");
      setModal("");
      setToast("Hearts refilled! 5/5 hearts ready.");
      setReload((v) => v + 1);
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(
      () => setQuery(search.trim().toLocaleLowerCase()),
      160,
    );
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let current = true;
    let version = 0;
    async function route() {
      const ticket = ++version;
      const hash = location.hash.slice(1);
      setModal("");
      setError("");
      try {
        const id = hash.startsWith("lesson/") ? hash.slice(7) : null;
        if (id && started.current?.id === id) {
          setSession(started.current);
          started.current = null;
          return;
        }
        const [dashboard, loaded] = await Promise.all([
          api<Dashboard>(
            "/dashboard?course_id=" +
              (Number(new URLSearchParams(location.search).get("course")) || 1),
          ),
          id ? api<Session>("/sessions/" + id) : null,
        ]);
        started.current = null;
        if (!current || version !== ticket) return;
        setData(dashboard);
        setSession(loaded);
        const nextUnit = dashboard.units.findIndex((u) =>
          u.skills.some((s) => s.status === "available"),
        );
        setUnit(nextUnit < 0 ? dashboard.units.length - 1 : nextUnit);
        setPage(hash === "league" || hash === "profile" ? hash : "learn");
        if (!loaded) window.scrollTo(0, 0);
      } catch (err) {
        if (current && version === ticket) setError((err as Error).message);
      }
    }
    route();
    window.addEventListener("hashchange", route);
    return () => {
      current = false;
      window.removeEventListener("hashchange", route);
    };
  }, [reload]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3300);
    return () => clearTimeout(timer);
  }, [toast]);
  const go = useCallback((p: Page) => {
    location.hash = p;
  }, []);
  const meter = useHearts(data?.learner.hearts, data?.learner.next_heart_at);
  async function startDemo() {
    if (busy || !data) return;
    setBusy(true);
    setGateError("");
    try {
      await api("/auth/demo", "POST", { course_id: data.course.id });
      setReload((v) => v + 1);
    } catch (err) {
      setGateError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function launchLesson(lessonId: number, body?: object) {
    const result = await api<Session>(`/lessons/${lessonId}/start`, "POST", body);
    started.current = result;
    location.hash = "lesson/" + result.id;
  }
  async function start(
    s: Skill,
    modeOrAccepted: boolean | "normal" | "timed" | "legendary" = "normal",
    acceptedArg = false,
  ) {
    const mode = typeof modeOrAccepted === "string" ? modeOrAccepted : "normal";
    const accepted =
      typeof modeOrAccepted === "boolean" ? modeOrAccepted : acceptedArg;
    if (busy) return;
    if (!data?.username) {
      setAuthMode("signup");
      return;
    }
    if (s.status === "locked") {
      setToast("Complete the previous skill to unlock " + s.title + ".");
      return;
    }
    if (meter.hearts === 0) {
      setModal("hearts");
      return;
    }
    if (!accepted && !data?.consented) {
      pendingSkill.current = { skill: s, mode };
      setModal("privacy");
      return;
    }
    setBusy(true);
    try {
      const duration =
        data?.metrics && !measured.current
          ? performance.getEntriesByType("navigation")[0]?.duration
          : 0;
      const body =
        duration || mode !== "normal"
          ? {
              ...(duration ? { duration_ms: Math.min(120000, Math.round(duration)) } : {}),
              ...(mode !== "normal" ? { mode } : {}),
            }
          : undefined;
      await launchLesson(s.lesson_id, body);
      if (duration) measured.current = true;
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <main className="load-screen">
        <Brand />
        <h1>Couldn’t load your trail</h1>
        <p>{error}</p>
        <button
          className="primary"
          onClick={() => {
            location.hash = "learn";
            setReload((v) => v + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  if (!data)
    return (
      <main
        className="shell skeleton"
        aria-busy="true"
        aria-label="Loading learning path"
      >
        <Brand />
        <div className="skeleton-title" />
        <div className="dashboard-grid">
          <div>
            <i />
            <b />
            <b />
            <b />
          </div>
          <aside>
            <i />
            <i />
          </aside>
        </div>
      </main>
    );
  if (!data.username)
    return (
      <div className="welcome">
        <header className="welcome-nav">
          <div>
            <a aria-label="Lingovia home" href="/">
              <Brand />
            </a>
            <nav aria-label="Account">
              <ThemeToggle dark={dark} toggle={toggleDark} />
              <button
                className="secondary"
                onClick={() => setAuthMode("login")}
              >
                Log in
              </button>
              <button
                className="primary"
                onClick={() => setAuthMode("signup")}
              >
                Sign up
              </button>
            </nav>
          </div>
        </header>
        <main className="shell">
          <section className="panel auth-gate">
            <div className="course-label">
              <img
                className="tiny-flag"
                src={"/flags/" + data.course.flag + ".webp"}
                width="23"
                height="16"
                alt=""
              />
              {data.course.name} course
            </div>
            <h1>Jump straight into the interactive demo</h1>
            <p>
              Try {data.course.name} immediately with seeded progress, XP, a
              7-day streak, and hearts—no signup required. Or sign in to save
              progress across devices.
            </p>
            {gateError && (
              <p className="form-error" role="alert">
                {gateError}
              </p>
            )}
            <div className="auth-gate-actions">
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={startDemo}
              >
                <Play size={16} fill="currentColor" />
                {busy ? "Starting demo…" : "Try demo"}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setAuthMode("signup")}
              >
                Sign in or create account <ArrowRight size={17} />
              </button>
              <a className="secondary" href="/">
                Choose a language
              </a>
            </div>
          </section>
        </main>
        {authMode && (
          <AccountForm
            key={authMode}
            mode={authMode}
            setMode={setAuthMode}
            courseId={data.course.id}
            courseName={data.course.name}
            notice={`Sign in first to start learning ${data.course.name}.`}
            redirectTo="/learn/"
            close={() => setAuthMode(null)}
          />
        )}
      </div>
    );
  if (session) {
    const unitIndex = data.units.findIndex((unit) =>
      unit.skills.some((skill) => skill.lesson_id === session.lesson_id),
    );
    const unit = data.units[unitIndex];
    return (
      <Player
        key={session.id}
        initial={session}
        exit={() => go("learn")}
        startNext={launchLesson}
        unitArt={unit ? artForUnit(data.course.name, unitIndex) : undefined}
        opensUnit={unit?.skills[0]?.lesson_id === session.lesson_id}
      />
    );
  }
  const l = { ...data.learner, hearts: meter.hearts },
    rank = data.board.findIndex((p) => p.me) + 1;
  const count = data.units
    .flatMap((u) => u.skills)
    .filter((s) => s.status === "completed").length;
  const profileStats = [
    { icon: Zap, value: l.xp, label: "Total XP" },
    { icon: Flame, value: l.streak, label: "Day streak" },
    { icon: Map, value: count, label: "Course skills completed" },
  ];
  return (
    <>
      <Header
        timer={meter.timer}
        account={data.username}
        demo={!!data.demo}
        dark={dark}
        toggleDark={toggleDark}
        page={page}
        learner={l}
        go={go}
        open={setModal}
      />
      <main className="shell">
        {page === "learn" && (
          <>
            <PathHeading course={data.course.name} flag={data.course.flag}>
              <GuideButton onClick={() => setModal("guide")} />
            </PathHeading>
            <a href="/field/" className="secondary">
              🧭 {adventureNames[data.course.id]} →
            </a>
            <div className="dashboard-grid">
              <LearningPath
                course={data.course.name}
                flag={data.course.flag}
                units={data.units}
                index={unit}
                setIndex={setUnit}
                start={start}
                busy={busy}
              />
              <Sidebar data={data} league={() => go("league")} />
            </div>
          </>
        )}
        {page === "league" && (
          <>
            <div className="page-heading">
              <div>
                <div className="course-label">
                  <Trophy size={17} /> Rankings
                </div>
                <h1>Leaderboard</h1>
              </div>
            </div>
            <section className="panel full-board">
              <span className="league-emblem">
                <Shield fill="currentColor" />
                <Gem />
              </span>
              <h2>Sapphire League</h2>
              <p>
                You’re ranked #{rank} with {l.xp} XP.
              </p>
              <BoardRows rows={data.board} />
            </section>
            {data.timed_board && (
              <section className="panel timed-board timed-leaderboard">
                <h3>Timed Sprint High Scores</h3>
                <p>
                  Personal best: <b>{data.timed_best?.score ?? 0} pts</b> (
                  {data.timed_best?.runs ?? 0} timed runs)
                </p>
                <TimedBoardRows rows={data.timed_board} />
              </section>
            )}
          </>
        )}
        {page === "profile" && (
          <>
            <div className="page-heading">
              <div>
                <div className="course-label">
                  <img
                    className="tiny-flag"
                    src={"/flags/" + data.course.flag + ".webp"}
                    width="23"
                    height="16"
                    alt=""
                  />{" "}
                  {data.course.name} learner
                </div>
                <h1>Your profile</h1>
              </div>
              <button
                className="secondary"
                onClick={() => setModal("settings")}
              >
                <Settings size={17} />
                Settings
              </button>
            </div>
            <section className="panel profile">
              <Avatar me />
              <h2>{l.name}</h2>
              <p>
                {data.course.name} · {data.course.level}
              </p>
              <div className="profile-stats">
                {profileStats.map(({ icon: Icon, value, label }) => (
                  <div key={label}>
                    <Icon size={23} />
                    <b>{value}</b>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <h3>Achievements</h3>
              {data.badges.length === 0 && (
                <p>Your progress starts with your first lesson.</p>
              )}
              {data.username && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await api("/auth/logout", "POST");
                      location.assign("/");
                    } catch (e) {
                      setToast((e as Error).message);
                      setBusy(false);
                    }
                  }}
                >
                  {data.demo ? "Exit demo" : "Log out"}
                </button>
              )}
              <div className="badges">
                {data.badges.map((b) => (
                  <div key={b.id}>
                    <Award />
                    <span>
                      <b>{b.title}</b>
                      <small>{b.description}</small>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
        <footer className="site-footer">
          <a href="/">Change language</a>
          <a href="/guides/">Video &amp; audio guides</a>
          <a href="/policies/">Privacy & terms</a>
          <button onClick={() => setModal("privacy")}>Privacy settings</button>
          <button onClick={() => setModal("settings")}>Settings</button>
        </footer>
      </main>
      {modal === "privacy" && (
        <Privacy
          data={data}
          close={() => {
            pendingSkill.current = null;
            setModal("");
          }}
          saved={(deleted, metrics) => {
            setModal("");
            setData((d) => (d ? { ...d, consented: !deleted, metrics } : d));
            if (deleted) {
              if (data.username) {
                location.assign("/");
                return;
              }
              setReload((n) => n + 1);
              setToast("Your saved progress has been deleted.");
              return;
            }
            const pending = pendingSkill.current;
            pendingSkill.current = null;
            if (pending) void start(pending.skill, pending.mode, true);
            else setToast("Preferences saved.");
          }}
        />
      )}
      {modal === "guide" && (
        <Modal
          title={data.course.name + " course guide"}
          close={() => setModal("")}
          icon={<BookOpen />}
        >
          <p>
            Master each stop on the trail to unlock the next—every new skill
            earns 15 XP, and you can replay finished stops anytime to stay sharp.
          </p>
          <input
            className="guide-search"
            type="search"
            value={search}
            aria-label="Search course guide"
            placeholder="Search units or skills"
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="guide-list">
            {data.units.map(
              (u, i) =>
                (u.title + " " + u.skills.map((s) => s.title).join(" "))
                  .toLocaleLowerCase()
                  .includes(query) && (
                  <div className="guide-unit" key={u.id}>
                    <button
                      onClick={() => {
                        if (i !== unit) {
                          setUnit(i);
                          setModal("");
                          return;
                        }
                        const target =
                          u.skills.find((s) => s.status === "available") ??
                          u.skills.find((s) => s.status === "completed") ??
                          u.skills[0];
                        setModal("");
                        if (target) void start(target);
                      }}
                    >
                      <span>
                        <small>UNIT {i + 1}</small>
                        <b>{u.title}</b>
                      </span>
                      <ChevronRight />
                    </button>
                    <div className="guide-skills">
                      {u.skills.map((s) => (
                        <button
                          key={s.id}
                          className={"guide-skill " + s.status}
                          onClick={() => {
                            setUnit(i);
                            setModal("");
                            void start(s);
                          }}
                        >
                          <span>{s.title}</span>
                          <small>
                            {s.status === "completed" ? (
                              <>
                                <Check size={13} /> Done
                              </>
                            ) : s.status === "available" ? (
                              <>
                                <Play size={13} fill="currentColor" /> Start
                              </>
                            ) : (
                              <>
                                <LockKeyhole size={13} /> Locked
                              </>
                            )}
                          </small>
                        </button>
                      ))}
                    </div>
                  </div>
                ),
            )}
            {query &&
              !data.units.some((u) =>
                (u.title + " " + u.skills.map((s) => s.title).join(" "))
                  .toLocaleLowerCase()
                  .includes(query),
              ) && <p role="status">No matching units.</p>}
          </div>
        </Modal>
      )}
      {modal === "settings" && (
        <Modal title="Settings" close={() => setModal("")} icon={<Settings />}>
          <p>
            You’re learning {data.course.name} as {l.name}.
          </p>
          <div className="setting-row">
            <span>Appearance</span>
            <button
              type="button"
              className="secondary"
              aria-pressed={dark}
              onClick={toggleDark}
            >
              {dark ? "Dark mode: On" : "Dark mode: Off"}
            </button>
          </div>
          <div className="setting-row">
            Account preferences <small>Coming soon</small>
          </div>
          <div className="setting-row">
            Notifications <small>Coming soon</small>
          </div>
        </Modal>
      )}
      {modal === "hearts" && (
        <Modal
          title={l.hearts === 0 ? "Out of hearts" : "Your hearts"}
          close={() => setModal("")}
          icon={<Heart fill="#ee667c" stroke="#dc5268" />}
        >
          <p>
            Mistakes are part of learning—each slip costs one heart ({l.hearts}{" "}
            of 5 left).
          </p>
          <div className="heart-row">
            {[1, 2, 3, 4, 5].map((n) => (
              <Heart
                key={n}
                fill={n <= l.hearts ? "#ef7181" : "#daddd6"}
                stroke="none"
              />
            ))}
          </div>
          <p>
            {meter.timer ? "Next heart in " + meter.timer : "Hearts full"} · One
            heart returns every five minutes.
          </p>
          {l.hearts < 5 && (
            <button
              type="button"
              className="primary wide"
              disabled={busy || l.gems < 50}
              onClick={refillWithGems}
            >
              <Gem size={16} /> Refill hearts (50 gems)
            </button>
          )}
        </Modal>
      )}
      {modal === "streak" && (
        <Modal
          title={l.streak + " day streak"}
          close={() => setModal("")}
          icon={<Flame color="#e8832d" fill="#ffba53" />}
        >
          <p>Practice a question each day to keep your streak. Days reset at midnight IST.</p>
          {!!l.streak_week?.length && <StreakWeek days={l.streak_week} />}
        </Modal>
      )}
      {modal === "gems" && (
        <Modal
          title={l.gems + " gems"}
          close={() => setModal("")}
          icon={<Gem color="#4495bc" fill="#a7dcf5" />}
        >
          <p>
            You’ve stacked up {l.gems} shiny gems from your progress so far.
            Stay tuned—Pip’s gem shop is on the way!
          </p>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
