import { ArrowRight, BookOpen, Gem, Timer, Trophy, Volume2, Zap } from "lucide-react";
import type { Dashboard, Rival, TimedEntry } from "../lib/api";
import { speakText } from "../lib/speech";
import { Avatar } from "./Chrome";

export function BoardRows({ rows }: { rows: Rival[] }) {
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
          <span className="board-xp">{r.xp} XP</span>
        </li>
      ))}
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
}: {
  data: Dashboard;
  league: () => void;
}) {
  const { learner: l } = data;
  const pct = Math.min(100, Math.round((l.daily_xp / l.goal) * 100));
  return (
    <aside className="sidebar">
      <section className="side-card goal">
        <div className="card-head">
          <h3>Daily goal</h3>
          <span className="today">Today</span>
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
      </section>
      <section className="side-card leaderboard">
        <div className="card-head">
          <h3>Leaderboard</h3>
          <Trophy size={19} className="gold-icon" />
        </div>
        <div className="league-name">
          <span className="shield">
            <Gem size={15} />
          </span>
          Sapphire League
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
    </aside>
  );
}
