import type { Learner } from "../lib/api";

export type UnitArt = "cafe" | "station" | "market";

export function artForUnit(course: string, index: number): UnitArt {
  const scenes: UnitArt[] =
    course === "Italian"
      ? ["cafe", "station", "market"]
      : course === "British English"
        ? ["cafe", "market", "station"]
        : ["market", "cafe", "station"];
  return scenes[index] ?? "market";
}

export function UnitIllustration({
  art,
  className,
}: {
  art: UnitArt;
  className: string;
}) {
  return (
    <img
      src={`/art/unit-${art}.webp`}
      className={className}
      width="204"
      height="204"
      decoding="async"
      alt=""
    />
  );
}

export function StreakWeek({
  days,
}: {
  days: NonNullable<Learner["streak_week"]>;
}) {
  const weekday = new Intl.DateTimeFormat("en", {
    weekday: "short",
    timeZone: "UTC",
  });
  const fullDate = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <ol className="streak-week" aria-label="Activity over the last seven days">
      {days.map(({ day, practiced }, index) => {
        const date = new Date(day + "T12:00:00Z");
        const isToday = index === days.length - 1;
        return (
          <li
            key={day}
            className={practiced ? "practiced" : ""}
            aria-current={isToday ? "date" : undefined}
          >
            <span className="sr-only">
              {fullDate.format(date)}. {practiced ? "Practiced" : "No practice"}
              .
            </span>
            <span aria-hidden="true">
              {isToday ? "Today" : weekday.format(date)}
            </span>
            <span className="streak-dot" aria-hidden="true">
              {practiced ? "✓" : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function PassportSeal({
  courseId,
  locale,
  day,
  title,
  icon,
  fresh = false,
}: {
  courseId: number;
  locale: string;
  day: string;
  title: string;
  icon?: string;
  fresh?: boolean;
}) {
  const date = new Date(day + "T12:00:00Z");
  return (
    <span
      className={`passport-seal seal-course-${courseId}${fresh ? " seal-fresh" : ""}`}
    >
      <span className="passport-seal-icon" aria-hidden="true">
        {icon || "✦"}
      </span>
      <strong>{title}</strong>
      <time dateTime={day}>
        {new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(date)}
      </time>
    </span>
  );
}
