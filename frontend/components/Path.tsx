import { useEffect, useRef } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Flag as FlagIcon,
  LockKeyhole,
  MapPin,
  Star,
} from "lucide-react";
import type { Skill, Unit } from "../lib/api";

const offsets = [0, -50, -76, -30, 20];

export function LearningPath({
  course,
  flag,
  units,
  index,
  setIndex,
  start,
  busy,
}: {
  course: string;
  flag: string;
  units: Unit[];
  index: number;
  setIndex: (v: number) => void;
  start: (s: Skill) => void;
  busy: boolean;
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
    <section className="path-column" aria-label="Course units">
      <div className="map-title continuous-bar">
        <div>
          <span className="map-icon">
            <FlagIcon size={15} />
          </span>
          <h3>Skill trail</h3>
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
        const height = unit.skills.length * 106 + 26;
        const line = unit.skills
          .map((_, i) => {
            const x = offsets[i % offsets.length],
              y = 66 + i * 106;
            return i === 0
              ? `M ${x} ${y}`
              : `C ${offsets[(i - 1) % offsets.length]} ${y - 47} ${x} ${y - 63} ${x} ${y}`;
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
                course !== "Italian"
                  ? "banner world-unit"
                  : uIdx === 0
                    ? "banner"
                    : "banner later-unit"
              }
            >
              {course !== "Italian" && (
                <img
                  className="course-postage"
                  src={"/flags/" + flag + ".webp"}
                  alt=""
                />
              )}
              <div className="balloon" aria-hidden="true">
                <i />
                <b />
              </div>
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
              </div>
            </div>
            <div className="trail" style={{ height }}>
              {uIdx === 0 && (
                <>
                  <div className="north" aria-hidden="true">
                    N<Compass size={25} strokeWidth={1.3} />
                  </div>
                  <img className="scenery ruins" src="/art/ruins.webp" alt="" />
                  <img
                    className="scenery grove"
                    loading="lazy"
                    src="/art/grove.webp"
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
                  completed = s.status === "completed";
                const Icon = completed ? Check : active ? Star : LockKeyhole;
                return (
                  <div
                    className={"station " + s.status}
                    key={s.id}
                    style={{
                      top: 66 + i * 106,
                      left: `calc(var(--track) + ${offsets[i % offsets.length]}px)`,
                    }}
                  >
                    <svg
                      className="skill-ring"
                      viewBox="0 0 92 92"
                      aria-hidden="true"
                    >
                      <circle className="ring-track" cx="46" cy="46" r="41" />
                      <circle className="ring-fill" cx="46" cy="46" r="41" />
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
                          fill={active ? "currentColor" : "none"}
                          strokeWidth={completed ? 4 : 2.8}
                        />
                      </span>
                    </button>
                    {s.status !== "locked" && (
                      <span
                        className={"crown-pill " + s.status}
                        aria-hidden="true"
                      >
                        <Crown size={11} fill="currentColor" />
                        {completed ? "1" : "0"}
                      </span>
                    )}
                    <div className="station-label">
                      <h4>{s.title}</h4>
                      {active ? (
                        <button
                          className="start"
                          disabled={busy}
                          onClick={() => start(s)}
                        >
                          Start lesson <ArrowRight size={14} />
                        </button>
                      ) : (
                        <span>
                          {completed ? "Completed · 1 crown" : "Locked"}
                        </span>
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
          <img className="tiny-flag" src={"/flags/" + flag + ".webp"} alt="" />
          {course} course
        </div>
        <h1>Learning path</h1>
      </div>
      {children}
    </div>
  );
}
