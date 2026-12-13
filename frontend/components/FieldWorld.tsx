import { useState } from "react";
import { usePassport, list, type TripActions } from "../lib/passport";
const stops = ["Square", "Café", "Station", "Bakery"];
const phrases: Record<string, string[]> = {
  Square: ["Good morning", "Thank you"],
  Café: ["A coffee, please.", "The bill, please."],
  Station: ["One single ticket, please.", "A return ticket, please."],
  Bakery: ["Could you pass the bread, please?", "How much is the bread?"],
};
export function FieldWorld({ journal, play, save }: TripActions) {
  const { t, scenes, course } = usePassport();
  const [stop, P] = useState("Square"),
    [hour, H] = useState(10),
    [pos, X] = useState(0),
    [found, F] = useState<number[]>([]),
    [route, R] = useState(["rail", "menu", "festival"]),
    [feedback, E] = useState(""),
    [object, Q] = useState(0);
  const items = list(journal.notes, "room"),
    pins = list(journal.notes, "pins"),
    itinerary = list(journal.notes, "itinerary");
  const key = stop === "Café" ? "cafe" : "rail";
  const unlocked =
    stop === "Square" ||
    stop === "Bakery" ||
    journal.runs.some((r) => r.scene === "p" + course.id + "-" + key) ||
    journal.skills.some((s) =>
      (stop === "Café"
        ? /café|drink|bakery|tea|water|coffee/i
        : /station|direction|train|ticket/i
      ).test(s.title),
    );
  const names = ["Lamp", "Book", "Chair"],
    icons = ["💡", "📖", "🪑"];
  return (
    <>
      <section className="field-panel">
        <h2>{t("Neighborhood")}</h2>
        <label>
          {t("Time of day")} · {hour}:00{" "}
          <input
            type="range"
            min="5"
            max="23"
            value={hour}
            onChange={(e) => H(+e.target.value)}
          />
        </label>
        <div className={"village " + (hour >= 19 || hour < 7 ? "night" : "")}>
          <strong>
            {t(
              hour < 12 ? "Good morning" : hour < 19 ? "Hello" : "Good evening",
            )}
          </strong>
          <svg
            className="town-map-svg"
            viewBox="0 0 420 120"
            role="img"
            aria-label="Interactive town plaza map"
          >
            <rect x="0" y="92" width="420" height="28" rx="6" fill="#dbe7cf" />
            <path d="M40 94 Q210 72 380 94" stroke="#f7f2dc" strokeWidth="14" fill="none" />
            {stops.map((s, i) => {
              const cx = 56 + i * 102;
              const selected = s === stop;
              return (
                <g
                  key={s}
                  className="town-building"
                  style={{ cursor: "pointer" }}
                  onClick={() => P(s)}
                >
                  <rect
                    x={cx - 32}
                    y="24"
                    width="64"
                    height="56"
                    rx="10"
                    fill={selected ? "#58cc02" : "#fffef8"}
                    stroke={selected ? "#2b6f00" : "#8ea788"}
                    strokeWidth="3"
                  />
                  <polygon
                    points={`${cx - 36},26 ${cx},4 ${cx + 36},26`}
                    fill={selected ? "#46a302" : "#d9825b"}
                  />
                  <text x={cx} y="56" textAnchor="middle" fontSize="20">
                    {["⛲", "☕", "🚉", "🥐"][i]}
                  </text>
                  <text
                    x={cx}
                    y="108"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#1d4234"
                  >
                    {t(s)}
                  </text>
                </g>
              );
            })}
          </svg>
          <div>
            {stops.map((s, i) => (
              <button key={s} aria-pressed={s === stop} onClick={() => P(s)}>
                {["⛲", "☕", "🚉", "🥐"][i]} {t(s)}
              </button>
            ))}
          </div>
        </div>
        <h3>{t(stop)}</h3>
        {unlocked ? (
          <>
            {scenes
              .filter((s) => s.place_key === stop)
              .map((s) => (
                <button key={s.key} onClick={() => play(s.slug)}>
                  {s.title}
                </button>
              ))}
            <h4>{t("Phrasebook")}</h4>
            {phrases[stop].map((v) => (
              <button
                key={v}
                onClick={() =>
                  save(
                    "pins",
                    JSON.stringify(
                      pins.includes(v)
                        ? pins.filter((x) => x !== v)
                        : [...pins, v],
                    ),
                  )
                }
              >
                {pins.includes(v) ? "★" : "☆"} {t(v)}
              </button>
            ))}
          </>
        ) : (
          <button onClick={() => play(key)}>
            🔒 {scenes.find((s) => s.slug === key)?.title} →
          </button>
        )}
      </section>
      <section className="field-panel">
        <h2>{t("Scavenger walk")}</h2>
        <p>
          {found.length === 3
            ? t("Done")
            : t("Find these in order") + " · 📖 → 🔑 → 🌷"}
        </p>
        <div className="street">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i}>
              {pos === i
                ? "🦊"
                : found.includes(i)
                  ? "✓"
                  : ({ 1: "📖", 7: "🔑", 8: "🌷" } as Record<number, string>)[
                      i
                    ] || "·"}
            </span>
          ))}
        </div>
        {[
          ["↑", -3],
          ["←", -1],
          ["↓", 3],
          ["→", 1],
        ].map(([arrow, n]) => (
          <button
            key={arrow}
            disabled={
              pos + Number(n) < 0 ||
              pos + Number(n) > 8 ||
              (n === 1 && pos % 3 === 2) ||
              (n === -1 && pos % 3 === 0)
            }
            onClick={() => {
              const v = pos + Number(n);
              X(v);
              if (v === [1, 7, 8][found.length]) F([...found, v]);
            }}
          >
            {arrow}
          </button>
        ))}
        <button
          onClick={() => {
            F([]);
            X(0);
          }}
        >
          {t("Reset")}
        </button>
      </section>
      <section className="field-panel">
        <h2>{t("Homestay")}</h2>
        <div className="field-room">🏠 {items.join(" ")}</div>
        <p>
          {t("Name the item.")} {icons[object]}
        </p>
        {names.map((w, i) => (
          <button
            key={w}
            onClick={() => {
              if (i !== object) {
                E(t("Try again"));
                return;
              }
              if (!items.includes(icons[i]))
                void save("room", JSON.stringify([...items, icons[i]]));
              Q((i + 1) % 3);
              E(t("Correct") + " · " + t(w));
            }}
          >
            {t(w)}
          </button>
        ))}
        <p role="status">{feedback}</p>
      </section>
      <section className="field-panel">
        <h2>{t("Itinerary")}</h2>
        {[
          ["Station", "rail", "luggage", "mystery"],
          ["Café", "menu", "cafe", "bakery"],
          ["Square", "festival", "texts", "coop"],
        ].map(([label, ...keys], i) => (
          <label key={label}>
            {t(label)}
            <select
              value={route[i]}
              onChange={(e) =>
                R(route.map((x, j) => (i === j ? e.target.value : x)))
              }
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {scenes.find((s) => s.slug === k)?.title}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button onClick={() => save("itinerary", JSON.stringify(route))}>
          {t("Save")}
        </button>
        {itinerary.map((k, i) => (
          <button key={k} onClick={() => play(k)}>
            {i + 1}. {scenes.find((s) => s.slug === k)?.title}
          </button>
        ))}
      </section>
    </>
  );
}
