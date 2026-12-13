"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Captions,
  Coffee,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { playChime } from "../lib/sound";
import { speakText, stopSpeaking } from "../lib/speech";

type MenuItemId = "tea" | "coffee" | "water" | "milk" | "sugar" | "latte";

type MenuItem = {
  id: MenuItemId;
  english: string;
  italian: string;
  keyHint: string;
};

type CafeOrder = {
  id: string;
  target: MenuItemId;
  italian: string;
  translation: string;
  note: string;
};

const MENU_ITEMS: MenuItem[] = [
  { id: "tea", english: "Tea", italian: "Un tè", keyHint: "1" },
  { id: "coffee", english: "Coffee", italian: "Un caffè", keyHint: "2" },
  { id: "water", english: "Water", italian: "Acqua", keyHint: "3" },
  { id: "milk", english: "Milk", italian: "Latte", keyHint: "4" },
  { id: "sugar", english: "Sugar", italian: "Zucchero", keyHint: "5" },
  { id: "latte", english: "Coffee & Milk", italian: "Caffè con latte", keyHint: "6" },
];

const ORDER_ROUNDS: CafeOrder[][] = [
  [
    {
      id: "tea-order",
      target: "tea",
      italian: "Un tè, per favore.",
      translation: "A tea, please.",
      note: "tè = tea · per favore = please",
    },
    {
      id: "coffee-order",
      target: "coffee",
      italian: "Un caffè, per favore.",
      translation: "A coffee, please.",
      note: "caffè = coffee · per favore = please",
    },
    {
      id: "water-order",
      target: "water",
      italian: "Acqua, per favore.",
      translation: "Water, please.",
      note: "acqua = water · per favore = please",
    },
  ],
  [
    {
      id: "milk-order",
      target: "milk",
      italian: "Latte, per favore.",
      translation: "Milk, please.",
      note: "latte = milk · per favore = please",
    },
    {
      id: "sugar-order",
      target: "sugar",
      italian: "Zucchero, grazie!",
      translation: "Sugar, thank you!",
      note: "zucchero = sugar · grazie = thank you",
    },
    {
      id: "latte-order",
      target: "latte",
      italian: "Caffè con latte, per favore.",
      translation: "Coffee with milk, please.",
      note: "caffè = coffee · con = with · latte = milk",
    },
  ],
];

function MenuArt({ id }: { id: MenuItemId }) {
  switch (id) {
    case "tea":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <path d="M22 14c0-4 4-6 4-10M34 14c0-4 4-6 4-10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
          <path d="M14 22h30v17a14 14 0 0 1-14 14h-2a14 14 0 0 1-14-14V22Z" fill="#58CC02" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M44 26h5a6 6 0 0 1 0 12h-5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M28 22v10l4 3-4 3-4-3 4-3" fill="#58CC02" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="29" cy="56" rx="18" ry="3.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case "coffee":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <path d="M24 14c0-3 3-5 3-8M34 14c0-3 3-5 3-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
          <path d="M15 24h28v13c0 8-6 14-14 14s-14-6-14-14V24Z" fill="#8D5524" fillOpacity="0.28" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M43 27h5a5.5 5.5 0 0 1 0 11h-5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="29" cy="24" rx="14" ry="3.5" fill="#8D5524" fillOpacity="0.45" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="29" cy="54" rx="18" ry="3.5" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <path d="M18 14h28l-4 38a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4L18 14Z" fill="#1CB0F6" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M21 30c4-3 8 3 12 0s8 3 10 0l-2 21H23l-2-21Z" fill="#1CB0F6" fillOpacity="0.45" />
          <circle cx="30" cy="40" r="2.2" fill="#FFFFFF" />
          <circle cx="37" cy="46" r="1.6" fill="#FFFFFF" />
        </svg>
      );
    case "milk":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <path d="M22 14h20l4 10v28a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V24l4-10Z" fill="#FFC800" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M22 14h20v6H22z" fill="#1CB0F6" fillOpacity="0.25" stroke="currentColor" strokeWidth="2.4" />
          <rect x="23" y="31" width="18" height="14" rx="3" fill="#FFFFFF" fillOpacity="0.7" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case "sugar":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <rect x="14" y="30" width="18" height="18" rx="3" fill="#CE82FF" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.6" />
          <rect x="33" y="32" width="18" height="16" rx="3" fill="#CE82FF" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.6" />
          <rect x="24" y="15" width="17" height="17" rx="3" fill="#CE82FF" fillOpacity="0.3" stroke="currentColor" strokeWidth="2.6" />
          <circle cx="20" cy="37" r="1.2" fill="currentColor" />
          <circle cx="31" cy="22" r="1.2" fill="currentColor" />
        </svg>
      );
    case "latte":
      return (
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <path d="M18 20h24l-3 32a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4l-3-32Z" fill="#FF9600" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M41 25h5a5 5 0 0 1 0 10h-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M19 20c3-4 8-5 11-3 3-2 8-1 11 3H19Z" fill="#FFFFFF" fillOpacity="0.85" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M21 37h18l-1 14H22l-1-14Z" fill="#8D5524" fillOpacity="0.35" />
        </svg>
      );
  }
}

