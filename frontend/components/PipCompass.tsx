import { Compass } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";
import type { Unit } from "../lib/api";
import "./PipCompass.css";

export function PipCompass({ units, targets, jump }: {
  units: Unit[];
  targets: RefObject<(HTMLDivElement | null)[]>;
  jump: (index: number) => void;
}) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number>();
  const [focus, setFocus] = useState<number>();

  useEffect(() => {
    // Track reading separately from explicit navigation to avoid scroll feedback.
    const blocks = targets.current.slice(0, units.length);
    let observer: IntersectionObserver;
    function observe() {
      observer?.disconnect();
      const line = Math.max(Math.round(innerHeight * 0.4), innerHeight - 480);
      observer = new IntersectionObserver(() => {
        const current = blocks.reduce((last, block, i) =>
          block && block.getBoundingClientRect().top <= line + 2 ? i : last, 0);
        setActive(current);
      }, { rootMargin: `-${line}px 0px -${innerHeight - line - 2}px 0px` });
      blocks.forEach(block => block && observer.observe(block));
    }
    observe();
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [targets, units.length]);

  const shown = hover ?? focus ?? active;
  const unit = units[shown] ?? units[0];
  if (!unit) return null;
  const done = unit.skills.filter(skill => skill.status === "completed").length;
  const points = units.map((_, i) => ({
    x: i % 2 ? 70 : 32,
    y: 28 + i * 140 / Math.max(1, units.length - 1),
  }));

  return (
    <nav className="pip-compass" aria-label="Pip’s Compass">
      <h2><Compass aria-hidden="true" /> Pip’s Compass</h2>
      <div className="pip-chart">
        <img src="/art/ruins.webp" alt="" width="64" />
        <img src="/art/grove.webp" alt="" width="48" />
        <img src="/art/pip.webp" alt="" width="64" />
        <svg viewBox="0 0 100 196" preserveAspectRatio="none" aria-hidden="true">
          {points.slice(1).map(({ x, y }, i) => {
            const from = points[i];
            const mid = (from.y + y) / 2;
            return <path key={i} vectorEffect="non-scaling-stroke"
              d={`M${from.x} ${from.y} C${from.x} ${mid} ${x} ${mid} ${x} ${y}`} />;
          })}
        </svg>
        {units.map((u, i) => (
          <button key={u.id} type="button"
            style={{ left: points[i].x + "%", top: points[i].y }}
            aria-label={`Unit ${i + 1}, ${u.title}, ${u.skills.filter(s => s.status === "completed").length} of ${u.skills.length} skills completed`}
            aria-current={active === i ? "location" : undefined}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(undefined)}
            onFocus={() => setFocus(i)} onBlur={() => setFocus(undefined)}
            onClick={() => jump(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      <strong>{unit.title}</strong>
      <small>{done} / {unit.skills.length} skills completed</small>
    </nav>
  );
}

