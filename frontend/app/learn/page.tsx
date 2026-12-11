"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Award,
  BookOpen,
  ChevronRight,
  Flame,
  Gem,
  Heart,
  Map,
  Settings,
  Shield,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { api, type Dashboard, type Session, type Skill } from "../../lib/api";
import {
  Avatar,
  Brand,
  GuideButton,
  Header,
  Modal,
  type Page,
} from "../../components/Chrome";
import { LearningPath, PathHeading } from "../../components/Path";
import { BoardRows, Sidebar } from "../../components/Sidebar";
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
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [previewOnly, setPreviewOnly] = useState(false);
  const pendingSkill = useRef<Skill | null>(null);
  const started = useRef<Session | null>(null);
  const measured = useRef(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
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
  async function start(s: Skill, accepted = false) {
    if (busy) return;
    if (s.status === "locked") {
      setToast("Complete the previous skill to unlock " + s.title + ".");
      return;
    }
    if (data?.learner.hearts === 0) {
      setModal("hearts");
      return;
    }
    if (!accepted && !data?.consented) {
      pendingSkill.current = s;
      setModal("privacy");
      return;
    }
    setBusy(true);
    try {
      const duration =
        data?.metrics && !measured.current
          ? performance.getEntriesByType("navigation")[0]?.duration
          : 0;
      const result = await api<Session>(
        `/lessons/${s.lesson_id}/start`,
        "POST",
        duration
          ? { duration_ms: Math.min(120000, Math.round(duration)) }
          : undefined,
      );
      if (duration) measured.current = true;
      started.current = result;
      location.hash = "lesson/" + result.id;
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function refill() {
    if (!data?.consented) {
      setModal("privacy");
      return;
    }
    setBusy(true);
    try {
      await api("/hearts/refill", "POST");
      setData((d) => (d ? { ...d, learner: { ...d.learner, hearts: 5 } } : d));
      setModal("");
      setToast("All five hearts refilled!");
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
  if (session)
    return (
      <Player key={session.id} initial={session} exit={() => go("learn")} />
    );
  const l = data.learner,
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
        account={data.username}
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
              🧭 Passport adventures →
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
                  Log out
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
          <a href="/policies/">Privacy & terms</a>
          <button onClick={() => setModal("privacy")}>Privacy settings</button>
          <button onClick={() => setModal("settings")}>Settings</button>
        </footer>
      </main>
      {!data.consented && !previewOnly && !modal && (
        <aside className="cookie-banner" aria-label="Cookie choices">
          <div>
            <b>Your progress, your choice</b>
            <p>Enable an essential cookie to save lessons on this device.</p>
          </div>
          <button className="secondary" onClick={() => setPreviewOnly(true)}>
            Preview only
          </button>
          <button className="primary" onClick={() => setModal("privacy")}>
            Cookie choices
          </button>
        </aside>
      )}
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
            const skill = pendingSkill.current;
            pendingSkill.current = null;
            if (skill) void start(skill, true);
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
            Follow the skills in order. Each new skill earns 15 XP. Revisit
            completed skills to practice.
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
                  <button
                    key={u.id}
                    onClick={() => {
                      setUnit(i);
                      setModal("");
                    }}
                  >
                    <span>
                      <small>UNIT {i + 1}</small>
                      <b>{u.title}</b>
                    </span>
                    <ChevronRight />
                  </button>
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
            Each incorrect answer costs one heart. You have {l.hearts} of 5.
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
          <button
            className="primary wide"
            disabled={busy || l.hearts === 5}
            onClick={refill}
          >
            {l.hearts === 5 ? "Hearts full" : "Refill for free"}
          </button>
        </Modal>
      )}
      {modal === "streak" && (
        <Modal
          title={l.streak + " day streak"}
          close={() => setModal("")}
          icon={<Flame color="#e8832d" fill="#ffba53" />}
        >
          <p>
            Answer an exercise each day to keep your streak going. Your learning
            day follows India Standard Time.
          </p>
        </Modal>
      )}
      {modal === "gems" && (
        <Modal
          title={l.gems + " gems"}
          close={() => setModal("")}
          icon={<Gem color="#4495bc" fill="#a7dcf5" />}
        >
          <p>
            Your demo learner’s gem collection. The gem shop is coming soon.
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
