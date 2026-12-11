"use client";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "../../components/Chrome";
import { FieldMission } from "../../components/FieldMission";
import { FieldWorld } from "../../components/FieldWorld";
import { FieldLab } from "../../components/FieldLab";
import { FieldJournal } from "../../components/FieldJournal";
import { api, type Dashboard } from "../../lib/api";
import { emptyJournal, type Journal, type Scene } from "../../lib/field";
import "./field.css";
const tabs = [
  "Missions",
  "Neighborhood",
  "Language lab",
  "Travel journal",
] as const;
export default function Field() {
  const [scenes, S] = useState<Scene[]>([]),
    [j, J] = useState<Journal>(emptyJournal),
    [account, A] = useState<Dashboard | null>(null),
    [tab, T] = useState<string>("Missions"),
    [key, K] = useState(""),
    [msg, M] = useState(""),
    [goal, G] = useState(""),
    [retry, R] = useState(0);
  const refresh = useCallback(
    async () => J(await api<Journal>("/field/journal")),
    [],
  );
  useEffect(() => {
    let live = true;
    Promise.all([api<Scene[]>("/field/catalog"), api<Dashboard>("/dashboard")])
      .then(async ([ss, d]) => {
        if (!live) return;
        const chosen =
          new URLSearchParams(location.search).get("mission") || "";
        const section = new URLSearchParams(location.search).get("section");
        if (tabs.some((t) => t === section)) T(section!);
        if (/^share-[0-9a-f]{24}$/.test(chosen))
          ss = [
            ...ss,
            {
              ...ss.find((s) => s.key === "shelf")!,
              key: chosen,
              title: "A friend’s market challenge",
            },
          ];
        S(ss);
        A(d);
        K(ss.find((s) => s.key === chosen)?.key || "");
        if (d.consented) await refresh();
      })
      .catch((e) => M(e.message));
    return () => {
      live = false;
    };
  }, [refresh, retry]);
  const scene = scenes.find((s) => s.key === key);
  function play(k: string) {
    if (/^share-[0-9a-f]{24}$/.test(k) && !scenes.some((s) => s.key === k)) {
      S([
        ...scenes,
        {
          ...scenes.find((s) => s.key === "shelf")!,
          key: k,
          title: "A friend’s market challenge",
        },
      ]);
    }
    K(k);
    M("");
    window.scrollTo(0, 0);
  }
  async function save(name: string, value: string) {
    if (!account?.consented) {
      M("Enable saved learning on your path or sign up to keep this item.");
      return;
    }
    try {
      await api("/field/note", "POST", { name, value });
      await refresh();
      M("Saved in your travel journal.");
    } catch (e) {
      M((e as Error).message);
    }
  }
  const actions = { journal: j, scenes, save, play };
  return (
    <div className="field">
      <header className="field-nav">
        <a href="/">
          <Brand />
        </a>
        <nav>
          <a href="/learn/">Learning path</a>
          <a href={account?.username ? "/learn/#profile" : "/?auth=login"}>
            {account?.username || "Log in"}
          </a>
        </nav>
      </header>
      <main>
        <div className="field-hero">
          <div>
            <small>LINGOVIA FIELD GUIDE</small>
            <h1>Passport adventures</h1>
            <p>
              Practise Spanish around a Madrid neighborhood, then take your
              words into the world.
            </p>
          </div>
          <img src="/art/pip.webp" alt="Pip, your field guide" />
        </div>
        {!scene && (
          <nav className="field-tabs" aria-label="Field guide sections">
            {tabs.map((t) => (
              <button
                aria-pressed={tab === t}
                key={t}
                onClick={() => {
                  T(t);
                  M("");
                }}
              >
                {t}
              </button>
            ))}
          </nav>
        )}
        {msg && (
          <p className="field-message" role="status">
            {msg} {!account?.consented && <a href="/?auth=signup">Sign up</a>}{" "}
            <button onClick={() => M("")}>Dismiss</button>
          </p>
        )}
        {!scenes.length ? (
          <section className="field-panel">
            <p>Loading field guide…</p>
            <button onClick={() => R(retry + 1)}>Retry</button>
          </section>
        ) : scene ? (
          <FieldMission
            key={scene.key}
            scene={scene}
            saving={!!account?.consented}
            finish={refresh}
            close={() => {
              K("");
              history.replaceState(null, "", "/field/");
            }}
            plan={(k) => save("tomorrow", k)}
          />
        ) : tab === "Missions" ? (
          <>
            <section className="field-panel">
              <h2>What brings you here?</h2>
              {["Travel", "Everyday conversation", "Reading"].map((g, i) => (
                <button
                  key={g}
                  aria-pressed={(goal || j.notes.goal) === g}
                  onClick={() => {
                    G(g);
                    if (account?.consented) void save("goal", g);
                  }}
                >
                  {g}
                </button>
              ))}
              {(goal || j.notes.goal) && (
                <button
                  className="primary"
                  onClick={() =>
                    play(
                      (
                        {
                          Travel: "rail",
                          Reading: "mystery",
                          "Everyday conversation": "cafe",
                        } as Record<string, string>
                      )[goal || j.notes.goal],
                    )
                  }
                >
                  Start suggested mission →
                </button>
              )}
            </section>
            <div className="mission-grid">
              {scenes
                .filter((s) => s.place !== "Unit final")
                .map((s) => (
                  <button key={s.key} onClick={() => play(s.key)}>
                    <span>{s.icon}</span>
                    <small>
                      {s.place} ·{" "}
                      {s.language === "en-GB" ? "English" : "Spanish"}
                    </small>
                    <strong>{s.title}</strong>
                  </button>
                ))}
            </div>
            <section className="field-panel">
              <h2>Offline travel pack</h2>
              <p>
                Download five market questions and sync the completed trip when
                you reconnect.
              </p>
              <a href="/pack/index.html">Open market pack →</a>
            </section>
          </>
        ) : tab === "Neighborhood" ? (
          <FieldWorld {...actions} />
        ) : tab === "Language lab" ? (
          <FieldLab />
        ) : (
          <FieldJournal {...actions} />
        )}
      </main>
      <footer>
        <a href="/policies/">Privacy & terms</a>
      </footer>
    </div>
  );
}
