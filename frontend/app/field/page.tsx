"use client";
import { useEffect, useState } from "react";
import { Brand, ThemeToggle, useTheme } from "../../components/Chrome";
import { onProgressChanged } from "../../lib/broadcast";
import { FieldMission } from "../../components/FieldMission";
import { FieldWorld } from "../../components/FieldWorld";
import { FieldLab } from "../../components/FieldLab";
import { FieldJournal } from "../../components/FieldJournal";
import { api } from "../../lib/api";
import { emptyJournal, type Journal } from "../../lib/field";
import {
  PassportContext,
  usePassport,
  type Passport,
  type NativeScene,
} from "../../lib/passport";
import "./field.css";

export default function Field() {
  const [data, D] = useState<Passport | null>(null),
    [failed, F] = useState(false);
  useEffect(() => {
    let live = true;
    api<Passport>("/passport")
      .then((d) => {
        if (live) {
          D(d);
          window.dispatchEvent(
            new CustomEvent("passport-ready", { detail: d.labels }),
          );
        }
      })
      .catch(async () => {
        try {
          const d = await api<{ username: string | null; demo?: boolean }>("/dashboard");
          if (!d.username || d.demo) {
            location.replace("/?auth=login");
            return;
          }
        } catch {}
        if (live) F(true);
      });
    return () => {
      live = false;
    };
  }, []);
  if (!data)
    return (
      <main className="field-panel" aria-busy={!failed}>
        <Brand />
        {failed && (
          <p>
            <button onClick={() => location.reload()}>Retry</button>
          </p>
        )}
      </main>
    );
  return (
    <PassportContext.Provider value={data}>
      <Trip key={data.course.id} />
    </PassportContext.Provider>
  );
}
const tabs = ["Missions", "Neighborhood", "Language lab", "Travel journal"];
function Trip() {
  const { course, t, scenes, username } = usePassport(),
    [journal, J] = useState<Journal>(emptyJournal),
    [tab, T] = useState("Missions"),
    [key, K] = useState(""),
    [freshStamp, setFreshStamp] = useState(""),
    [goal, G] = useState(""),
    [msg, M] = useState("");
  const { dark, toggleDark } = useTheme();
  async function refresh() {
    J(await api<Journal>("/field/journal?course=" + course.id));
  }
  useEffect(() => {
    const params = new URLSearchParams(location.search),
      section = params.get("section"),
      mission = params.get("mission") || "";
    if (section && tabs.includes(section)) T(section);
    if (
      scenes.some((s) => s.slug === mission) ||
      /^share-[0-9a-f]{24}$/.test(mission)
    )
      K(mission);
    refresh().catch(() => M(t("Please try again.")));
    return onProgressChanged(() => {
      void refresh();
    });
  }, [course.id]);
  function play(slug: string) {
    K(slug);
    setFreshStamp("");
    M("");
    history.replaceState(
      null,
      "",
      slug ? "/field/?mission=" + encodeURIComponent(slug) : "/field/?section=" + encodeURIComponent(tab),
    );
    window.scrollTo(0, 0);
  }
  async function save(name: string, value: string) {
    try {
      await api("/field/note?course=" + course.id, "POST", { name, value });
      await refresh();
      M(t("Saved"));
    } catch {
      M(t("Please try again."));
    }
  }
  let scene: NativeScene | undefined = scenes.find((s) => s.slug === key);
  if (/^share-[0-9a-f]{24}$/.test(key)) {
    scene = {
      ...scenes.find((s) => s.slug === "shelf")!,
      slug: key,
      key: "p" + course.id + "-" + key,
      title: t("Market vocabulary"),
    };
  }
  const actions = { journal, play, save };
  return (
    <div className="field" lang={course.locale}>
      <header className="field-nav">
        <a href="/">
          <Brand />
        </a>
        <nav>
          <a href="/">{t("Languages")}</a>
          <a href="/learn/">{t("Learning path")}</a>
          <a href="/learn/#profile">{username}</a>
          <ThemeToggle dark={dark} toggle={toggleDark} />
        </nav>
      </header>
      <main>
        <div className="field-hero">
          <div>
            <small>{course.name}</small>
            <h1>{t("Passport adventures")}</h1>
            <p>{t("Choose a mission to practise an everyday conversation.")}</p>
          </div>
          <img src="/art/pip.webp" alt="Pip" />
        </div>
        {!scene && (
          <nav className="field-tabs" aria-label={t("Passport adventures")}>
            {tabs.map((v) => (
              <button
                key={v}
                aria-pressed={tab === v}
                onClick={() => {
                  T(v);
                  M("");
                }}
              >
                {t(v)}
              </button>
            ))}
          </nav>
        )}
        {msg && <p role="status">{msg}</p>}
        {scene ? (
          <FieldMission
            key={scene.key}
            scene={scene}
            saving
            finish={refresh}
            close={() => play("")}
            viewJournal={() => {
              setFreshStamp(scene.key);
              K("");
              T("Travel journal");
              history.replaceState(null, "", "/field/?section=Travel%20journal");
              window.scrollTo(0, 0);
            }}
            plan={(v) => save("tomorrow", v)}
          />
        ) : tab === "Missions" ? (
          <>
            <section className="field-panel">
              <h2>{t("Start")}</h2>
              {["Travel", "Everyday conversation", "Reading"].map((g) => (
                <button
                  key={g}
                  aria-pressed={(goal || journal.notes.goal) === g}
                  onClick={() => {
                    G(g);
                    void save("goal", g);
                  }}
                >
                  {t(g)}
                </button>
              ))}
              {(goal || journal.notes.goal) && (
                <button
                  onClick={() =>
                    play(
                      (
                        {
                          Travel: "rail",
                          "Everyday conversation": "cafe",
                          Reading: "mystery",
                        } as Record<string, string>
                      )[goal || journal.notes.goal],
                    )
                  }
                >
                  {t("Start")} →
                </button>
              )}
            </section>
            <div className="mission-grid">
              {scenes
                .filter((s) => s.place_key !== "final")
                .map((s) => (
                  <button key={s.key} onClick={() => play(s.slug)}>
                    <span>{s.icon}</span>
                    <small>
                      {s.place} · {course.name}
                    </small>
                    <strong>{s.title}</strong>
                  </button>
                ))}
            </div>
            <section className="field-panel">
              <h2>{t("Offline practice")}</h2>
              <a href="/pack/index.html">{t("Market pack")} →</a>
            </section>
          </>
        ) : tab === "Neighborhood" ? (
          <FieldWorld {...actions} />
        ) : tab === "Language lab" ? (
          <FieldLab />
        ) : (
          <FieldJournal {...actions} freshStamp={freshStamp} />
        )}
      </main>
      <footer>
        <a href="/policies/">{t("Privacy and terms")}</a>
      </footer>
    </div>
  );
}
