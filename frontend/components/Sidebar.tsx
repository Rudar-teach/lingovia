import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  Gem,
  Headphones,
  Languages,
  ScrollText,
  ShoppingBag,
  Sparkles,
  Table2,
  Timer,
  Trophy,
  Volume2,
  Zap,
} from "lucide-react";
import type { Dashboard, Rival, TimedEntry } from "../lib/api";
import { speakText } from "../lib/speech";
import { Avatar } from "./Chrome";

export function BoardRows({
  rows,
  highlightZones = false,
}: {
  rows: Rival[];
  highlightZones?: boolean;
}) {
  return (
    <ol className="board-list">
      {rows.map((r, i) => {
        const zone =
          highlightZones && rows.length >= 6
            ? i < 3
              ? " zone-promo"
              : i >= rows.length - 3
                ? " zone-demo"
                : ""
            : "";
        return (
          <li key={r.name} className={(r.me ? "mine" : "") + zone}>
            <span className={"rank rank-" + i}>{i + 1}</span>
            <Avatar me={r.me} index={i} />
            <strong>
              {r.name}
              {r.me && <small> (you)</small>}
            </strong>
            <span className="board-xp">{r.xp} XP</span>
          </li>
        );
      })}
    </ol>
  );
}

export function TimedBoardRows({ rows }: { rows: TimedEntry[] }) {
  return (
    <ol className="board-list">
      {rows.map((r, i) => (
        <li key={r.name} className={r.me ? "mine" : ""}>
          <span className={"rank rank-" + i}>{i + 1}</span>
          <Avatar me={r.me} index={i} />
          <strong>
            {r.name}
            {r.me && <small> (you)</small>}
          </strong>
          <span className="board-xp">{r.score} pts</span>
        </li>
      ))}
    </ol>
  );
}

export function Sidebar({
  data,
  league,
  claimQuest,
  openModal,
  startPractice,
  children,
}: {
  data: Dashboard;
  league: () => void;
  claimQuest?: (id: string) => void;
  openModal?: (m: string) => void;
  startPractice?: (kind: "weak_words" | "listening") => void;
  children?: React.ReactNode;
}) {
  const { learner: l, inventory } = data;
  const pct = Math.min(100, Math.round((l.daily_xp / l.goal) * 100));
  const xp2xActive = Boolean(inventory?.xp_boost_active);
  const freezes = inventory?.streak_freezes ?? 0;
  const quests = data.quests ?? [];
  return (
    <aside className="sidebar">
      <section className="side-card goal">
        <div className="card-head">
          <h3>Daily goal</h3>
          <span className="today">
            {xp2xActive ? (
              <span className="xp-boost-pill">
                <Sparkles size={11} /> 2× XP
              </span>
            ) : (
              "Today"
            )}
          </span>
        </div>
        <div className="goal-content">
          <span className="bolt-art">
            <Zap size={36} fill="currentColor" />
          </span>
          <div>
            <p>
              <b>{l.daily_xp}</b> / {l.goal} XP
            </p>
            <div
              className="meter"
              role="progressbar"
              aria-label="Daily XP goal"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: pct + "%" }} />
            </div>
          </div>
        </div>
        <p className="goal-note">
          {pct >= 100
            ? "Daily goal crushed—bravo!"
            : `Just ${l.goal - l.daily_xp} more XP to hit today’s target!`}
        </p>
        {data.timed_best && data.timed_best.score > 0 && (
          <p className="timed-best-pill">
            <Timer size={13} /> Sprint best: <b>{data.timed_best.score} pts</b>
          </p>
        )}
        {freezes > 0 && (
          <p className="freeze-status-note">
            <Flame size={13} /> {freezes} Streak Freeze{freezes === 1 ? "" : "s"} equipped
          </p>
        )}
      </section>

      {quests.length > 0 && (
        <section className="side-card quests-card">
          <div className="card-head">
            <h3>Daily Quests</h3>
            <span className="today">{quests.filter((q) => q.claimed).length}/3</span>
          </div>
          <ul className="quests-list">
            {quests.map((q) => {
              const qPct = Math.min(100, Math.round((q.progress / q.target) * 100));
              const qDone = q.progress >= q.target;
              return (
                <li key={q.id} className={q.claimed ? "quest-done" : ""}>
                  <div className="quest-row">
                    <span>{q.title}</span>
                    <b>
                      {q.progress}/{q.target}
                    </b>
                  </div>
                  <div className="meter small">
                    <i style={{ width: qPct + "%" }} />
                  </div>
                  {qDone && !q.claimed && claimQuest && (
                    <button
                      type="button"
                      className="quest-claim-btn"
                      onClick={() => claimQuest(q.id)}
                    >
                      Claim +{q.reward_gems} gems
                    </button>
                  )}
                  {q.claimed && (
                    <small className="quest-claimed-badge">
                      <Check size={12} /> +{q.reward_gems} claimed
                    </small>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(openModal || startPractice) && (
        <section className="side-card tools-card">
          <div className="card-head">
            <h3>Practice Hub</h3>
            {openModal && (
              <button
                type="button"
                className="text-link compact"
                onClick={() => openModal("shop")}
              >
                <ShoppingBag size={14} /> Gem Shop
              </button>
            )}
          </div>
          <div className="practice-hub-grid">
            {startPractice && (
              <>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => startPractice("weak_words")}
                >
                  <Sparkles size={15} /> Weak words
                  {(data.weak_count ?? 0) > 0 && <em>{data.weak_count}</em>}
                </button>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => startPractice("listening")}
                >
                  <Headphones size={15} /> Listening
                </button>
              </>
            )}
            {openModal && (
              <>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => openModal("scripts")}
                >
                  <Languages size={15} /> Kana &amp; Hangul
                </button>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => openModal("conjugation")}
                >
                  <Table2 size={15} /> Verbs
                </button>
                <button
                  type="button"
                  className="hub-btn"
                  onClick={() => openModal("stories")}
                >
                  <ScrollText size={15} /> Stories
                </button>
              </>
            )}
          </div>
        </section>
      )}

      <section className="side-card leaderboard">
        <div className="card-head">
          <h3>Leaderboard</h3>
          <Trophy size={19} className="gold-icon" />
        </div>
        <div className="league-name">
          <span className="shield">
            <Gem size={15} />
          </span>
          {data.league_tier || "Sapphire"} League
        </div>
        <BoardRows rows={data.board.slice(0, 3)} />
        {!data.board.slice(0, 3).some((r) => r.me) && (
          <p className="goal-note">
            <b>Your position · #{data.board.findIndex((r) => r.me) + 1}</b> ·{" "}
            {l.xp} XP
          </p>
        )}
        <button className="text-link" onClick={league}>
          View leaderboard <ArrowRight size={15} />
        </button>
      </section>
      <section className="postcard">
        <div className="post-stripe" />
        <div className="post-head">
          <span>
            <BookOpen size={15} /> Phrase of the day
          </span>
          <div className="stamp" aria-hidden="true">
            <span>{data.course.flag.toUpperCase()}</span>
            <img loading="lazy" src="/art/ruins.webp" width="44" height="30" decoding="async" alt="" />
          </div>
        </div>
        <p lang={data.course.locale}>“{data.phrase.italian}”</p>
        <small>{data.phrase.english}</small>
        <button
          type="button"
          className="text-link"
          onClick={() =>
            speakText(data.phrase.italian, data.course.locale, 0.85)
          }
        >
          <Volume2 size={14} /> Listen to phrase
        </button>
      </section>
      {children}
    </aside>
  );
}
