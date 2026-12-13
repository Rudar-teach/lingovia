import { useState } from "react";
import { Check, Mic, RotateCcw, X } from "lucide-react";
import type { Exercise, Value } from "../lib/api";
import { localeForLanguage, speakText } from "../lib/speech";
import { lookupWordGloss, romanizeLine } from "../lib/wordDict";

function vocabIcon(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\b(coffee|caffè|café)\b/.test(lower)) return "☕";
  if (/\b(tea|tè|té)\b/.test(lower)) return "🍵";
  if (/\b(water|acqua|agua)\b/.test(lower)) return "💧";
  if (/\b(milk|latte|leche|lait)\b/.test(lower)) return "🥛";
  if (/\b(train|treno|tren)\b/.test(lower)) return "🚆";
  if (/\b(ticket|biglietto|billet|billete)\b/.test(lower)) return "🎫";
  if (/\b(apple|apples|mela|mele)\b/.test(lower)) return "🍎";
  if (/\b(bread|pane|pain|pan)\b/.test(lower)) return "🥖";
  if (/\b(hotel|room|camera|chambre)\b/.test(lower)) return "🏨";
  if (/\b(sun|sole|sol|soleil)\b/.test(lower)) return "☀️";
  if (/\b(book|libro|livre)\b/.test(lower)) return "📖";
  return null;
}

export function Exercises({
  language,
  item,
  disabled,
  incorrect = false,
  showRoman = false,
  change,
}: {
  language: string;
  item: Exercise;
  disabled: boolean;
  incorrect?: boolean;
  showRoman?: boolean;
  change: (v: Value | null) => void;
}) {
  const [choice, setChoice] = useState("");
  const [words, setWords] = useState<number[]>([]);
  const [left, setLeft] = useState("");
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [gloss, setGloss] = useState<{ word: string; meaning: string } | null>(null);
  const [spoken, setSpoken] = useState("");
  const [listeningMic, setListeningMic] = useState(false);

  function speakPractice() {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setSpoken("Voice check ready in Chrome/Edge; listen & repeat aloud!");
      return;
    }
    const rec = new Rec();
    rec.lang = localeForLanguage(language);
    rec.interimResults = false;
    setListeningMic(true);
    rec.onresult = (e) => {
      const heard = e.results?.[0]?.[0]?.transcript || "";
      setSpoken(heard ? `Heard: “${heard}”` : "No speech detected.");
    };
    rec.onerror = () => setSpoken("Microphone unavailable in this tab.");
    rec.onend = () => setListeningMic(false);
    rec.start();
  }
  function bank(next: number[]) {
    setWords(next);
    change(next.length ? next.map((i) => item.words![i]).join(" ") : null);
  }
  function pair(right: string) {
    const next = { ...pairs, [left]: right };
    setPairs(next);
    setLeft("");
    change(Object.keys(next).length === item.left!.length ? next : null);
  }
  function choose(v: string) {
    setChoice(v);
    change(v.trim() ? v : null);
  }
  return (
    <fieldset disabled={disabled} className="exercise-controls">
      <legend className="sr-only">{item.prompt}</legend>
      {item.text && (
        <div className="prompt-wrap">
          <div className="prompt-row">
            <img src="/art/pip.webp" width="97" height="97" decoding="async" alt="Pip" />
            <div className="speech">
              {item.text.split(/(\s+)/).map((tok, i) => {
                const meaning = /^\s+$/.test(tok) ? null : lookupWordGloss(tok);
                return meaning ? (
                  <button
                    key={i}
                    type="button"
                    className="word-gloss-btn"
                    title="Tap for meaning"
                    onClick={() => {
                      setGloss({ word: tok, meaning });
                      speakText(tok, localeForLanguage(language), 0.85);
                    }}
                  >
                    {tok}
                  </button>
                ) : (
                  <span key={i}>{tok}</span>
                );
              })}
              {showRoman && romanizeLine(item.text) && (
                <small className="roman-line">{romanizeLine(item.text)}</small>
              )}
            </div>
          </div>
          {gloss && (
            <div className="word-gloss-pill" role="status">
              <b>{gloss.word}</b> → {gloss.meaning}
            </div>
          )}
          {item.kind === "typed" && (
            <div className="speak-check-row">
              <button
                type="button"
                className="text-link speak-check-btn"
                onClick={speakPractice}
              >
                <Mic size={14} /> {listeningMic ? "Listening…" : "Practise speaking"}
              </button>
              {spoken && <small>{spoken}</small>}
            </div>
          )}
        </div>
      )}
      {(item.kind === "choice" || item.kind === "blank") && (
        <div className="choices">
          {item.options?.map((v, i) => {
            const art = item.kind === "choice" ? vocabIcon(v) : null;
            return (
              <button
                key={v}
                className={
                  "choice " +
                  (choice === v
                    ? incorrect
                      ? "selected wrong"
                      : "selected"
                    : "")
                }
                aria-pressed={choice === v}
                onClick={() => choose(v)}
              >
                <span>{i + 1}</span>
                {art && (
                  <span className="vocab-emoji" aria-hidden="true">
                    {art}
                  </span>
                )}
                {v}
                {choice === v && (incorrect ? <X size={18} /> : <Check size={18} />)}
              </button>
            );
          })}
        </div>
      )}
      {item.kind === "typed" && (
        <textarea
          autoFocus
          maxLength={512}
          aria-label={"Your answer in " + language}
          placeholder={"Type in " + language + "…"}
          value={choice}
          onChange={(e) => choose(e.target.value)}
          rows={3}
        />
      )}
      {item.kind === "bank" && (
        <>
          <div className="word-slot" aria-label="Your translation">
            {words.length === 0 && <span>Tap words to build your answer</span>}
            {words.map((i) => (
              <button
                className="word selected word-arrived"
                key={i}
                onClick={() => bank(words.filter((n) => n !== i))}
              >
                {item.words![i]}
              </button>
            ))}
          </div>
          <div className="word-bank">
            {item.words?.map((v, i) => (
              <button
                key={i}
                disabled={words.includes(i)}
                className={words.includes(i) ? "word word-used" : "word"}
                onClick={() => bank([...words, i])}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind === "match" && (
        <>
          <p className="instruction">
            Choose an expression, then its matching meaning.
          </p>
          <div className="pairs">
            <div>
              {item.left?.map((v, i) => (
                <button
                  className={"word " + (left === v ? "selected" : "")}
                  disabled={v in pairs}
                  key={v}
                  onClick={() => setLeft(v)}
                >
                  {v}
                  {v in pairs && <small>{i + 1}</small>}
                </button>
              ))}
            </div>
            <div>
              {item.right?.map((v) => (
                <button
                  className="word"
                  disabled={!left || Object.values(pairs).includes(v)}
                  key={v}
                  onClick={() => pair(v)}
                >
                  {v}
                  {Object.values(pairs).includes(v) && (
                    <small>
                      {item.left!.indexOf(
                        Object.keys(pairs).find((k) => pairs[k] === v)!,
                      ) + 1}
                    </small>
                  )}
                </button>
              ))}
            </div>
          </div>
          <button
            className="text-link"
            onClick={() => {
              setPairs({});
              setLeft("");
              change(null);
            }}
          >
            <RotateCcw size={14} /> Reset pairs
          </button>
        </>
      )}
    </fieldset>
  );
}
