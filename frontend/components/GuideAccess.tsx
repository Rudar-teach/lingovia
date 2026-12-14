"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Compass, Headphones, Volume2 } from "lucide-react";
import { api, type Dashboard } from "../lib/api";
import { speakText, stopSpeaking } from "../lib/speech";
import { AccountForm, type AuthMode } from "./AccountForm";
import { PublicNav } from "./Chrome";
import { TryQuestion } from "./TryQuestion";
import "./GuideAccess.css";

function PhrasePreview({ data }: { data: Dashboard }) {
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => stopSpeaking, []);
  function play(rate: number) {
    setUnavailable(!speakText(data.phrase.italian, data.course.locale, rate));
  }
  return (
    <>
      <h2 lang={data.course.locale}>{data.phrase.italian}</h2>
      <p>{data.phrase.english}</p>
      <div className="preview-buttons">
        <button className="secondary" onClick={() => play(1)}><Volume2 size={18} /> Listen</button>
        <button className="secondary" onClick={() => play(0.7)}>Play slowly</button>
      </div>
      {unavailable && <p role="status">Speech playback is unavailable in this browser.</p>}
    </>
  );
}

export function GuideAccess({ children, passport = false }: { children: ReactNode; passport?: boolean }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<AuthMode | null>(null);

  useEffect(() => {
    let current = true;
    api<Dashboard>("/dashboard").then(
      (result) => { if (current) setData(result); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, []);

  if (data?.username && !data.demo) {
    return passport ? children : <><PublicNav />{children}</>;
  }

  const paused = data?.cloud_unavailable || data?.temporary;
  const Icon = passport ? Compass : Headphones;
  const feature = passport ? "Missions and journal stamps" : "The full video and audio library";
  return (
    <>
      <PublicNav />
      <main className="guest-feature" aria-busy={!data && !failed}>
        <h1>{passport ? "Passport adventures" : "Video & audio guides"}</h1>
        {failed ? (
          <p role="alert">We couldn’t check your session. <button className="text-link" onClick={() => location.reload()}>Try again</button></p>
        ) : !data ? <p role="status">Checking your session…</p> : (
          <>
            <section className="preview-postcard">
              <div className="preview-label"><Icon size={21} /> {data.course.name} · {passport ? "Practice stop" : "Phrase of the day"}</div>
              {passport ? (
                <>
                  <h2>Try a question before your trip</h2>
                  <p>Check your answer without changing your XP or hearts.</p>
                  <TryQuestion course={data.course} />
                </>
              ) : <PhrasePreview data={data} />}
            </section>
            <p>{feature} {passport ? "require" : "requires"} a saved account.
              {paused && " Cloud storage is paused right now—you can still Log in with Google, create a 24-hour browser account, practise here, or continue in the browser demo."}
            </p>
            <div className="preview-buttons">
              <button className="primary" onClick={() => setMode("login")}>Log in</button>
              <button className="secondary" onClick={() => setMode("signup")}>Sign up</button>
              <a className="text-link" href={data.demo ? "/learn/#learn" : "/"}>
                {data.demo ? "Back to learning path" : "Choose a language"}
              </a>
            </div>
            {mode && (
              <AccountForm
                key={mode}
                mode={mode} setMode={setMode} close={() => setMode(null)}
                courseId={data.course.id} courseName={data.course.name} isDemo={!!data.demo}
                cloudUnavailable={Boolean(data.cloud_unavailable)}
                redirectTo={passport ? "/field/" + window.location.search : "/guides/"}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}
