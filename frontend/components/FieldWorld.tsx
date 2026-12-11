import { useState } from "react";
import { type Actions, arrayNote } from "../lib/field";
const places = ["Plaza", "Café", "Station", "Bakery"];
const phrases: Record<string, string[]> = {
  Plaza: ["Buenos días · Good morning", "Hasta luego · See you later"],
  Café: ["Un café, por favor · A coffee please", "La cuenta · The bill"],
  Station: [
    "¿Dónde está la estación? · Where is the station?",
    "Un billete de ida · A one-way ticket",
  ],
  Bakery: [
    "Una barra de pan · A loaf of bread",
    "¿Cuánto cuesta? · How much does it cost?",
  ],
};
export function FieldWorld({ journal, scenes, play, save }: Actions) {
  const [place, P] = useState("Plaza"),
    [hour, H] = useState(10),
    [pos, X] = useState(0),
    [found, F] = useState<number[]>([]),
    [route, R] = useState(["rail", "menu", "festival"]),
    [feedback, E] = useState(""),
    [room, Q] = useState("💡");
  const pins = arrayNote(journal.notes, "pins"),
    items = arrayNote(journal.notes, "room"),
    itinerary = arrayNote(journal.notes, "itinerary");
  const objects = [
    ["💡", "lámpara"],
    ["📖", "libro"],
    ["🪑", "silla"],
  ];
  function unlocked(p: string) {
    return (
      p === "Plaza" ||
      p === "Bakery" ||
      journal.runs.some((r) => r.scene === (p === "Café" ? "cafe" : "rail")) ||
      journal.skills.some((s) =>
        (p === "Café"
          ? /caf|drink|bakery|tea|water|takeaway/i
          : /direction|station|ticket|train|tube/i
        ).test(s.title),
      )
    );
  }
  return (
    <>
      <section className="field-panel">
        <h2>Neighborhood walk</h2>
        <label>
          Local time · {hour}:00{" "}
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
            {hour < 12
              ? "Buenos días"
              : hour < 19
                ? "Buenas tardes"
                : "Buenas noches"}
          </strong>
          <div>
            {places.map((p, i) => (
              <button key={p} aria-pressed={p === place} onClick={() => P(p)}>
                {["⛲", "☕", "🚉", "🥐"][i]} {p} {unlocked(p) ? "" : "🔒"}
              </button>
            ))}
          </div>
        </div>
        <h3>{place}</h3>
        {unlocked(place) ? (
          <>
            {scenes
              .filter((s) => s.place === place)
              .map((s) => (
                <button key={s.key} onClick={() => play(s.key)}>
                  {s.title}
                </button>
              ))}
            <h4>Phrasebook</h4>
            {phrases[place].map((p) => (
              <button
                key={p}
                onClick={() =>
                  save(
                    "pins",
                    JSON.stringify(
                      pins.includes(p)
                        ? pins.filter((x) => x !== p)
                        : [...pins, p],
                    ),
                  )
                }
              >
                {pins.includes(p) ? "★" : "☆"} {p}
              </button>
            ))}
          </>
        ) : (
          <button onClick={() => play(place === "Café" ? "cafe" : "rail")}>
            Complete {place === "Café" ? "the café order" : "the train mission"}{" "}
            to unlock this place
          </button>
        )}
      </section>
      <section className="field-panel">
        <h2>Scavenger walk</h2>
        <p>Start at the top left. Find the book, key, and flower in order.</p>
        <b>
          {
            [
              "Un paso a la derecha. Busca el libro.",
              "Dos pasos abajo. Busca la llave.",
              "Un paso a la derecha. Busca la flor.",
              "Found all three!",
            ][found.length]
          }
        </b>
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
            aria-label={"Move " + arrow}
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
            X(0);
            F([]);
          }}
        >
          Start over
        </button>
      </section>
      <section className="field-panel">
        <h2>Homestay</h2>
        <div className="field-room">🏠 {items.join(" ")}</div>
        <p>Choose the Spanish label to furnish the room with {room}.</p>
        {objects.map(([icon, name]) => (
          <button
            key={name}
            onClick={() => {
              if (icon !== room) {
                E("Try a different object.");
                return;
              }
              if (!items.includes(icon))
                void save("room", JSON.stringify([...items, icon]));
              Q(objects[(objects.findIndex((o) => o[0] === icon) + 1) % 3][0]);
              E("Correct · " + name);
            }}
          >
            {name}
          </button>
        ))}
        <p role="status">{feedback}</p>
      </section>
      <section className="field-panel">
        <h2>Your itinerary</h2>
        {[
          ["Destination", "rail", "luggage", "mystery"],
          ["Meal", "menu", "cafe", "bakery"],
          ["Activity", "festival", "coop", "texts"],
        ].map(([label, ...keys], i) => (
          <label key={label}>
            {label}
            <select
              value={route[i]}
              onChange={(e) =>
                R(route.map((x, j) => (i === j ? e.target.value : x)))
              }
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {scenes.find((s) => s.key === k)?.title}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button onClick={() => save("itinerary", JSON.stringify(route))}>
          Save route
        </button>
        {itinerary.map((k, i) => (
          <button key={k} onClick={() => play(k)}>
            {i + 1}. {scenes.find((s) => s.key === k)?.title}
          </button>
        ))}
      </section>
    </>
  );
}
