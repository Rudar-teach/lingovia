import { ArrowRight, Check, Compass, LockKeyhole, Sparkles, Zap } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import type { Skill, Unit } from "../lib/api";
import "./PipCompass.css";

type NextStop = {
  skill: Skill;
  unitIndex: number;
  unitTitle: string;
};

export function PipCompass({
  units,
  targets,
  jump,
  xp = 0,
  courseId = 1,
  onStartNext,
  busy = false,
}: {
  units: Unit[];
  targets: RefObject<(HTMLDivElement | null)[]>;
  jump: (index: number) => void;
  xp?: number;
  courseId?: number;
  onStartNext?: (skill: Skill, unitIndex: number) => void;
  busy?: boolean;
}) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number>();
  const [focus, setFocus] = useState<number>();
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [xpDelta, setXpDelta] = useState(0);

  const nextStop: NextStop | undefined = units
    .flatMap((u, unitIndex) =>
      u.skills.map((skill) => ({ skill, unitIndex, unitTitle: u.title })),
    )
    .find((entry) => entry.skill.status === "available");

  const nextLessonId = nextStop?.skill.lesson_id ?? null;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `lingovia-compass-${courseId}`;
    let timer: number | undefined;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const prev = JSON.parse(raw) as { lessonId: number | null; xp: number };
        if (
          nextLessonId !== null &&
          prev.lessonId !== null &&
          (nextLessonId !== prev.lessonId || xp > prev.xp)
        ) {
          setJustUnlocked(true);
          setXpDelta(Math.max(0, xp - prev.xp));
          timer = window.setTimeout(() => setJustUnlocked(false), 4500);
        }
      }
      sessionStorage.setItem(key, JSON.stringify({ lessonId: nextLessonId, xp }));
    } catch {
      // Ignore storage errors in private contexts.
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [courseId, nextLessonId, xp]);

  useEffect(() => {
    // Track reading separately from explicit navigation to avoid scroll feedback.
    const blocks = targets.current.slice(0, units.length);
    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      const vh = Math.max(100, Math.round(innerHeight || 800));
      const line = Math.max(Math.round(vh * 0.4), vh - 480);
      const bottom = Math.max(0, vh - line - 2);
      observer = new IntersectionObserver(
        () => {
          const current = blocks.reduce(
            (last, block, i) =>
              block && block.getBoundingClientRect().top <= line + 2 ? i : last,
            0,
          );
          setActive(current);
        },
        { rootMargin: `-${line}px 0px -${bottom}px 0px` },
      );
      blocks.forEach((block) => block && observer.observe(block));
    }
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [targets, units]);

  const shown = hover ?? focus ?? active;
  const unit = units[shown] ?? units[0];
  if (!unit) return null;

  const allSkills = units.flatMap((u) => u.skills);
  const completedTotal = allSkills.filter((s) => s.status === "completed").length;
  const nextTotal = nextStop ? 1 : 0;
  const lockedTotal = Math.max(0, allSkills.length - completedTotal - nextTotal);

  const unitDone = unit.skills.filter((skill) => skill.status === "completed").length;
  const points = units.map((_, i) => ({
    x: i % 2 ? 70 : 32,
    y: 28 + (i * 140) / Math.max(1, units.length - 1),
  }));

  return (
    <nav
      className={"pip-compass" + (justUnlocked ? " is-unlocking" : "")}
      aria-label="Pip’s Compass"
    >
      <div className="pip-compass-head">
        <h2>
          <Compass aria-hidden="true" /> Pip’s Compass
        </h2>
        <span className="pip-xp-chip" aria-label={`Course XP ${xp}`}>
          <Zap size={12} fill="currentColor" aria-hidden="true" />
          {xp} XP
          {justUnlocked && xpDelta > 0 && <em>+{xpDelta}</em>}
        </span>
      </div>

      <div className="pip-chart">
        <div className="pip-grid-overlay" aria-hidden="true" />
        <img src="/art/ruins.webp" alt="" width="64" />
        <img src="/art/grove.webp" alt="" width="48" />
        <img src="/art/pip.webp" alt="" width="64" />
        <svg viewBox="0 0 100 196" preserveAspectRatio="none" aria-hidden="true">
          {points.slice(1).map(({ x, y }, i) => {
            const from = points[i];
            const mid = (from.y + y) / 2;
            const prevUnitDone = units[i]?.skills.every(
              (s) => s.status === "completed",
            );
            const isActiveLeg =
              prevUnitDone || (nextStop && i + 1 <= nextStop.unitIndex);
            return (
              <path
                key={i}
                className={isActiveLeg ? "route-lit" : "route-dim"}
                vectorEffect="non-scaling-stroke"
                d={`M${from.x} ${from.y} C${from.x} ${mid} ${x} ${mid} ${x} ${y}`}
              />
            );
          })}
        </svg>
        {units.map((u, i) => {
          const unitCompleted = u.skills.every((s) => s.status === "completed");
          const unitIsNext = nextStop?.unitIndex === i;
          const unitStatus = unitCompleted
            ? "completed"
            : unitIsNext
              ? "next"
              : "locked";
          const statusLabel = unitCompleted
            ? "completed"
            : unitIsNext
              ? `next lesson: ${nextStop.skill.title}`
              : "locked";
          return (
            <button
              key={u.id}
              type="button"
              data-status={unitStatus}
              className={
                "pip-stop-node " +
                unitStatus +
                (unitIsNext && justUnlocked ? " just-unlocked" : "")
              }
              style={{ left: points[i].x + "%", top: points[i].y }}
              aria-label={`Unit ${i + 1}, ${u.title}, ${statusLabel}, ${u.skills.filter((s) => s.status === "completed").length} of ${u.skills.length} skills completed`}
              aria-current={active === i ? "location" : undefined}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(undefined)}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(undefined)}
              onClick={() => jump(i)}
            >
              {unitCompleted ? (
                <Check size={16} strokeWidth={3} aria-hidden="true" />
              ) : unitStatus === "locked" ? (
                <LockKeyhole size={14} aria-hidden="true" />
              ) : (
                i + 1
              )}
            </button>
          );
        })}
      </div>

      <div className="pip-legend" aria-label="Map stop legend">
        <span className="legend-pill done">
          <i aria-hidden="true" /> Completed ({completedTotal})
        </span>
        <span className="legend-pill next">
          <i aria-hidden="true" /> Next ({nextTotal})
        </span>
        <span className="legend-pill locked">
          <i aria-hidden="true" /> Locked ({lockedTotal})
        </span>
      </div>

      <strong className="pip-unit-title">{unit.title}</strong>
      <small>
        {unitDone} / {unit.skills.length} skills completed
      </small>

      {nextStop && (
        <button
          type="button"
          className={"pip-next-stop" + (justUnlocked ? " just-unlocked" : "")}
          disabled={busy}
          onClick={() => {
            if (onStartNext) {
              onStartNext(nextStop.skill, nextStop.unitIndex);
            } else {
              jump(nextStop.unitIndex);
            }
          }}
        >
          <span className="pip-next-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            {justUnlocked ? "Unlocked · Next stop" : "Next unlocked stop"}
          </span>
          <span className="pip-next-main">
            <strong>{nextStop.skill.title}</strong>
            <small>
              Unit {nextStop.unitIndex + 1} · +{nextStop.skill.xp} XP
            </small>
          </span>
          <span className="pip-next-go" aria-hidden="true">
            <ArrowRight size={16} />
          </span>
        </button>
      )}
    </nav>
  );
}
