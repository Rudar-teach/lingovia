"use client";
import { adventureNames } from "../../lib/passport";

import { useCallback, useEffect, useRef, useState } from "react";
import { artForUnit, StreakWeek } from "../../components/TravelDetails";
import { useHearts } from "../../lib/hearts";
import { onProgressChanged, notifyProgressChanged } from "../../lib/broadcast";
import { downloadFlashcardDeck } from "../../lib/exportDeck";
import { downloadDailyReminder } from "../../lib/ics";
import { isHapticsEnabled, isSfxEnabled, playChime } from "../../lib/sound";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Download,
  Flame,
  Gem,
  Heart,
  LockKeyhole,
  Map,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { api, type Dashboard, type Session, type Skill, type Unit } from "../../lib/api";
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
import { LearningPath, PathHeading, scrollToUnit } from "../../components/Path";
import { GuestPreview } from "../../components/GuestPreview";
import { PipCompass } from "../../components/PipCompass";
import { BoardRows, Sidebar, TimedBoardRows } from "../../components/Sidebar";

const Player = dynamic(() =>
  import("../../components/Player").then((m) => m.Player),
);
const Privacy = dynamic(() =>
  import("../../components/Privacy").then((m) => m.Privacy),
);
const ShopModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.ShopModal),
);
const UnitGuideModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.UnitGuideModal),
);
const PracticeModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.PracticeModal),
);
const ScriptTrainerModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.ScriptTrainerModal),
);
const ConjugationModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.ConjugationModal),
);
const StoriesModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.StoriesModal),
);
const InviteCode = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.InviteCode),
);
const ClassroomModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.ClassroomModal),
);
const GemsModal = dynamic(() =>
  import("../../components/LearningExtras").then((m) => m.GemsModal),
);

