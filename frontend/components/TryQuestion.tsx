"use client";
import { useState } from "react";
import { Play, Volume2 } from "lucide-react";
import { api, type Dashboard } from "../lib/api";
import { speakSequence } from "../lib/speech";

type Sample = { prompt: string; text: string; options: string[] };

export function TryQuestion({ course }: { course: Pick<Dashboard["course"], "id" | "locale"> }) {
  const [sample, setSample] = useState<Sample | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    answer: string;
  } | null>(null);
  async function tryIt(value?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    const path = "/courses/" + course.id + "/sample";
    try {
      if (value) setFeedback(await api(path, "POST", { value }));
      else setSample(await api(path));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sample-box">
      {sample ? (
        <>
          <p>
            {sample.prompt}{" "}
            <button
              type="button"
              className="text-link inline-audio"
              onClick={() =>
                speakSequence([
                  { text: sample.prompt, lang: "en-US", rate: 0.95 },
                  { text: sample.text, lang: course.locale, rate: 0.85 },
                ])
              }
            >
              <Volume2 size={14} /> Listen
            </button>
          </p>
          <h3 lang={course.locale}>{sample.text}</h3>
          <div className="sample-options">
            {sample.options.map((v) => (
              <button
                disabled={busy || !!feedback}
                key={v}
                onClick={() => tryIt(v)}
              >
                {v}
              </button>
            ))}
          </div>
          {feedback && (
            <p className="sample-result" role="status">
              {feedback.correct
                ? "Correct!"
                : `The answer is “${feedback.answer}”.`}{" "}
              <button onClick={() => setFeedback(null)}>Try again</button>
            </p>
          )}
        </>
      ) : (
        <button
          className="sample-trigger"
          disabled={busy}
          onClick={() => tryIt()}
        >
          <Play size={16} fill="currentColor" />{" "}
          {busy ? "Loading…" : "Try a sample question"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
