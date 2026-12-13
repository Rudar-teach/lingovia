"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Globe2, Play } from "lucide-react";
import { api, type Dashboard } from "../lib/api";
import type { AuthMode } from "./AccountForm";
import { Brand, ThemeToggle } from "./Chrome";
import "./GuestPreview.css";

type Language = { id: number; name: string; flag: string };

export function GuestPreview({ data, dark, toggleDark, authenticate, selectCourse, launch }: {
  data: Dashboard;
  dark: boolean;
  toggleDark: () => void;
  authenticate: (mode: AuthMode) => void;
  selectCourse: (id: number) => Promise<void>;
  launch: (id: number) => Promise<void>;
}) {
  const lesson = data.demo_lesson;
  const [choosing, setChoosing] = useState(false);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [selected, setSelected] = useState(data.course.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!lesson && new URLSearchParams(location.search).has("preview")) setChoosing(true);
  }, [lesson]);

  useEffect(() => {
    if (!choosing) return;
    let current = true;
    api<Language[]>("/courses").then(
      (list) => { if (current) setLanguages(list); },
      (reason: Error) => { if (current) setError(reason.message); },
    );
    return () => { current = false; };
  }, [choosing]);

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      setChoosing(false);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="guest-preview">
      <header className="welcome-nav">
        <div>
          <a href="/" aria-label="Lingovia home"><Brand /></a>
          <nav aria-label="Account">
            <ThemeToggle dark={dark} toggle={toggleDark} />
            <button type="button" className="secondary" onClick={() => authenticate("login")}>Log in</button>
          </nav>
        </div>
      </header>
      <main className="guest-preview-main">
        <img src="/art/guest-globe.webp" width="264" height="264" alt="" />
        <div className="guest-preview-card">
          <span className="atlas-symbol"><Globe2 size={25} aria-hidden="true" /></span>
          <h1>{lesson ? lesson.completed ? "Demo complete!" : lesson.title : choosing ? "Choose your language" : "Try one lesson"}</h1>
          <p>{lesson
            ? lesson.completed ? "Create an account or log in to open the full course." : `${data.course.name} · One lesson with five exercises`
            : "Pick a language and play one lesson. Log in or sign up to unlock the full course."}</p>
          {data.cloud_unavailable && (
            <p className="guest-storage-note" role="status">Cloud saving is paused. The demo still works in this browser.</p>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {choosing && !lesson ? (
            <>
              <fieldset className="guest-languages">
                <legend className="sr-only">Language</legend>
                {languages.map((language) => (
                  <label key={language.id}>
                    <input type="radio" name="guest-language" value={language.id} checked={selected === language.id} disabled={busy} onChange={() => setSelected(language.id)} />
                    <img src={"/flags/" + language.flag + ".webp"} width="24" height="18" alt="" />
                    {language.name}
                  </label>
                ))}
              </fieldset>
              <button type="button" className="primary wide" disabled={busy || !languages.length}
                onClick={() => void act(() => selectCourse(selected))}>
                {busy ? "Opening…" : "Continue"} <ArrowRight size={17} />
              </button>
            </>
          ) : lesson ? (
            !lesson.completed && <button type="button" className="primary wide" disabled={busy}
              onClick={() => void act(() => launch(lesson.id))}>
              <Play size={16} /> {busy ? "Opening…" : "Start demo lesson"}
            </button>
          ) : (
            <button type="button" className="primary wide" onClick={() => setChoosing(true)}>
              {data.cloud_unavailable ? "Try browser demo" : "Try demo"} <ArrowRight size={17} />
            </button>
          )}
          <button type="button" className={lesson?.completed ? "primary wide" : "secondary wide"} onClick={() => authenticate("signup")}>
            Sign up
          </button>
        </div>
      </main>
    </div>
  );
}