export default function Home() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [page, setPage] = useState<Page>("learn");
  const [unit, setUnit] = useState(0);
  const unitTargets = useRef<(HTMLDivElement | null)[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [modal, setModal] = useState("");
  const [guideUnit, setGuideUnit] = useState<{ unit: Unit; num: number } | null>(null);
  const [practiceSpec, setPracticeSpec] = useState<{
    kind: "unit_test_out" | "heart_practice" | "listening" | "weak_words";
    targetId?: number;
    title: string;
  } | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [authDestination, setAuthDestination] = useState("/learn/");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const pendingSkill = useRef<{ skill: Skill; mode: "normal" | "timed" | "legendary" } | null>(null);
  const started = useRef<Session | null>(null);
  const measured = useRef(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [hapticsOn, setHapticsOn] = useState(() => isHapticsEnabled());
  const [challengeParam, setChallengeParam] = useState("");
  const { dark, toggleDark } = useTheme();
  async function refillWithGems() {
    if (busy) return;
    setBusy(true);
    try {
      await api("/hearts/gems-refill", "POST");
      notifyProgressChanged("gems-refill");
      setModal("");
      setToast("Hearts refilled! 5/5 hearts ready.");
      setReload((v) => v + 1);
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function claimQuest(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api<{ reward_gems: number }>(`/quests/${id}/claim`, "POST");
      playChime("complete");
      notifyProgressChanged("quest");
      setToast(`Quest reward claimed: +${res.reward_gems} gems!`);
      setReload((v) => v + 1);
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function shareSprint(s: Skill) {
    const score = data?.timed_best?.score ?? 15;
    const url = `${location.origin}/learn/?course=${data?.course.id ?? 1}&challenge=${encodeURIComponent(s.title + ":" + score)}#learn`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }
    setToast(`Sprint challenge link copied (${s.title} · ${score} pts)!`);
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
    async function route(clearModal = false) {
      const ticket = ++version;
      const hash = location.hash.slice(1);
      if (clearModal) setModal("");
      setError("");
      try {
        const id = hash.startsWith("lesson/") ? hash.slice(7) : null;
        if (id && started.current?.id === id) {
          setModal("");
          setSession(started.current);
          started.current = null;
          return;
        }
        const urlCourse = Number(new URLSearchParams(location.search).get("course")) || 0;
        const [rawDashboard, loaded] = await Promise.all([
          api<Dashboard>("/dashboard?course_id=" + (urlCourse || 1)),
          id ? api<Session>("/sessions/" + id).then(
            (session) => ({ session }),
            (error: Error) => ({ error }),
          ) : null,
        ]);
        let dashboard = rawDashboard;
        if (urlCourse && dashboard.username && dashboard.course.id !== urlCourse && !id) {
          await api(`/courses/${urlCourse}/select`, "POST");
          dashboard = await api<Dashboard>("/dashboard?course_id=" + urlCourse);
        }
        started.current = null;
        if (!current || version !== ticket) return;
        setData(dashboard);
        if (loaded && "error" in loaded && dashboard.username && !dashboard.demo &&
            !loaded.error.message.includes("Saved accounts are temporarily unavailable")) {
          throw loaded.error;
        }
        const currentLesson = loaded && "session" in loaded ? loaded.session : null;
        if (id && !currentLesson) history.replaceState(null, "", "#learn");
        setSession(currentLesson);
        if (currentLesson) setModal("");
        const nextUnit = dashboard.units.findIndex((u) =>
          u.skills.some((s) => s.status === "available"),
        );
        setUnit(nextUnit < 0 ? dashboard.units.length - 1 : nextUnit);
        setPage(hash === "league" || hash === "profile" ? hash : "learn");
        if (clearModal && !currentLesson) window.scrollTo(0, 0);
      } catch (err) {
        if (current && version === ticket) setError((err as Error).message);
      }
    }
    const onHash = () => {
      void route(true);
    };
    void route(false);
    window.addEventListener("hashchange", onHash);
    const unsubscribeSync = onProgressChanged(() => setReload((v) => v + 1));
    const params = new URLSearchParams(location.search);
    const auth = params.get("auth");
    if (auth === "login" || auth === "signup") {
      setAuthMode(auth);
      setAuthDestination(params.get("from") === "guides" ? "/guides/" : "/learn/");
      params.delete("auth");
      params.delete("from");
      history.replaceState(null, "", location.pathname + (params.size ? "?" + params : "") + location.hash);
    }
    const chParam = params.get("challenge");
    if (chParam) setChallengeParam(chParam);
    return () => {
      current = false;
      window.removeEventListener("hashchange", onHash);
      unsubscribeSync();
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
  if (!data.username) {
    if (page === "league") {
      return (
        <>
          <header className="welcome-nav">
            <div>
              <a href="/" aria-label="Lingovia home"><Brand /></a>
              <nav aria-label="Account">
                <ThemeToggle dark={dark} toggle={toggleDark} />
                {!data.cloud_unavailable && <>
                  <button type="button" className="secondary" onClick={() => setAuthMode("login")}>Log in</button>
                  <button type="button" className="primary" onClick={() => setAuthMode("signup")}>Sign up</button>
                </>}
              </nav>
            </div>
          </header>
          <main className="shell">
            <p className="temporary-notice" role="status">
              Leaderboard preview · Start the demo to earn XP and climb the league.{" "}
              <button
                type="button"
                className="text-link"
                onClick={async () => {
                  await api("/auth/demo", "POST", { course_id: data.course.id });
                  setReload((v) => v + 1);
                }}
              >
                {data.cloud_unavailable ? "Try browser demo →" : "Try demo →"}
              </button>
            </p>
            <div className="page-heading">
              <div>
                <div className="course-label">
                  <Trophy size={17} /> Rankings preview
                </div>
                <h1>Leaderboard</h1>
              </div>
              <a href="/learn/#learn" className="secondary">
                Back to path
              </a>
            </div>
            <button type="button" className="secondary" onClick={() => setModal("classroom")}>
              <Users size={16} /> Friends &amp; Classrooms
            </button>
            {modal === "classroom" && (
              <ClassroomModal data={data} close={() => setModal("")} updated={() => setReload((v) => v + 1)} />
            )}
            <section className="panel full-board">
              <span className="league-emblem">
                <Shield fill="currentColor" />
                <Gem />
              </span>
              <h2>{data.league_tier || "Sapphire"} League</h2>
              <p>Top 3 promote, Bottom 3 demote · Earn XP in lessons to move up.</p>
              <BoardRows rows={data.board} highlightZones />
            </section>
            {data.timed_board && (
              <section className="panel timed-board timed-leaderboard">
                <h3>Timed Sprint High Scores</h3>
                <TimedBoardRows rows={data.timed_board} />
              </section>
            )}
          </main>
          {authMode && (
            <AccountForm
              mode={authMode}
              setMode={setAuthMode}
              courseId={data.course.id}
              courseName={data.course.name}
              isDemo={false}
              redirectTo={authDestination}
              close={() => setAuthMode(null)}
            />
          )}
        </>
      );
    }
    return (
      <>
        <GuestPreview
          data={data}
          dark={dark}
          toggleDark={toggleDark}
          authenticate={setAuthMode}
          selectCourse={async (courseId) => {
            await api("/auth/demo", "POST", { course_id: courseId });
            history.replaceState(null, "", "/learn/?course=" + courseId + "#learn");
            setReload((version) => version + 1);
          }}
          launch={launchLesson}
        />
        {authMode && (
          <AccountForm
            mode={authMode}
            setMode={setAuthMode}
            courseId={data.course.id}
            courseName={data.course.name}
            isDemo={Boolean(data.demo)}
            redirectTo={authDestination}
            close={() => setAuthMode(null)}
          />
        )}
      </>
    );
  }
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
        preview={!!data.demo}
        courseId={data.course.id}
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
        storagePaused={data.temporary || data.cloud_unavailable}
        dark={dark}
        toggleDark={toggleDark}
        page={page}
        learner={l}
        go={go}
        open={setModal}
      />
      <main className="shell">
        {data.temporary && data.demo && (
          <p className="temporary-notice" role="status">
            Browser demo · Cloud account saving is paused right now, so your XP, hearts, streak, and unlocked lessons stay in this browser for 24 hours (exiting clears them).
          </p>
        )}
        {page === "learn" && (
          <>
            <PathHeading course={data.course.name} flag={data.course.flag}>
              <GuideButton onClick={() => setModal("guide")} />
            </PathHeading>
            <div className="path-top-links">
              <a href="/field/" className="secondary">
                🧭 {adventureNames[data.course.id]} →
              </a>
              <button
                type="button"
                className="secondary"
                onClick={() => setModal("shop")}
              >
                <ShoppingBag size={15} /> Gem Shop
              </button>
            </div>
            {challengeParam && (
              <div className="challenge-banner" role="status">
                <span>
                  <Trophy size={16} /> Friend Sprint Challenge:{" "}
                  <b>{challengeParam.replace(":", " · ")} pts</b> — Pick a Timed sprint to beat it!
                </span>
                <button
                  type="button"
                  aria-label="Dismiss challenge"
                  onClick={() => setChallengeParam("")}
                >
                  <X size={14} />
                </button>
              </div>
            )}
            <div className="dashboard-grid">
              <LearningPath
                course={data.course.name}
                flag={data.course.flag}
                units={data.units}
                targets={unitTargets}
                index={unit}
                setIndex={setUnit}
                start={start}
                busy={busy}
                openGuide={(u, num) => setGuideUnit({ unit: u, num })}
                testOutUnit={(u) =>
                  setPracticeSpec({
                    kind: "unit_test_out",
                    targetId: u.id,
                    title: "Jump Ahead · " + u.title,
                  })
                }
                shareSprint={shareSprint}
              />
              <Sidebar
                data={data}
                league={() => go("league")}
                claimQuest={(qid) => void claimQuest(qid)}
                openModal={setModal}
                startPractice={(kind) =>
                  setPracticeSpec({
                    kind,
                    title:
                      kind === "weak_words"
                        ? "Weak Words & Mistakes Practice"
                        : "Listening-Only Drill",
                  })
                }
              >
                <PipCompass
                  units={data.units}
                  targets={unitTargets}
                  jump={(next) => {
                    setUnit(next);
                    scrollToUnit(unitTargets.current[next]);
                  }}
                />
              </Sidebar>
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
              <button
                type="button"
                className="secondary"
                onClick={() => setModal("classroom")}
              >
                <Users size={16} /> Friends &amp; Classrooms
              </button>
            </div>
            <section className="panel full-board">
              <span className="league-emblem">
                <Shield fill="currentColor" />
                <Gem />
              </span>
              <h2>{data.league_tier || "Sapphire"} League</h2>
              <p>
                You’re ranked #{rank} with {l.xp} XP · Top 3 promote, Bottom 3 demote.
              </p>
              <BoardRows rows={data.board} highlightZones />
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
            {(data.friends?.length ?? 0) > 0 && (
              <section className="panel friends-board">
                <h3>Followed Friends</h3>
                <ul className="extras-list">
                  {data.friends!.map((f) => (
                    <li key={f.name} className="shop-row">
                      <div>
                        <b>{f.name}</b>
                        <small>
                          {f.course} · {f.streak}d streak · {f.xp} XP
                        </small>
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={async () => {
                          await api("/friends/remove", "POST", { name: f.name });
                          setReload((v) => v + 1);
                        }}
                      >
                        Unfollow
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {(data.classrooms?.length ?? 0) > 0 && (
              <section className="panel classroom-board">
                <h3>Your Classrooms</h3>
                <ul className="extras-list">
                  {data.classrooms!.map((c) => (
                    <li key={c.code} className="shop-row">
                      <div>
                        <b>{c.name}</b>
                        <small>{c.members.length} {c.members.length === 1 ? "member" : "members"}</small>
                        {data.social_available && <InviteCode code={c.code} />}
                        {data.social_available && <p>{c.members.map((m) => m.name).join(", ")}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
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
                {data.inventory?.pip_outfit && data.inventory.pip_outfit !== "classic"
                  ? ` · Pip outfit: ${data.inventory.pip_outfit}`
                  : ""}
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
              {data.monthly_badge && (
                <div className="monthly-badge-card">
                  <Sparkles size={18} />
                  <div>
                    <b>
                      {data.monthly_badge.month} Challenge:{" "}
                      {data.monthly_badge.earned ? "Unlocked!" : `${data.monthly_badge.xp} / ${data.monthly_badge.target} XP`}
                    </b>
                    <div className="meter small">
                      <i
                        style={{
                          width:
                            Math.min(
                              100,
                              Math.round((data.monthly_badge.xp / data.monthly_badge.target) * 100),
                            ) + "%",
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
              {(data.activity_days?.length ?? 0) > 0 && (
                <>
                  <h3>30-Day Activity Heatmap</h3>
                  <div className="heatmap-grid" aria-label="Last 30 days activity">
                    {data.activity_days!.slice(-30).map((d) => (
                      <span
                        key={d.day}
                        title={`${d.day}: ${d.xp} XP`}
                        className={
                          "heat-cell " +
                          (d.xp >= 50 ? "lvl-3" : d.xp >= 15 ? "lvl-2" : d.xp > 0 ? "lvl-1" : "lvl-0")
                        }
                      />
                    ))}
                  </div>
                </>
              )}
              {(data.course_progress?.length ?? 0) > 0 && (
                <>
                  <h3>Course Breakdown</h3>
                  <div className="course-progress-grid">
                    {data.course_progress!.map((cp) => {
                      const pct = cp.total > 0 ? Math.round((cp.completed / cp.total) * 100) : 0;
                      return (
                        <a
                          key={cp.course_id}
                          href={"/learn/?course=" + cp.course_id + "#learn"}
                          className="course-prog-card"
                        >
                          <img
                            src={"/flags/" + cp.flag + ".webp"}
                            width="28"
                            height="20"
                            alt=""
                          />
                          <div>
                            <b>{cp.name}</b>
                            <small>
                              {cp.completed}/{cp.total} skills · {cp.legendary} legendary
                            </small>
                          </div>
                          <span>{pct}%</span>
                        </a>
                      );
                    })}
                  </div>
                </>
              )}
              <h3>Achievements</h3>
              {data.badges.length === 0 && (
                <p>Your progress starts with your first lesson.</p>
              )}
              {data.badge_progress && data.badge_progress.length > 0 && (
                <div className="badge-progress-list">
                  {data.badge_progress.map((bp) => (
                    <div key={bp.id} className="badge-prog-row">
                      <span>
                        <b>{bp.title}</b> ({bp.current}/{bp.target})
                      </span>
                      <div className="meter small">
                        <i
                          style={{
                            width: Math.min(100, Math.round((bp.current / bp.target) * 100)) + "%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {(data.bookmarks?.length ?? 0) > 0 && (
                <>
                  <div className="bookmark-head">
                    <h3>
                      <Bookmark size={16} /> Saved Phrasebook ({data.bookmarks!.length})
                    </h3>
                    <div className="bookmark-exports">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          downloadFlashcardDeck(
                            data.bookmarks!.map((b) => ({
                              front: b.phrase,
                              back: b.translation,
                              tag: data.course.name,
                            })),
                            data.course.name,
                            "csv",
                          )
                        }
                      >
                        <Download size={14} /> CSV
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() =>
                          downloadFlashcardDeck(
                            data.bookmarks!.map((b) => ({
                              front: b.phrase,
                              back: b.translation,
                              tag: data.course.name,
                            })),
                            data.course.name,
                            "anki",
                          )
                        }
                      >
                        <Download size={14} /> Anki
                      </button>
                    </div>
                  </div>
                  <ul className="bookmark-list">
                    {data.bookmarks!.map((b) => (
                      <li key={b.id}>
                        <div>
                          <b>{b.phrase}</b>
                          <small>{b.translation}</small>
                        </div>
                        <button
                          type="button"
                          aria-label={"Delete bookmark " + b.phrase}
                          onClick={async () => {
                            await api(`/bookmarks/${b.id}/delete`, "POST");
                            setReload((v) => v + 1);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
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
            <span>Daily XP Goal</span>
            <div className="goal-pills">
              {[15, 30, 50, 75].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={"secondary" + (l.goal === g ? " active-goal" : "")}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await api("/settings/goal", "POST", { goal: g });
                      notifyProgressChanged("goal");
                      setReload((v) => v + 1);
                      setToast(`Daily goal updated to ${g} XP.`);
                    } catch (e) {
                      setToast((e as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {g} XP
                </button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span>Sound effects</span>
            <button
              type="button"
              className="secondary"
              aria-pressed={sfxOn}
              onClick={() => {
                const next = !sfxOn;
                localStorage.setItem("lingovia-sfx", next ? "on" : "off");
                setSfxOn(next);
              }}
            >
              {sfxOn ? "On" : "Muted"}
            </button>
          </div>
          <div className="setting-row">
            <span>Mobile haptics</span>
            <button
              type="button"
              className="secondary"
              aria-pressed={hapticsOn}
              onClick={() => {
                const next = !hapticsOn;
                localStorage.setItem("lingovia-haptics", next ? "on" : "off");
                setHapticsOn(next);
              }}
            >
              {hapticsOn ? "On" : "Off"}
            </button>
          </div>
          <div className="setting-row">
            <span>Daily Practice Reminders</span>
            <div className="goal-pills">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  downloadDailyReminder(19, data.course.name);
                  setToast("Calendar reminder (.ics) downloaded!");
                }}
              >
                <Calendar size={14} /> Add .ics
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  if (typeof Notification !== "undefined" && Notification.requestPermission) {
                    void Notification.requestPermission().then((perm) =>
                      setToast(
                        perm === "granted"
                          ? "Browser streak reminders enabled!"
                          : "Notification permission: " + perm,
                      ),
                    );
                  } else {
                    setToast("Use the .ics calendar download for daily reminders.");
                  }
                }}
              >
                <Bell size={14} /> Remind me
              </button>
            </div>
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
            <div className="heart-actions">
              <button
                type="button"
                className="primary wide"
                disabled={busy || l.gems < 50}
                onClick={refillWithGems}
              >
                <Gem size={16} /> Refill hearts (50 gems)
              </button>
              <button
                type="button"
                className="secondary wide"
                disabled={busy}
                onClick={() => {
                  setModal("");
                  setPracticeSpec({
                    kind: "heart_practice",
                    title: "Earn a Heart Practice",
                  });
                }}
              >
                <Sparkles size={16} /> Practice to earn +1 heart (Free)
              </button>
            </div>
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
        <GemsModal
          data={data}
          close={() => setModal("")}
          updated={() => setReload((v) => v + 1)}
          openShop={() => setModal("shop")}
        />
      )}
      {modal === "shop" && (
        <ShopModal
          data={data}
          close={() => setModal("")}
          updated={() => setReload((v) => v + 1)}
        />
      )}
      {modal === "scripts" && (
        <ScriptTrainerModal close={() => setModal("")} />
      )}
      {modal === "conjugation" && (
        <ConjugationModal course={data.course.name} close={() => setModal("")} />
      )}
      {modal === "stories" && (
        <StoriesModal
          course={data.course.name}
          storiesDone={data.stories_done ?? []}
          close={() => setModal("")}
          completed={() => setReload((v) => v + 1)}
        />
      )}
      {modal === "classroom" && (
        <ClassroomModal
          data={data}
          close={() => setModal("")}
          updated={() => setReload((v) => v + 1)}
        />
      )}
      {guideUnit && (
        <UnitGuideModal
          course={data.course.name}
          locale={data.course.locale}
          unit={guideUnit.unit}
          unitNumber={guideUnit.num}
          close={() => setGuideUnit(null)}
        />
      )}
      {practiceSpec && (
        <PracticeModal
          kind={practiceSpec.kind}
          courseId={data.course.id}
          targetId={practiceSpec.targetId}
          title={practiceSpec.title}
          locale={data.course.locale}
          close={() => setPracticeSpec(null)}
          done={() => setReload((v) => v + 1)}
        />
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
