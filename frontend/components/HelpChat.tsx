"use client";
import { useEffect, useRef, useState } from "react";
import { api, type Dashboard } from "../lib/api";
import {
  explainActiveExercise,
  findTopic,
  topics,
  type ExerciseContext,
  type Topic,
} from "../lib/help";
type Message = { user?: boolean; text: string; topic?: Topic };
export function HelpChat() {
  const [labels, setLabels] = useState<Record<string, string> | null>(null);
  const activeExercise = useRef<ExerciseContext | null>(null);
  const t = (v: string) => labels?.[v] || v;
  useEffect(() => {
    const ready = (event: Event) => {
      const dict = (event as CustomEvent<Record<string, string>>).detail;
      setLabels(dict);
      M([
        {
          text: dict[
            "Choose a mission to begin. Your journal keeps your stamps and vocabulary."
          ],
        },
      ]);
    };
    const onEx = (event: Event) => {
      activeExercise.current = (event as CustomEvent<ExerciseContext | null>).detail;
    };
    window.addEventListener("passport-ready", ready);
    window.addEventListener("active-exercise", onEx);
    return () => {
      window.removeEventListener("passport-ready", ready);
      window.removeEventListener("active-exercise", onEx);
    };
  }, []);
  const [open, O] = useState(false),
    [input, I] = useState(""),
    [busy, B] = useState(false);
  const [messages, M] = useState<Message[]>([
    {
      text: "Hey there! I’m Pip, your Lingovia trail guide. Ask me what to learn first, how hearts and XP work, or where to find audio & video lessons.",
    },
  ]);
  const last = useRef<Topic | undefined>(undefined),
    end = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "nearest" });
  }, [open, messages]);
  function close() {
    O(false);
    trigger.current?.focus();
  }
  async function ask(text: string) {
    if (!text.trim() || busy) return;
    I("");
    B(true);
    M((m) => [...m.slice(-30), { user: true, text }]);
    if (labels) {
      const lower = text.toLocaleLowerCase();
      const topic = ["Hearts", "Hints"].find(
        (v) =>
          lower.includes(t(v).toLocaleLowerCase()) ||
          lower.includes(v.toLowerCase()),
      );
      const reply =
        topic === "Hearts"
          ? "Each wrong answer costs one heart. One heart returns every five minutes."
          : topic === "Hints"
            ? "You have three hints. One hint returns every five minutes."
            : "Choose a mission to begin. Your journal keeps your stamps and vocabulary.";
      M((m) => [...m, { text: t(reply) }]);
      B(false);
      return;
    }
    const contextual = explainActiveExercise(text, activeExercise.current);
    if (contextual) {
      M((m) => [...m, { text: contextual }]);
      B(false);
      return;
    }
    let topic = findTopic(text, last.current);
    let reply =
      topic?.text ||
      "I can help with Lingovia’s courses, accounts, saved progress and practice tools. Try “How do I unlock a lesson?” or open the visual guide.";
    if (topic?.personal) {
      try {
        const d = await api<Dashboard>("/dashboard");
        const l = d.learner;
        reply +=
          " " +
          (d.username ? d.username : "Your learner") +
          " has " +
          l.hearts +
          "/5 hearts, a " +
          l.streak +
          "-day streak and " +
          l.xp +
          " XP (rank #" +
          (1 + d.board.findIndex((x) => x.me)) +
          ").";
        if (l.next_heart_at)
          reply +=
            " The next heart is due in about " +
            Math.max(
              1,
              Math.ceil((l.next_heart_at * 1000 - Date.now()) / 60000),
            ) +
            " min.";
      } catch {
        reply += " Your current stats are temporarily unavailable.";
      }
    }
    if (topic) last.current = topic;
    M((m) => [
      ...m,
      {
        text: reply,
        topic: topic || topics.find((x) => x.href === "/guides/"),
      },
    ]);
    B(false);
  }
  return (
    <aside className="pip-help" aria-label={t("Ask Pip")}>
      <button
        ref={trigger}
        className="pip-trigger"
        aria-expanded={open}
        onClick={() => O(!open)}
      >
        <img src="/art/pip.webp" alt="" width="30" height="30" />
        {t("Ask Pip")}
      </button>
      {open && (
        <section
          className="pip-chat"
          aria-label={t("Ask Pip")}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <header>
            <strong>
              Pip · {labels ? t("Passport adventures") : "Website guide"}
            </strong>
            <button
              onClick={close}
              aria-label={labels ? t("Back") : "Close chat"}
            >
              ×
            </button>
          </header>
          <div className="pip-log" role="log" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.user ? "pip-user" : "pip-reply"}>
                {m.text}
                {m.topic && <a href={m.topic.href}>{m.topic.title} →</a>}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="pip-chips">
            {(labels
              ? ["Start", "Hearts", "Hints"].map(t)
              : [
                  "Getting started",
                  "Your hearts",
                  "XP and leaderboard",
                  "Video tour",
                ]
            ).map((q) => (
              <button key={q} disabled={busy} onClick={() => ask(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
          >
            <input
              autoFocus
              aria-label={t("Ask Pip")}
              maxLength={300}
              value={input}
              onChange={(e) => I(e.target.value)}
              placeholder={labels ? t("Ask Pip") : "Ask about Lingovia…"}
            />
            <button disabled={busy || !input.trim()}>
              {busy ? "…" : t("Send")}
            </button>
          </form>
        </section>
      )}
    </aside>
  );
}
