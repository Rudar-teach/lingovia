import { useState } from "react";
import { HintButton } from "./HintButton";
import { type Actions, type Term, arrayNote, vocabulary } from "../lib/field";
export function FieldJournal({ journal: j, scenes, play, save }: Actions) {
  const [quiz, Z] = useState<Term[]>([]),
    [index, I] = useState(0),
    [answer, A] = useState(""),
    [feedback, F] = useState(""),
    [level, H] = useState(0),
    [capsule, C] = useState(""),
    [compare, B] = useState(""),
    [share, L] = useState("");
  const title = (k: string) =>
    scenes.find((s) => s.key === k)?.title ||
    (k.startsWith("share-") ? "A friend’s market challenge" : k);
  const shelf = arrayNote(j.notes, "shelf"),
    pins = arrayNote(j.notes, "pins");
  const stamps = [...new Set(j.runs.map((r) => r.scene))];
  const terms = j.runs.flatMap((r) => r.learned),
    review = [
      ...new Map(
        [...j.runs.flatMap((r) => r.mistakes), ...(j.lesson_review || [])].map(
          (t) => [t.term, t],
        ),
      ).values(),
    ];
  const week = j.runs.filter((r) => r.day >= j.week_start),
    units = j.skills.filter(
      (s, i, a) =>
        a.findIndex((v) => v.unit_id === s.unit_id) === i &&
        a.filter((v) => v.unit_id === s.unit_id).length >= s.unit_size,
    );
  const card = quiz[index];
  const [reviewRun, setReviewRun] = useState("");
  const [guides, showGuides] = useState(false);
  const pronunciation: Record<string, string> = {
    水: "mizu",
    駅: "eki",
    ありがとう: "arigatō",
    네: "ne",
    물: "mul",
    버스: "beoseu",
    agua: "AH-gwah",
    pan: "pahn",
    leche: "LEH-cheh",
    té: "teh",
    sal: "sahl",
    "Un café": "oon kah-FEH",
    "Un té": "oon TEH",
    "La cuenta, por favor": "lah KWEHN-tah, por fah-VOR",
  };
  const options = vocabulary
    .filter(([w]) => shelf.includes(w))
    .map(([term, clue]) => ({ term, clue, reason: "Spanish vocabulary" }));
  function begin(list: Term[]) {
    setReviewRun(crypto.randomUUID());
    Z(Array.from({ length: 5 }, (_, i) => list[i % list.length]));
    I(0);
    A("");
    F("");
    H(2);
  }
  const first = j.runs.find((r) => r.scene === compare),
    last = j.runs.filter((r) => r.scene === compare).at(-1);
  const earlier = j.notes.capsule
    ? (JSON.parse(j.notes.capsule) as { text: string; count: number })
    : null;
  return (
    <>
      <section className="field-panel">
        <h2>Skills passport</h2>
        <p>
          Finish a field mission to collect its dated stamp. Select a stamp to
          replay the challenge.
        </p>
        {stamps.map((k) => (
          <button className="stamp-btn" key={k} onClick={() => play(k)}>
            {scenes.find((s) => s.key === k)?.icon} {title(k)}
            <small>{j.runs.find((r) => r.scene === k)?.day}</small>
          </button>
        ))}
        <h3>Weekly recap</h3>
        {week.length ? (
          Array.from(new Set(week.map((r) => r.scene)))
            .slice(-3)
            .map((k) => (
              <p key={k}>
                ✓ {title(k)} ·{" "}
                <i>{week.find((r) => r.scene === k)?.learned[0]?.term}</i>
              </p>
            ))
        ) : (
          <p>Your first completed mission this week will appear here.</p>
        )}
        {j.notes.tomorrow && (
          <button onClick={() => play(j.notes.tomorrow)}>
            Next challenge · {title(j.notes.tomorrow)}
          </button>
        )}
      </section>
      <section className="field-panel">
        <h2>Vocabulary shelf</h2>
        {vocabulary.map(([w, m, icon]) => (
          <button
            key={w}
            aria-pressed={shelf.includes(w)}
            onClick={() =>
              save(
                "shelf",
                JSON.stringify(
                  shelf.includes(w)
                    ? shelf.filter((x) => x !== w)
                    : [...shelf, w],
                ),
              )
            }
          >
            {icon} {w} · {m}
          </button>
        ))}
        <p>
          <button disabled={!options.length} onClick={() => begin(options)}>
            Practise five shelf words
          </button>
          <button disabled={!review.length} onClick={() => begin(review)}>
            Replay mistakes and guesses ({review.length})
          </button>
        </p>
        {card && (
          <div>
            <b>
              {index + 1} / 5 · {card.clue}
            </b>
            <p>
              {level === 0
                ? ""
                : level === 1
                  ? card.term
                      .split(" ")
                      .map((w) => w[0] + "…")
                      .join(" ")
                  : card.term.split(" ").reverse().join(" · ")}
            </p>
            {level === 2 &&
              [...new Set([...card.term.split(" "), "ayer", "hoy"])]
                .sort()
                .map((w) => (
                  <button key={w} onClick={() => A((answer + " " + w).trim())}>
                    {w}
                  </button>
                ))}
            <HintButton
              key={reviewRun + ":" + index}
              path={"/hints/journal/" + reviewRun + "/" + index}
              term={card.term}
            />
            <input
              aria-label="Recall answer"
              value={answer}
              onChange={(e) => A(e.target.value)}
            />
            <button
              onClick={() => {
                const norm = (s: string) =>
                  s
                    .normalize("NFC")
                    .toLowerCase()
                    .replace(/[¿?¡!.,]/g, "")
                    .trim();
                if (norm(answer) === norm(card.term)) {
                  I(index + 1);
                  A("");
                  H(Math.max(0, level - 1));
                  F(index === 4 ? "Five reviews complete." : "Correct!");
                } else {
                  F("Try again · " + card.reason);
                  H(1);
                }
              }}
            >
              Check recall
            </button>
          </div>
        )}
        <p role="status">{feedback}</p>
      </section>
      <section className="field-panel">
        <h2>Before and after</h2>
        <select
          aria-label="Compare attempts"
          value={compare}
          onChange={(e) => B(e.target.value)}
        >
          <option value="">Choose a stamped mission</option>
          {stamps.map((k) => (
            <option key={k} value={k}>
              {title(k)}
            </option>
          ))}
        </select>
        {first &&
          last &&
          [first, last].map((r, i) => (
            <div key={i}>
              <h4>
                {i ? "Latest" : "First"} · {r.day}
              </h4>
              {r.entries.map((e) => e.value).join(" → ")}
            </div>
          ))}
      </section>
      <section className="field-panel">
        <h2>Postcards from Pip</h2>
        {!units.length && (
          <p>Complete all the skills in a course unit to open its postcard.</p>
        )}
        {units.map((u) => (
          <article key={u.unit_id} className="village">
            <img src="/art/pip.webp" width="65" alt="Pip" />
            <b>Greetings from {u.unit}!</b>
            <p>
              You finished every stop on the {u.course} trail. See you at the
              next station! — Pip
            </p>
            <button onClick={() => play("unit-" + u.unit_id)}>
              Take this unit’s final mission
            </button>
          </article>
        ))}
        <h3>Word creatures</h3>
        {[
          ["Café", "☕🦊", "Café fox"],
          ["Station", "🚂🦉", "Station owl"],
          ["Plaza", "🌷🐇", "Garden hare"],
        ].map(([place, icon, name]) => {
          const count = stamps.filter(
            (k) => scenes.find((s) => s.key === k)?.place === place,
          ).length;
          return (
            <p key={place}>
              {count >= 2 ? icon + " " + name : "🔒 " + name} ·{" "}
              {Math.min(count, 2)}/2 different {place} missions
            </p>
          );
        })}
        <h3>Skill constellation</h3>
        <div className="constellation">
          {["Greetings", "Food and drinks", "Travel"].map((group, i) => (
            <section key={group}>
              <b>✦ {group}</b>
              {j.skills
                .filter((s) =>
                  [
                    /greet|meet|friend|intro|hello/i,
                    /café|drink|bakery|water|takeaway|tea|food/i,
                    /station|directions|ticket|train|way|travel/i,
                  ][i].test(s.title),
                )
                .map((s) => (
                  <small key={s.id}>
                    └ {s.course} · {s.title}
                  </small>
                ))}
            </section>
          ))}
        </div>
      </section>
      <section className="field-panel">
        <h2>Sentence time capsule</h2>
        {earlier && <p>Your earlier sentence · {earlier.text}</p>}
        <textarea
          aria-label="Sentence for your capsule"
          maxLength={240}
          value={capsule}
          onChange={(e) => C(e.target.value)}
        />
        <button
          disabled={
            !capsule.trim() || (!!earlier && earlier.count >= j.skills.length)
          }
          onClick={() =>
            save(
              "capsule",
              JSON.stringify({ text: capsule, count: j.skills.length }),
            )
          }
        >
          {earlier ? "Save improved sentence" : "Seal sentence"}
        </button>
        {earlier && earlier.count >= j.skills.length && (
          <p>Complete another course skill to revise it.</p>
        )}
      </section>
      <section className="field-panel print-card">
        <h2>My travel card</h2>
        <label>
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => showGuides(e.target.checked)}
          />{" "}
          Include available pronunciation guides
        </label>
        {[...new Set([...pins, ...terms.map((t) => t.term)])].map((w) => (
          <p key={w}>
            {w}
            {guides && pronunciation[w] && <small> · {pronunciation[w]}</small>}
          </p>
        ))}
        {!pins.length && !terms.length && (
          <p>
            Pin a neighborhood phrase or complete a mission to fill your card.
          </p>
        )}
        <button onClick={() => window.print()}>Print travel card</button>
      </section>
      <section className="field-panel">
        <h2>Challenge a friend</h2>
        <p>
          Share a five-question market challenge. The link contains only the
          activity.
        </p>
        <button
          onClick={() => {
            const link =
              location.origin +
              "/field/?mission=share-" +
              crypto.randomUUID().replaceAll("-", "").slice(0, 24);
            L(link);
            navigator.clipboard?.writeText(link).catch(() => {});
          }}
        >
          Get challenge link
        </button>
        {share && (
          <input
            readOnly
            aria-label="Private challenge link"
            value={share}
            onFocus={(e) => e.target.select()}
          />
        )}
      </section>
    </>
  );
}
