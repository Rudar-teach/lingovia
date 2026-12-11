"use client";
import { useEffect, useRef, useState } from "react";
import { api, type Dashboard } from "../lib/api";
import { findTopic, topics, type Topic } from "../lib/help";
type Message = { user?: boolean; text: string; topic?: Topic };
export function HelpChat() {
  const [open, O] = useState(false),
    [input, I] = useState(""),
    [busy, B] = useState(false);
  const [messages, M] = useState<Message[]>([
    {
      text: "Hi, I’m Pip, your Lingovia guide. Ask what you can practise, where to start, or how hearts and XP work.",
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
          (d.consented ? "Your learner" : "The demo learner") +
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
    <aside className="pip-help" aria-label="Lingovia help">
      <button
        ref={trigger}
        className="pip-trigger"
        aria-expanded={open}
        onClick={() => O(!open)}
      >
        <img src="/art/pip.webp" alt="" width="30" height="30" />
        Ask Pip
      </button>
      {open && (
        <section
          className="pip-chat"
          aria-label="Pip help chat"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <header>
            <strong>Pip · Website guide</strong>
            <button onClick={close} aria-label="Close chat">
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
            {[
              "Getting started",
              "Your hearts",
              "XP and leaderboard",
              "Video tour",
            ].map((q) => (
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
              aria-label="Ask Pip a question"
              maxLength={300}
              value={input}
              onChange={(e) => I(e.target.value)}
              placeholder="Ask about Lingovia…"
            />
            <button disabled={busy || !input.trim()}>
              {busy ? "…" : "Send"}
            </button>
          </form>
        </section>
      )}
    </aside>
  );
}
