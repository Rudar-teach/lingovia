"use client";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Clock,
  Crown,
  Flame,
  Gem,
  Gift,
  Heart,
  Printer,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  Volume2,
  Zap,
} from "lucide-react";
import { api, type Dashboard, type Unit } from "../lib/api";
import { notifyProgressChanged } from "../lib/broadcast";
import { playChime } from "../lib/sound";
import { localeForLanguage, speakText } from "../lib/speech";
import { Modal } from "./Chrome";

export function ShopModal({
  data,
  close,
  updated,
}: {
  data: Dashboard;
  close: () => void;
  updated: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const inv = data.inventory;

  async function buy(item: string) {
    setBusy(true);
    setMsg("");
    try {
      await api("/shop/buy", "POST", { item });
      playChime("complete");
      notifyProgressChanged("shop");
      setMsg("Purchased!");
      updated();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function claimWager() {
    setBusy(true);
    setMsg("");
    try {
      await api("/shop/claim-wager", "POST");
      playChime("complete");
      notifyProgressChanged("wager");
      setMsg("Claimed +100 gems!");
      updated();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const items = [
    {
      id: "freeze",
      name: "Streak Freeze",
      desc: `Protects your streak for 1 missed day (${inv?.streak_freezes ?? 0}/2 held).`,
      price: 200,
      icon: <Shield size={18} />,
    },
    {
      id: "xp_boost",
      name: "2× XP Booster (15 min)",
      desc: inv?.xp_boost_active
        ? `Active now (${Math.ceil((inv.xp_boost_seconds || 0) / 60)} min left)`
        : "Double all lesson & timed sprint XP for 15 minutes.",
      price: 100,
      icon: <Zap size={18} />,
    },
    {
      id: "amulet",
      name: "7-Day Streak Wager",
      desc: inv?.wager_active
        ? "Active! Keep a 7-day streak to win 100 gems."
        : "Stake 50 gems to win 100 gems at a 7-day streak.",
      price: 50,
      icon: <Flame size={18} />,
    },
    {
      id: "outfit_explorer",
      name: "Explorer Pip Outfit",
      desc: inv?.pip_outfit === "explorer" ? "Equipped on Pip!" : "Give Pip a classic explorer badge.",
      price: 150,
      icon: <Sparkles size={18} />,
    },
    {
      id: "outfit_crown",
      name: "Royal Crown Pip Outfit",
      desc: inv?.pip_outfit === "crown" ? "Equipped on Pip!" : "Dress Pip with a golden crown emblem.",
      price: 150,
      icon: <Crown size={18} />,
    },
  ];

  return (
    <Modal title={`Pip’s Gem Shop · ${data.learner.gems} gems`} close={close} icon={<Gem />}>
      <div className="extras-list">
        {items.map((it) => (
          <div className="extras-row" key={it.id}>
            <div>
              <strong>
                {it.icon} {it.name}
              </strong>
              <small>{it.desc}</small>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={busy || data.learner.gems < it.price}
              onClick={() => void buy(it.id)}
            >
              <Gem size={13} /> {it.price}
            </button>
          </div>
        ))}
        {inv?.wager_ready && (
          <button type="button" className="primary wide" disabled={busy} onClick={() => void claimWager()}>
            Claim 100-Gem Streak Wager!
          </button>
        )}
      </div>
      {msg && (
        <p className="extras-status" role="status">
          {msg}
        </p>
      )}
    </Modal>
  );
}

export function UnitGuideModal({
  course,
  locale,
  unit,
  unitNumber,
  close,
}: {
  course: string;
  locale: string;
  unit: Unit;
  unitNumber: number;
  close: () => void;
}) {
  const tips: Record<string, string[]> = {
    Italian: [
      "Nouns ending in -o are usually masculine (il tavolo); nouns ending in -a are usually feminine (la piazza).",
      "Use 'per favore' to make any café or travel request polite.",
    ],
    Spanish: [
      "Use '¿...?' around questions and 'por favor' for polite requests.",
      "Adjectives agree in gender and number with the noun (maleta pequeña).",
    ],
    French: [
      "Always greet with 'Bonjour' before asking a question in shops and bakeries.",
      "Silent final consonants are common in French; listen with Slow (0.7×) mode.",
    ],
    Japanese: [
      "Polite sentences commonly end in -ます (-masu) or です (desu).",
      "Particles like は (wa) mark the topic and を (o) marks the direct object.",
    ],
    Korean: [
      "Polite declarative and question sentences end in -요 (-yo) or -습니다 (-seumnida).",
      "Verbs always come at the end of Korean sentences.",
    ],
  };
  const notes = tips[course] || [
    "Listen to full phrases first, then practise word order and polite requests aloud.",
    "Replay any skill to raise its crown level or attempt Legendary mode for +40 XP.",
  ];

  return (
    <Modal title={`Unit ${unitNumber} Guidebook · ${unit.title}`} close={close} icon={<BookOpen />}>
      <div className="print-sheet">
        <p>{unit.description}</p>
        <div className="guide-notes">
          <h3>Grammar & Travel Tips</h3>
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <h3>Unit Skills & Vocabulary</h3>
          <ul className="guide-vocab-list">
            {unit.skills.map((s) => (
              <li key={s.id}>
                <span>
                  <b>{s.title}</b> ({s.status})
                </span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => speakText(s.title, locale, 0.9)}
                >
                  <Volume2 size={14} /> Hear
                </button>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          className="secondary wide no-print"
          onClick={() => window.print()}
        >
          <Printer size={16} /> Print / Save PDF Cheat Sheet
        </button>
      </div>
    </Modal>
  );
}

type PracticeExercise = {
  id: number;
  kind: string;
  prompt: string;
  text: string;
  options: string[];
  answer: string;
};

export function PracticeModal({
  kind,
  courseId,
  targetId = 0,
  title,
  locale,
  close,
  done,
}: {
  kind: "unit_test_out" | "heart_practice" | "listening" | "weak_words";
  courseId: number;
  targetId?: number;
  title: string;
  locale: string;
  close: () => void;
  done: () => void;
}) {
  const [practiceId, setPracticeId] = useState("");
  const [items, setItems] = useState<PracticeExercise[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<{
    correct: number;
    total: number;
    passed: boolean;
    xp_awarded: number;
    hearts: number;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ id: string; exercises: PracticeExercise[] }>("/practice/start", "POST", {
      kind,
      course_id: courseId,
      target_id: targetId,
    })
      .then((res) => {
        setPracticeId(res.id);
        setItems(res.exercises);
      })
      .catch((e) => setError((e as Error).message));
  }, [kind, courseId, targetId]);

  async function pick(choice: string) {
    const next = [...answers, choice];
    setAnswers(next);
    if (choice.toLowerCase() === items[idx].answer.toLowerCase()) {
      playChime("correct");
    } else {
      playChime("incorrect");
    }
    if (idx + 1 < items.length) {
      setIdx(idx + 1);
      return;
    }
    try {
      const res = await api<NonNullable<typeof result>>(`/practice/${practiceId}/finish`, "POST", {
        answers: next,
      });
      setResult(res);
      playChime("complete");
      notifyProgressChanged("practice");
      done();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const current = items[idx];

  return (
    <Modal title={title} close={close} icon={kind === "heart_practice" ? <Heart /> : <Volume2 />}>
      {error && <p role="alert">{error}</p>}
      {result ? (
        <div className="practice-result">
          <h3>
            {result.correct} / {result.total} correct
          </h3>
          <p>
            {result.passed ? "Great job!" : "Keep practising!"}
            {result.xp_awarded > 0 ? ` +${result.xp_awarded} XP earned.` : ""}
            {kind === "heart_practice" ? ` Hearts now ${result.hearts}/5.` : ""}
          </p>
          <button type="button" className="primary wide" onClick={close}>
            Done
          </button>
        </div>
      ) : current ? (
        <div className="practice-box">
          <small>
            Question {idx + 1} of {items.length}
          </small>
          <h3>{current.prompt}</h3>
          {kind === "listening" ? (
            <button
              type="button"
              className="secondary wide"
              onClick={() => speakText(current.text, locale, 0.85)}
            >
              <Volume2 size={16} /> Play Audio (Text Hidden)
            </button>
          ) : (
            <p className="speech">{current.text}</p>
          )}
          <div className="choices">
            {current.options.map((opt) => (
              <button key={opt} type="button" className="choice" onClick={() => void pick(opt)}>
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        !error && <p>Loading practice…</p>
      )}
    </Modal>
  );
}

const SCRIPTS = [
  { char: "あ", sound: "a", group: "Japanese Hiragana" },
  { char: "い", sound: "i", group: "Japanese Hiragana" },
  { char: "う", sound: "u", group: "Japanese Hiragana" },
  { char: "え", sound: "e", group: "Japanese Hiragana" },
  { char: "お", sound: "o", group: "Japanese Hiragana" },
  { char: "カ", sound: "ka", group: "Japanese Katakana" },
  { char: "キ", sound: "ki", group: "Japanese Katakana" },
  { char: "ㄱ", sound: "g/k", group: "Korean Hangul" },
  { char: "ㄴ", sound: "n", group: "Korean Hangul" },
  { char: "ㅁ", sound: "m", group: "Korean Hangul" },
  { char: "ㅏ", sound: "a", group: "Korean Hangul" },
  { char: "è", sound: "eh (caffè)", group: "Romance Accents" },
  { char: "ñ", sound: "ny (español)", group: "Romance Accents" },
  { char: "ç", sound: "s (français)", group: "Romance Accents" },
];

export function ScriptTrainerModal({ close }: { close: () => void }) {
  const [selected, setSelected] = useState(SCRIPTS[0]);
  const [showVideo, setShowVideo] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const traceVideo = selected.group.includes("Japanese")
    ? "/media/japanese-tracing.webm"
    : selected.group.includes("Korean")
      ? "/media/korean-tracing.webm"
      : "/media/romance-accents-tracing.webm";

  function clearCanvas() {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }

  return (
    <Modal title="Alphabet & Script Trainer" close={close} icon={<BookOpen />}>
      <div className="script-grid">
        {SCRIPTS.map((s) => (
          <button
            key={s.char}
            type="button"
            className={"script-tile" + (selected.char === s.char ? " active" : "")}
            onClick={() => {
              setSelected(s);
              clearCanvas();
              speakText(s.sound, s.group.includes("Japanese") ? "ja-JP" : s.group.includes("Korean") ? "ko-KR" : "it-IT", 0.85);
            }}
          >
            <b>{s.char}</b>
            <small>{s.sound}</small>
          </button>
        ))}
      </div>
      <p className="script-caption">
        {selected.group}: trace <b>{selected.char}</b> ({selected.sound}) below
      </p>
      <button
        type="button"
        className="text-link"
        onClick={() => setShowVideo((v) => !v)}
      >
        {showVideo ? "Hide tracing video" : "Watch animated tracing video"}
      </button>
      {showVideo && (
        <video
          key={traceVideo}
          controls
          autoPlay
          loop
          muted
          playsInline
          style={{ width: "100%", borderRadius: 12, marginBottom: 10 }}
          aria-label={`${selected.group} animated tracing guide`}
        >
          <source src={traceVideo} type="video/webm" />
        </video>
      )}
      <div className="trace-pad-wrap">
        <span className="trace-watermark" aria-hidden="true">
          {selected.char}
        </span>
        <canvas
          ref={canvasRef}
          width={220}
          height={150}
          className="trace-canvas"
          aria-label={`Drawing pad for ${selected.char}`}
          onPointerDown={(e) => {
            drawing.current = true;
            const ctx = canvasRef.current?.getContext("2d");
            const rect = e.currentTarget.getBoundingClientRect();
            if (!ctx) return;
            ctx.strokeStyle = "#58cc02";
            ctx.lineWidth = 6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const ctx = canvasRef.current?.getContext("2d");
            const rect = e.currentTarget.getBoundingClientRect();
            if (!ctx) return;
            ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
            ctx.stroke();
          }}
          onPointerUp={() => {
            drawing.current = false;
          }}
        />
      </div>
      <button type="button" className="secondary wide" onClick={clearCanvas}>
        <RotateCcw size={14} /> Clear trace
      </button>
    </Modal>
  );
}

const CONJUGATIONS: Record<string, { verb: string; rows: [string, string][] }> = {
  Italian: {
    verb: "essere (to be) · Present",
    rows: [
      ["io", "sono"],
      ["tu", "sei"],
      ["lui / lei", "è"],
      ["noi", "siamo"],
      ["voi", "siete"],
      ["loro", "sono"],
    ],
  },
  Spanish: {
    verb: "hablar (to speak) · Present",
    rows: [
      ["yo", "hablo"],
      ["tú", "hablas"],
      ["él / ella", "habla"],
      ["nosotros", "hablamos"],
      ["vosotros", "habláis"],
      ["ellos", "hablan"],
    ],
  },
  French: {
    verb: "aller (to go) · Present",
    rows: [
      ["je", "vais"],
      ["tu", "vas"],
      ["il / elle", "va"],
      ["nous", "allons"],
      ["vous", "allez"],
      ["ils / elles", "vont"],
    ],
  },
};

export function ConjugationModal({ course, close }: { course: string; close: () => void }) {
  const data = CONJUGATIONS[course] || CONJUGATIONS.Italian;
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  return (
    <Modal title={`Verb Conjugation · ${data.verb}`} close={close} icon={<Sparkles />}>
      <div className="conj-grid">
        {data.rows.map(([pronoun, form]) => {
          const val = (inputs[pronoun] || "").trim().toLowerCase();
          const ok = val === form.toLowerCase();
          return (
            <label key={pronoun} className="conj-row">
              <span>{pronoun}</span>
              <input
                value={inputs[pronoun] || ""}
                placeholder={form}
                onChange={(e) => setInputs({ ...inputs, [pronoun]: e.target.value })}
              />
              {checked && (
                <small className={ok ? "conj-ok" : "conj-miss"}>
                  {ok ? <Check size={14} /> : form}
                </small>
              )}
            </label>
          );
        })}
      </div>
      <button
        type="button"
        className="primary wide"
        onClick={() => {
          setChecked(true);
          playChime("combo");
        }}
      >
        Check conjugations
      </button>
    </Modal>
  );
}

export function StoriesModal({
  course,
  storiesDone,
  close,
  completed,
}: {
  course: string;
  storiesDone: string[];
  close: () => void;
  completed: () => void;
}) {
  const locale = localeForLanguage(course);
  const stories = [
    {
      key: `${course.toLowerCase()}-morning-espresso`,
      title: `Morning Café in ${course}`,
      lines: [
        "Barista: Good morning! What would you like today?",
        "You: A coffee and a glass of water, please.",
        "Barista: Here you go. Anything else?",
        "You: No, thank you! How much does it cost?",
      ],
      question: "What did the traveler order with their coffee?",
      options: ["A glass of water", "A train ticket", "Two apples"],
      answer: "A glass of water",
    },
    {
      key: `${course.toLowerCase()}-station-platform`,
      title: "Platform Four",
      lines: [
        "Traveler: Excuse me, where is the train to the center?",
        "Clerk: Go straight ahead and turn right at Platform 4.",
        "Traveler: Thank you! When does it leave?",
        "Clerk: In five minutes!",
      ],
      question: "Which way should the traveler turn at the end?",
      options: ["Right at Platform 4", "Left at the bakery", "Back outside"],
      answer: "Right at Platform 4",
    },
  ];
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState("");
  const story = stories[active];

  async function answer(opt: string) {
    if (opt !== story.answer) {
      playChime("incorrect");
      setStatus("Not quite — read line 2 carefully!");
      return;
    }
    playChime("complete");
    const res = await api<{ xp_awarded: number }>(`/stories/${story.key}/complete`, "POST");
    notifyProgressChanged("story");
    setStatus(res.xp_awarded > 0 ? `Story complete! +${res.xp_awarded} XP` : "Story complete!");
    completed();
  }

  return (
    <Modal title="Interactive Mini-Stories" close={close} icon={<BookOpen />}>
      <div className="story-tabs">
        {stories.map((s, i) => (
          <button
            key={s.key}
            type="button"
            className={"secondary" + (active === i ? " active" : "")}
            onClick={() => {
              setActive(i);
              setStatus("");
            }}
          >
            {s.title} {storiesDone.includes(s.key) ? "✓" : ""}
          </button>
        ))}
      </div>
      <div className="story-card">
        {story.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <button
          type="button"
          className="text-link"
          onClick={() => speakText(story.lines.join(" "), locale, 0.9)}
        >
          <Volume2 size={14} /> Listen to dialogue
        </button>
      </div>
      <p className="story-q">
        <b>{story.question}</b>
      </p>
      <div className="choices">
        {story.options.map((o) => (
          <button key={o} type="button" className="choice" onClick={() => void answer(o)}>
            {o}
          </button>
        ))}
      </div>
      {status && (
        <p className="extras-status" role="status">
          {status}
        </p>
      )}
    </Modal>
  );
}

const socialActions = {
  follow: { label: "Follow a friend", placeholder: "Friend’s username", button: "Follow", path: "/friends/add", limit: 32 },
  create: { label: "Create a classroom", placeholder: "Classroom name", button: "Create", path: "/classroom/create", limit: 48 },
  join: { label: "Join with a code", placeholder: "LINGO-XXXXXX", button: "Join", path: "/classroom/join", limit: 12 },
};
type SocialAction = keyof typeof socialActions;

export function InviteCode({ code }: { code: string }) {
  const [message, setMessage] = useState("");
  const text = useRef<HTMLElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Copied!");
    } catch {
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      setMessage("Select the code and copy it manually.");
    }
  }

  return (
    <div className="invite-code">
      <code ref={text}>{code}</code>
      <button type="button" className="secondary" onClick={copy}>Copy code</button>
      <span role="status">{message}</span>
    </div>
  );
}

function SocialForm({ action, updated }: { action: SocialAction; updated: () => void }) {
  const { label, placeholder, button, path, limit } = socialActions[action];
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [code, setCode] = useState("");
  const id = "social-" + action;

  async function submit() {
    if (busy) return;
    const input = value.trim();
    setSuccess("");
    if (!input) return setError("Enter " + (action === "join" ? "an invite code." : action === "create" ? "a classroom name." : "a username."));
    if (action === "join" && !/^LINGO-[A-Z0-9]{6}$/i.test(input)) {
      return setError("Use LINGO- followed by six letters or numbers.");
    }
    setError("");
    setBusy(true);
    try {
      const result = await api<{ code?: string; name?: string; already_joined?: boolean }>(
        path, "POST", action === "join" ? { code: input.toUpperCase() } : { name: input },
      );
      if (action === "create") {
        setCode(result.code || "");
        setSuccess("Created " + input + ". Share this invite code.");
      } else if (action === "follow") {
        setSuccess("Following " + input + ".");
      } else {
        setSuccess(result.already_joined ? "You’re already in this classroom." : "Joined " + result.name + ".");
      }
      setValue("");
      updated();
    } catch (e) {
      setError(e instanceof Error && e.name === "Error" && !e.message.includes("load your lesson")
        ? e.message : "Couldn’t complete this action. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="social-form" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label htmlFor={id}>{label}</label>
      <div className="social-row">
        <input id={id} value={value} placeholder={placeholder} maxLength={limit}
          readOnly={busy} autoComplete="off" aria-invalid={!!error} aria-describedby={id + "-result"}
          onChange={(event) => { setValue(event.target.value); setError(""); setSuccess(""); setCode(""); }} />
        <button type="submit" className={action === "create" ? "primary" : "secondary"} disabled={busy}>
          {busy ? "Saving…" : button}
        </button>
      </div>
      <div id={id + "-result"}>
        <span role="alert">{error}</span>
        <span role="status">{success}</span>
      </div>
      {code && <InviteCode key={code} code={code} />}
    </form>
  );
}

export function ClassroomModal({ data, close, updated }: {
  data: Dashboard;
  close: () => void;
  updated: () => void;
}) {
  const paused = data.cloud_unavailable || data.temporary;
  const guest = !data.username || data.demo;
  return (
    <Modal title="Friends & Classrooms" close={close} icon={<Users />} className="social-modal">
      {paused || guest || !data.social_available ? (
        <div className="social-notice">
          <strong>{paused ? "Saved accounts are temporarily paused" : guest ? "Log in to connect" : "Classroom sharing is unavailable"}</strong>
          <p>{paused
            ? "Following friends and sharing classrooms need cloud storage. You can keep learning in this browser."
            : guest ? "Use a saved account to follow a friend, create a classroom or join with a code."
            : "Following friends and joining or creating shared classrooms are not available yet."}</p>
          {!paused && guest
            ? <a className="primary" href="/?auth=login">Log in</a>
            : <button type="button" className="secondary" onClick={close}>Back to leaderboard</button>}
        </div>
      ) : (
        <>
          <SocialForm action="follow" updated={updated} />
          <SocialForm action="create" updated={updated} />
          <SocialForm action="join" updated={updated} />
        </>
      )}
    </Modal>
  );
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

export function GemsModal({
  data,
  close,
  updated,
  openShop,
}: {
  data: Dashboard;
  close: () => void;
  updated: () => void;
  openShop: () => void;
}) {
  const defaultDays = [100, 200, 300, 400, 500, 600, 1000].map((gems, i) => ({
    day: i + 1,
    gems,
    status: (i === 0 ? "ready" : "locked") as "claimed" | "ready" | "waiting" | "locked",
    grand: i === 6,
  }));
  const [rewardState, setRewardState] = useState(
    data.gem_rewards ?? {
      claimed_days: 0,
      next_day: 1,
      next_gems: 100,
      can_claim: true,
      next_claim_at: null,
      seconds_remaining: 0,
      days: defaultDays,
    },
  );
  const [secondsLeft, setSecondsLeft] = useState(rewardState.seconds_remaining);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (data.gem_rewards) {
      setRewardState(data.gem_rewards);
      setSecondsLeft(data.gem_rewards.seconds_remaining);
    }
  }, [data.gem_rewards]);

  useEffect(() => {
    if (rewardState.can_claim || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          updated();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rewardState.can_claim, secondsLeft > 0]);

  async function claimToday() {
    if (busy || !rewardState.can_claim) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await api<{
        claimed_day: number;
        awarded_gems: number;
        gems: number;
        gem_rewards: NonNullable<Dashboard["gem_rewards"]>;
      }>("/gems/claim", "POST");
      playChime("complete");
      notifyProgressChanged("gems-claim");
      setRewardState(res.gem_rewards);
      setSecondsLeft(res.gem_rewards.seconds_remaining);
      setMsg(`Claimed Day ${res.claimed_day}: +${res.awarded_gems} gems! Come back in 24h for Day ${res.gem_rewards.next_day} (+${res.gem_rewards.next_gems} gems).`);
      updated();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={data.learner.gems + " gems"}
      close={close}
      icon={<Gem color="#4495bc" fill="#a7dcf5" />}
    >
      <p className="gem-modal-lead">
        Collect daily check-in gems for 7 days in a row — Day 1 gives <b>100 gems</b>,
        Day 2 gives <b>200 gems</b>, building up to a <b>1,000-gem Weekly Chest</b> on Day 7!
      </p>
      <div className="gem-week-grid" aria-label="7-day daily gem rewards">
        {rewardState.days.map((d) => (
          <div
            key={d.day}
            className={
              "gem-day-card " + d.status + (d.grand ? " grand" : "")
            }
          >
            <small>{d.grand ? "Day 7 · Chest" : `Day ${d.day}`}</small>
            {d.grand ? (
              <Gift size={18} color="#7c2ae8" />
            ) : (
              <Gem size={16} color="#1cb0f6" fill="#a7dcf5" />
            )}
            <b>+{d.gems}</b>
            <span>
              {d.status === "claimed"
                ? "Claimed ✓"
                : d.status === "ready"
                  ? "Ready!"
                  : d.status === "waiting"
                    ? "Next (24h)"
                    : "Locked"}
            </span>
          </div>
        ))}
      </div>
      <p className="gem-grand-note">
        After Day 7 (+1,000 gems), the weekly chest unlocks and the 7-day cycle starts fresh at Day 1 (+100 gems).
      </p>
      {rewardState.can_claim ? (
        <button
          type="button"
          className="primary wide"
          disabled={busy}
          onClick={() => void claimToday()}
        >
          <Gift size={16} /> Claim Day {rewardState.next_day} (+{rewardState.next_gems} gems)
        </button>
      ) : (
        <div className="gem-countdown-box" role="status">
          <Clock size={18} />
          <span>
            Day {rewardState.next_day} (<b>+{rewardState.next_gems} gems</b>) unlocks in{" "}
            <b>{formatCountdown(secondsLeft)}</b>
          </span>
        </div>
      )}
      {msg && (
        <p className="extras-status" role="status">
          {msg}
        </p>
      )}
      <div className="gem-earn-tips">
        <strong>More ways to earn gems:</strong>
        <ul>
          <li>Daily Quests in the sidebar: +20 gems each</li>
          <li>Complete a whole Unit: +15 bonus gems</li>
          <li>7-Day Streak Wager in the Shop: stake 50 to win 100 gems</li>
        </ul>
      </div>
      <button type="button" className="secondary wide" onClick={openShop}>
        <ShoppingBag size={16} /> Open Pip’s Gem Shop
      </button>
    </Modal>
  );
}