export function CafeRush({
  close,
  onContinueNext,
}: {
  close: () => void;
  onContinueNext?: () => void;
}) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<MenuItemId | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<CafeOrder[]>([]);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [done, setDone] = useState(false);

  const orders = ORDER_ROUNDS[roundIdx % ORDER_ROUNDS.length];
  const current = orders[step];

  const playOrderAudio = useCallback((phrase: string) => {
    const spoke = speakText(phrase, "it-IT", 0.85);
    if (!spoke) playChime("tap");
  }, []);

  useEffect(() => {
    if (done) return;
    playOrderAudio(current.italian);
    return () => stopSpeaking();
  }, [done, current.italian, playOrderAudio]);

  const choose = useCallback(
    (itemId: MenuItemId) => {
      if (done || picked !== null) return;
      setPicked(itemId);
      if (itemId === current.target) {
        setScore((s) => s + 1);
        playChime("correct");
      } else {
        setMissed((prev) =>
          prev.some((m) => m.id === current.id) ? prev : [...prev, current],
        );
        playChime("incorrect");
      }
    },
    [done, picked, current],
  );

  const advance = useCallback(() => {
    if (picked === null) return;
    if (step + 1 < orders.length) {
      setStep((s) => s + 1);
      setPicked(null);
    } else {
      setDone(true);
      playChime("complete");
    }
  }, [picked, step, orders.length]);

  const replayRound = useCallback(() => {
    setRoundIdx((r) => (r + 1) % ORDER_ROUNDS.length);
    setStep(0);
    setPicked(null);
    setScore(0);
    setMissed([]);
    setDone(false);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (done) return;
      if (picked === null && /^[1-6]$/.test(e.key)) {
        const item = MENU_ITEMS[Number(e.key) - 1];
        if (item) {
          e.preventDefault();
          choose(item.id);
        }
        return;
      }
      if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        playOrderAudio(current.italian);
        return;
      }
      if (e.key === "Enter" && picked !== null) {
        e.preventDefault();
        advance();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, done, picked, choose, playOrderAudio, current.italian, advance]);

  const pickedItem = picked ? MENU_ITEMS.find((m) => m.id === picked) : null;
  const isCorrect = picked === current.target;

  return (
    <div
      className="cafe-rush-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cafe-rush-title"
    >
      <section className="cafe-rush-card">
        <header className="cafe-rush-head">
          <div className="cafe-rush-brand">
            <img
              src="/art/unit-cafe.webp"
              width="36"
              height="36"
              alt=""
              className="cafe-rush-scene"
            />
            <div>
              <h2 id="cafe-rush-title">Café Rush</h2>
              <p className="cafe-rush-sub">
                Untimed mini-game · {done ? "Recap" : `Order ${step + 1} of ${orders.length}`}
              </p>
            </div>
          </div>
          <div className="cafe-rush-head-actions">
            {!done && (
              <button
                type="button"
                className="secondary cafe-rush-caption-btn"
                aria-pressed={captionsOn}
                onClick={() => setCaptionsOn((v) => !v)}
              >
                <Captions size={16} />
                <span>{captionsOn ? "Captions on" : "Captions off"}</span>
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label="Close Café Rush"
              onClick={close}
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {!done ? (
          <>
            <div className="cafe-rush-order-box">
              <img
                src="/art/pip.webp"
                width="58"
                height="58"
                alt="Pip the mascot ordering at the café"
                className="cafe-rush-pip"
              />
              <div className="cafe-rush-bubble">
                <div className="cafe-rush-bubble-top">
                  <span className="cafe-rush-speaker">Pip orders in Italian</span>
                  <button
                    type="button"
                    className="text-link cafe-rush-replay"
                    onClick={() => playOrderAudio(current.italian)}
                  >
                    <Volume2 size={16} /> Replay audio
                  </button>
                </div>
                {captionsOn ? (
                  <p className="cafe-rush-phrase" lang="it">
                    “{current.italian}”
                  </p>
                ) : (
                  <p className="cafe-rush-phrase muted">
                    Listen carefully or turn Captions back on.
                  </p>
                )}
              </div>
            </div>

            <div className="cafe-rush-menu" role="group" aria-label="Illustrated café menu">
              {MENU_ITEMS.map((item) => {
                const chosen = picked === item.id;
                const answer = picked !== null && item.id === current.target;
                const wrong = chosen && !answer;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => choose(item.id)}
                    aria-label={`${item.english} (key ${item.keyHint})`}
                    className={
                      "cafe-menu-item" +
                      (answer ? " is-correct" : "") +
                      (wrong ? " is-wrong" : "")
                    }
                  >
                    <span className="cafe-menu-key" aria-hidden="true">
                      {item.keyHint}
                    </span>
                    <span className="cafe-menu-art">
                      <MenuArt id={item.id} />
                    </span>
                    <span className="cafe-menu-name">{item.english}</span>
                    {picked !== null && (
                      <span className="cafe-menu-it" lang="it">
                        {item.italian}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div
                className={"cafe-rush-feedback " + (isCorrect ? "ok" : "miss")}
                role="status"
                aria-live="polite"
              >
                <div>
                  <strong>
                    {isCorrect
                      ? "Esatto!"
                      : `Not quite — you tapped ${pickedItem?.english}.`}
                  </strong>
                  <p>
                    <span lang="it">“{current.italian}”</span> means{" "}
                    <b>“{current.translation}”</b>{" "}
                    <span className="cafe-rush-gloss">({current.note})</span>
                  </p>
                </div>
                <button type="button" className="primary" onClick={advance}>
                  {step + 1 < orders.length ? "Next order" : "See recap"}{" "}
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="cafe-rush-recap">
            <div className="cafe-rush-recap-hero">
              <img
                src="/art/pip.webp"
                width="64"
                height="64"
                alt="Pip celebrating"
                className="cafe-rush-pip"
              />
              <div>
                <span className="cafe-rush-score-pill">
                  <Sparkles size={15} /> {score}/{orders.length} orders served
                </span>
                <h3>
                  {score === orders.length
                    ? "Ottimo lavoro! Every order served."
                    : "Nice café shift! Quick word recap:"}
                </h3>
              </div>
            </div>

            {missed.length > 0 ? (
              <div className="cafe-rush-missed">
                <h4>Missed words recap</h4>
                <ul>
                  {missed.map((item) => (
                    <li key={item.id}>
                      <div>
                        <b lang="it">{item.italian}</b>
                        <span> — {item.translation}</span>
                        <small>{item.note}</small>
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Replay audio for ${item.italian}`}
                        onClick={() => playOrderAudio(item.italian)}
                      >
                        <Volume2 size={15} /> Listen
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="cafe-rush-perfect" role="status">
                Zero missed words — you understood all 3 Italian orders!
              </p>
            )}

            <div className="cafe-rush-recap-actions">
              {onContinueNext && (
                <button type="button" className="primary wide" onClick={onContinueNext}>
                  Continue to next lesson <ArrowRight size={17} />
                </button>
              )}
              <button type="button" className="secondary wide" onClick={replayRound}>
                <RotateCcw size={16} /> Play another round
              </button>
              <button type="button" className="text-link" onClick={close}>
                Back to lesson summary
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
