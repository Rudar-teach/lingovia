import { useEffect, useRef } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  FastForward,
  Flag as FlagIcon,
  LockKeyhole,
  MapPin,
  Share2,
  Star,
  Timer,
} from "lucide-react";
import { PipCompass } from "./PipCompass";
import { artForUnit, UnitIllustration } from "./TravelDetails";
import type { Skill, Unit } from "../lib/api";

const offsets = [0, -52, -78, -32, 24];

export function LearningPath({
  course,
  flag,
  units,
  index,
  setIndex,
  start,
  busy,
  openGuide,
  testOutUnit,
  shareSprint,
}: {
  course: string;
  flag: string;
  units: Unit[];
  index: number;
  setIndex: (v: number) => void;
  start: (s: Skill, mode?: "normal" | "timed" | "legendary") => void;
  busy: boolean;
  openGuide?: (unit: Unit, unitNum: number) => void;
  testOutUnit?: (unit: Unit) => void;
  shareSprint?: (s: Skill) => void;
}) {
  const unitRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mounted = useRef(false);
  const nextSkill = units
    .flatMap((u, unitIndex) =>
      u.skills.map((skill) => ({ skill, unitIndex })),
    )
    .find((entry) => entry.skill.status === "available");

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const target = unitRefs.current[index];
    if (target) {
      target.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    }
  }, [index]);

  function jumpTo(next: number) {
    setIndex(next);
    const target = unitRefs.current[next];
    if (target) {
      target.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    }
  }

  return (
    <>
    <section className="path-column" aria-label="Course units">
      <div className="map-title continuous-bar">
        <div>
          <span className="map-icon">
            <FlagIcon size={15} />
          </span>
          <h2>Skill trail</h2>
        </div>
        <div className="path-controls">
          {nextSkill && (
            <button
              type="button"
              className="primary continue-btn"
              disabled={busy}
              onClick={() => {
                setIndex(nextSkill.unitIndex);
                start(nextSkill.skill);
              }}
            >
              Continue learning <ArrowRight size={15} />
            </button>
          )}
          <span className="unit-pager">
            <button
              disabled={index === 0}
              aria-label="Previous unit"
              onClick={() => jumpTo(index - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            Unit {index + 1} of {units.length}
            <button
              disabled={index === units.length - 1}
              aria-label="Next unit"
              onClick={() => jumpTo(index + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </span>
        </div>
      </div>
      {units.map((unit, uIdx) => {
        const done = unit.skills.filter((s) => s.status === "completed").length;
        const step = 116;
        const height = unit.skills.length * step + 34;
        const line = unit.skills
          .map((_, i) => {
            const x = offsets[i % offsets.length],
              y = 70 + i * step;
            return i === 0
              ? `M ${x} ${y}`
              : `C ${offsets[(i - 1) % offsets.length]} ${y - 52} ${x} ${y - 68} ${x} ${y}`;
          })
          .join(" ");
        return (
          <div
            className="unit-block"
            key={unit.id}
            data-unit-index={uIdx}
            ref={(el) => {
              unitRefs.current[uIdx] = el;
            }}
          >
            <div
              className={
                `banner unit-theme-${uIdx % 3} ` +
                (course !== "Italian"
                  ? "world-unit"
                  : uIdx === 0
                    ? ""
                    : "later-unit")
              }
            >
              {course !== "Italian" && (
                <img
                  className="course-postage"
                  src={"/flags/" + flag + ".webp"}
                  width="80"
                  height="60"
                  decoding="async"
                  alt=""
                />
              )}
              <UnitIllustration art={artForUnit(course, uIdx)} className="unit-banner-art" />
              <div className="banner-content">
                <span className="unit-pill">
                  <MapPin size={13} fill="currentColor" /> Unit {uIdx + 1}
                </span>
                <h2>{unit.title}</h2>
                <p>{unit.description}</p>
                <div className="unit-progress">
                  <div className="segments">
                    {unit.skills.map((s) => (
                      <i
                        className={s.status === "completed" ? "filled" : ""}
                        key={s.id}
                      />
                    ))}
                  </div>
                  <span>
                    {done} / {unit.skills.length} skills
                  </span>
                </div>
                <div className="unit-banner-actions">
                  {openGuide && (
                    <button
                      type="button"
                      className="unit-action-btn"
                      onClick={() => openGuide(unit, uIdx + 1)}
                    >
                      <BookOpen size={14} /> Guidebook
                    </button>
                  )}
                  {uIdx > 0 &&
                    unit.skills.every((s) => s.status === "locked") &&
                    testOutUnit && (
                      <button
                        type="button"
                        className="unit-action-btn jump"
                        disabled={busy}
                        onClick={() => testOutUnit(unit)}
                      >
                        <FastForward size={14} /> Jump here?
                      </button>
                    )}
                </div>
              </div>
            </div>
            <div className="trail" style={{ height }}>
              {uIdx === 0 && (
                <>
                  <div className="north" aria-hidden="true">
                    N<Compass size={25} strokeWidth={1.3} />
                  </div>
                  <img className="scenery ruins" src="/art/ruins.webp" width="134" height="90" decoding="async" alt="" />
                  <img
                    className="scenery grove"
                    loading="lazy"
                    src="/art/grove.webp"
                    width="86"
                    height="86"
                    decoding="async"
                    alt=""
                  />
                  <div className="pip-stop">
                    <span>{course === "Italian" ? "Andiamo!" : "Let’s go!"}</span>
                    <img
                      src="/art/pip.webp"
                      width="124"
                      height="124"
                      decoding="async"
                      alt="Pip the traveling fox"
                    />
                  </div>
                </>
              )}
              <svg
                className="trail-line"
                width="220"
                height={height}
                viewBox={`-110 0 220 ${height}`}
                aria-hidden="true"
              >
                <path
                  d={line}
                  fill="none"
                  stroke="#cad6bf"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="3 13"
                />
              </svg>
              {unit.skills.map((s, i) => {
                const active = s.status === "available",
                  completed = s.status === "completed",
                  legendary = Boolean(s.legendary);
                const crownsCount = s.crowns ?? (legendary ? 5 : completed ? 1 : 0);
                const starsEarned = legendary ? 5 : Math.min(5, crownsCount);
                const Icon = legendary
                  ? Crown
                  : completed
                    ? Check
                    : active
                      ? Star
                      : LockKeyhole;
                return (
                  <div
                    className={
                      "station " + s.status + (legendary ? " legendary" : "")
                    }
                    key={s.id}
                    style={{
                      top: 70 + i * step,
                      left: `calc(var(--track) + ${offsets[i % offsets.length]}px)`,
                    }}
                  >
                    <svg
                      className="skill-ring"
                      viewBox="0 0 100 100"
                      aria-hidden="true"
                    >
                      <circle className="ring-track" cx="50" cy="50" r="43" />
                      <circle className="ring-fill" cx="50" cy="50" r="43" />
                    </svg>
                    <button
                      className="node"
                      aria-label={s.title + ", " + s.status}
                      aria-disabled={s.status === "locked" || busy}
                      onClick={() => !busy && start(s)}
                    >
                      <span>
                        <Icon
                          size={active ? 31 : 27}
                          fill={active || legendary ? "currentColor" : "none"}
                          strokeWidth={completed && !legendary ? 4 : 2.8}
                        />
                      </span>
                    </button>
                    {s.status !== "locked" && (
                      <span
                        className={
                          "crown-pill " +
                          s.status +
                          (legendary ? " legendary" : "")
                        }
                        aria-hidden="true"
                      >
                        <Crown size={11} fill="currentColor" />
                        <span className="crown-pip-row">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              size={8}
                              fill={n <= starsEarned ? "currentColor" : "none"}
                            />
                          ))}
                        </span>
                      </span>
                    )}
                    <div className="station-label">
                      <h3>{s.title}</h3>
                      {active ? (
                        <div className="station-actions">
                          <button
                            className="start"
                            disabled={busy}
                            onClick={() => start(s)}
                          >
                            Start lesson <ArrowRight size={14} />
                          </button>
                          <button
                            type="button"
                            className="mode-chip timed"
                            aria-label={"Timed sprint: " + s.title}
                            title="2-minute Timed Sprint (+2 XP/answer)"
                            disabled={busy}
                            onClick={() => start(s, "timed")}
                          >
                            <Timer size={12} /> Timed
                          </button>
                          <button
                            type="button"
                            className="mode-chip legendary"
                            aria-label={"Legendary challenge: " + s.title}
                            title="Legendary Challenge (harder, no hints, +40 XP)"
                            disabled={busy}
                            onClick={() => start(s, "legendary")}
                          >
                            <Crown size={12} /> Legendary
                          </button>
                        </div>
                      ) : completed ? (
                        <>
                          <div
                            className="crown-stars"
                            role="img"
                            aria-label={
                              legendary
                                ? "Legendary crown, 5 of 5 crown levels"
                                : `Completed, ${starsEarned} of 5 crown levels`
                            }
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                size={12}
                                className={n <= starsEarned ? "earned" : "empty"}
                                fill={n <= starsEarned ? "currentColor" : "none"}
                              />
                            ))}
                          </div>
                          <div className="station-actions">
                            <button
                              type="button"
                              className="mode-chip timed"
                              aria-label={"Timed sprint: " + s.title}
                              disabled={busy}
                              onClick={() => start(s, "timed")}
                            >
                              <Timer size={12} /> Timed
                            </button>
                            <button
                              type="button"
                              className={
                                "mode-chip legendary" +
                                (legendary ? " mastered" : "")
                              }
                              aria-label={"Legendary challenge: " + s.title}
                              disabled={busy}
                              onClick={() => start(s, "legendary")}
                            >
                              <Crown size={12} />{" "}
                              {legendary ? "Legendary ✓" : "Legendary"}
                            </button>
                            {shareSprint && (
                              <button
                                type="button"
                                className="mode-chip share"
                                aria-label={"Challenge a friend on " + s.title}
                                onClick={() => shareSprint(s)}
                              >
                                <Share2 size={12} />
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <span>Locked</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
    <PipCompass units={units} targets={unitRefs} jump={jumpTo} />
    </>
  );
}

export function PathHeading({
  course,
  flag,
  children,
}: {
  course: string;
  flag: string;
  children: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="course-label">
          <img className="tiny-flag" src={"/flags/" + flag + ".webp"} width="23" height="16" alt="" />
          {course} course
        </div>
        <h1>Learning path</h1>
      </div>
      {children}
    </div>
  );
}
