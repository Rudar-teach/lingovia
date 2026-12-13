import { useState } from "react";
import { HintButton } from "./HintButton";
import { PassportSeal } from "./TravelDetails";
import { type Term, arrayNote } from "../lib/field";
import { usePassport, type TripActions } from "../lib/passport";
export function FieldJournal({ journal: j, play, save, freshStamp }: TripActions & { freshStamp?: string }) {
  const { scenes, words, labels, t, course } = usePassport();
  const vocabulary = words.map((w) => [w.text, w.icon]);
  const [quiz, Z] = useState<Term[]>([]),
    [index, I] = useState(0),
    [answer, A] = useState(""),
    [feedback, F] = useState(""),
    [level, H] = useState(0),
    [capsule, C] = useState(""),
    [compare, B] = useState(""),
    [share, L] = useState("");
  const title = (k: string) =>
    scenes.find((s) => s.key === k || s.slug === k)?.title ||
    (k.startsWith("share-") ? "A friend’s market challenge" : k);
  const shelf = arrayNote(j.notes, "shelf"),
    pins = arrayNote(j.notes, "pins");
  const stampByScene = new Map(j.runs.map((run) => [run.scene, run]));
  const stamps = [...stampByScene.keys()];
  const terms = j.runs.flatMap((r) => r.learned),
    review = [
      ...new Map(
        [...j.runs.flatMap((r) => r.mistakes)].map((t) => [t.term, t]),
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
    .map(([term, clue]) => ({ term, clue, reason: t("Vocabulary shelf") }));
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
        <h2>{t("Skills passport")}</h2>
        <p>{t("Finish a mission to earn a stamp.")}</p>
        {!!stampByScene.size && (
          <div className="passport-seals">
            {[...stampByScene].map(([key, run]) => (
              <button className="passport-seal-button" key={key} onClick={() => play(key.replace(/^p[1-7]-/, ""))}>
                <PassportSeal
                  courseId={course.id}
                  locale={course.locale}
                  day={run.day}
                  fresh={key === freshStamp}
                  title={title(key)}
                  icon={scenes.find((scene) => scene.key === key || scene.slug === key)?.icon}
                />
              </button>
            ))}
          </div>
        )}
        <h3>{t("Weekly recap")}</h3>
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
          <p>{t("Finish a mission to earn a stamp.")}</p>
        )}
        {j.notes.tomorrow && (
          <button onClick={() => play(j.notes.tomorrow)}>
            {t("Tomorrow’s challenge")} · {title(j.notes.tomorrow)}
          </button>
        )}
      </section>
      <section className="field-panel">
        <h2>{t("Vocabulary shelf")}</h2>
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
            {m} {w}
          </button>
        ))}
        <p>
          <button disabled={!options.length} onClick={() => begin(options)}>
            {t("Review")}
          </button>
          <button disabled={!review.length} onClick={() => begin(review)}>
            {t("Review mistakes")} ({review.length})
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
              [
                ...new Set([
                  ...card.term.split(" "),
                  words[3].text,
                  words[4].text,
                ]),
              ]
                .sort()
                .map((w) => (
                  <button key={w} onClick={() => A((answer + " " + w).trim())}>
                    {w}
                  </button>
                ))}
            <HintButton
              key={reviewRun + ":" + index}
              path={
                "/hints/journal/" +
                reviewRun +
                "/" +
                index +
                "?scene=p" +
                course.id +
                "-shelf"
              }
              term={card.term}
              labels={labels}
            />
            <input
              aria-label={t("Your answer")}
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
                  F(index === 4 ? t("Done") : t("Correct"));
                } else {
                  F(t("Try again"));
                  H(1);
                }
              }}
            >
              {t("Check answer")}
            </button>
          </div>
        )}
        <p role="status">{feedback}</p>
      </section>
      <section className="field-panel">
        <h2>{t("Review")}</h2>
        <select
          aria-label={t("Review")}
          value={compare}
          onChange={(e) => B(e.target.value)}
        >
          <option value="">{t("Skills passport")}</option>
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
                {t(i ? "Latest attempt" : "First attempt")} · {r.day}
              </h4>
              {r.entries.map((e) => e.value).join(" → ")}
            </div>
          ))}
      </section>
      <section className="field-panel">
        <h2>{t("Postcards from Pip")}</h2>
        {!units.length && <p>{t("Locked")}</p>}
        {units.map((u) => (
          <article key={u.unit_id} className="village">
            <img src="/art/pip.webp" width="65" alt="Pip" />
            <b>
              {t("Unit")} {units.indexOf(u) + 1} · {t("Done")}
            </b>
            <button onClick={() => play("unit-" + u.unit_id)}>
              {t("Final mission")}
            </button>
          </article>
        ))}
        <h3>{t("Word creatures")}</h3>
        {[
          ["Café", "☕🦊", "Café fox"],
          ["Station", "🚂🦉", "Station owl"],
          ["Plaza", "🌷🐇", "Garden hare"],
        ].map(([place, icon, name]) => {
          const count = stamps.filter(
            (k) =>
              scenes.find((s) => s.key === k || s.slug === k)?.place_key ===
              (place === "Plaza" ? "Square" : place),
          ).length;
          return (
            <p key={place}>
              {count >= 2 ? icon : "🔒"}{" "}
              {t(place === "Plaza" ? "Square" : place)} · {Math.min(count, 2)}/2
            </p>
          );
        })}
        <h3>{t("Skill constellation")}</h3>
        <div className="constellation">
          {["Greetings", "Food and drinks", "Travel"].map((group, i) => (
            <section key={group}>
              <b>✦ {t(["Everyday conversation", "Café", "Travel"][i])}</b>
              {j.skills
                .filter((s) =>
                  [
                    /greet|meet|friend|intro|hello/i,
                    /café|drink|bakery|water|takeaway|tea|food/i,
                    /station|directions|ticket|train|way|travel/i,
                  ][i].test(s.title),
                )
                .map((s) => (
                  <small key={s.id}>└ ✦ {s.id}</small>
                ))}
            </section>
          ))}
        </div>
      </section>
      <section className="field-panel">
        <h2>{t("Sentence time capsule")}</h2>
        {earlier && (
          <p>
            {t("Sentence time capsule")} · {earlier.text}
          </p>
        )}
        <textarea
          aria-label={t("Sentence time capsule")}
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
          {t("Save")}
        </button>
        {earlier && earlier.count >= j.skills.length && (
          <p>{t("Complete another course skill to revise your sentence.")}</p>
        )}
      </section>
      <section className="field-panel print-card">
        <h2>{t("Print travel card")}</h2>
        <label>
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => showGuides(e.target.checked)}
          />{" "}
          {t("Reading support")}
        </label>
        {[
          ...new Set([...pins.map((w) => t(w)), ...terms.map((t) => t.term)]),
        ].map((w) => (
          <p key={w}>
            {w}
            {guides && pronunciation[w] && <small> · {pronunciation[w]}</small>}
          </p>
        ))}
        {!pins.length && !terms.length && (
          <p>{t("Finish a mission to earn a stamp.")}</p>
        )}
        <button onClick={() => window.print()}>{t("Print travel card")}</button>
      </section>
      <section className="field-panel">
        <h2>{t("Share challenge")}</h2>
        <p>{t("Market vocabulary")} · 5</p>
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
          {t("Share challenge")}
        </button>
        {share && (
          <input
            readOnly
            aria-label={t("Share challenge")}
            value={share}
            onFocus={(e) => e.target.select()}
          />
        )}
      </section>
    </>
  );
}
