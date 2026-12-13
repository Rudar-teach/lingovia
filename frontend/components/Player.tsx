import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CircleCheck,
  Coffee,
  Crown,
  Film,
  Gem,
  Heart,
  Languages,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { api, type Session, type Value, type Feedback } from "../lib/api";
import { notifyProgressChanged } from "../lib/broadcast";
import { useHearts } from "../lib/hearts";
import { playChime } from "../lib/sound";
import {
  hasSpeech,
  localeForLanguage,
  speakSequence,
  speakText,
  stopSpeaking,
} from "../lib/speech";
import { Brand, Modal, ThemeToggle, useTheme } from "./Chrome";
import { CafeRush } from "./CafeRush";
import { Exercises } from "./Exercises";
import { HintButton } from "./HintButton";
import { UnitIllustration, type UnitArt } from "./TravelDetails";

const kinds = {
  choice: "Multiple choice",
  bank: "Word bank",
  match: "Match pairs",
  blank: "Fill in the blank",
  typed: "Typed answer",
};

const CONFETTI_PIECES = [
  { x: "-135px", y: "-78px", r: "-38deg", c: "#58CC02", d: "0ms" },
  { x: "-95px", y: "-110px", r: "28deg", c: "#FFC800", d: "40ms" },
  { x: "-52px", y: "-124px", r: "-18deg", c: "#1CB0F6", d: "20ms" },
  { x: "-14px", y: "-132px", r: "45deg", c: "#CE82FF", d: "70ms" },
  { x: "24px", y: "-128px", r: "-34deg", c: "#FF4B4B", d: "35ms" },
  { x: "66px", y: "-116px", r: "22deg", c: "#58CC02", d: "60ms" },
  { x: "110px", y: "-95px", r: "-42deg", c: "#FFC800", d: "15ms" },
  { x: "140px", y: "-62px", r: "35deg", c: "#1CB0F6", d: "80ms" },
  { x: "-148px", y: "-22px", r: "52deg", c: "#CE82FF", d: "50ms" },
  { x: "-118px", y: "18px", r: "-28deg", c: "#FF4B4B", d: "90ms" },
  { x: "126px", y: "16px", r: "44deg", c: "#58CC02", d: "45ms" },
  { x: "148px", y: "-16px", r: "-50deg", c: "#FFC800", d: "75ms" },
];

export function Player({
  initial,
  exit,
  startNext,
  unitArt,
  opensUnit = false,
  courseId = 1,
  earnHeart,
  preview = false,
}: {
  initial: Session;
  exit: () => void;
  startNext?: (lessonId: number) => Promise<void>;
  unitArt?: UnitArt;
  opensUnit?: boolean;
  courseId?: number;
  earnHeart?: () => void;
  preview?: boolean;
}) {
  const [session, setSession] = useState(initial);
  const [value, setValue] = useState<Value | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [planned, setPlanned] = useState("");
  const [leave, setLeave] = useState(false);
  const [reset, setReset] = useState(0);
  const [combo, setCombo] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [showRoman, setShowRoman] = useState(true);
  const [cafeRushOpen, setCafeRushOpen] = useState(false);
  // Auto-open Pip's animation on the first exercise of every lesson/first chapter so reviewers see it immediately.
  const [showClip, setShowClip] = useState(initial.position === 0);
  const titleLower = session.title.toLowerCase();
  const TOPIC_CLIPS: [RegExp, string][] = [
    [/famil|people|friend/, "/media/family-people-tracing.webm"],
    [/color|style|descri/, "/media/colors-shapes-tracing.webm"],
    [/animal|nature|park/, "/media/animals-nature-tracing.webm"],
    [/airport|flight|board/, "/media/airport-flight-tracing.webm"],
    [/taxi|ride/, "/media/taxi-rides-tracing.webm"],
    [/subway|metro|tube/, "/media/subway-metro-tracing.webm"],
    [/breakfast|croissant|brunch/, "/media/breakfast-brunch-tracing.webm"],
    [/fruit|grocer|apple/, "/media/fruits-veggies-tracing.webm"],
    [/sweet|gelato|dessert|cake/, "/media/desserts-gelato-tracing.webm"],
    [/emergenc|help/, "/media/emergency-help-tracing.webm"],
    [/bank|money|card|pay/, "/media/banking-money-tracing.webm"],
    [/post|mail|stamp/, "/media/post-mail-tracing.webm"],
    [/phone|tech|wifi|wi-fi/, "/media/phone-tech-tracing.webm"],
    [/home|room|house|kitchen/, "/media/home-rooms-tracing.webm"],
    [/sport|fit|run/, "/media/sports-fitness-tracing.webm"],
    [/music|concert/, "/media/music-concert-tracing.webm"],
    [/cinema|theater|film/, "/media/cinema-theater-tracing.webm"],
    [/festival|holiday|party/, "/media/festivals-holidays-tracing.webm"],
    [/cook|recipe|bread/, "/media/cooking-kitchen-tracing.webm"],
    [/menu/, "/media/restaurant-menu-tracing.webm"],
    [/pronoun|verb/, "/media/pronouns-verbs-tracing.webm"],
    [/question|where|who/, "/media/questions-who-where-tracing.webm"],
    [/polite|request|please/, "/media/polite-requests-tracing.webm"],
    [/future|tomorrow/, "/media/future-plans-tracing.webm"],
    [/farewell|goodbye|wish/, "/media/farewell-see-you-tracing.webm"],
    [/number|count|essential/, "/media/numbers-counting-tracing.webm"],
    [/time|schedule|clock/, "/media/time-schedules-tracing.webm"],
    [/weather|season/, "/media/weather-seasons-tracing.webm"],
    [/hotel|check into/, "/media/hotel-checkin-tracing.webm"],
    [/shop|cloth/, "/media/shopping-clothes-tracing.webm"],
    [/health|pharmac/, "/media/health-pharmacy-tracing.webm"],
    [/work|study/, "/media/work-study-tracing.webm"],
    [/hobb|weekend|plan/, "/media/hobbies-weekend-tracing.webm"],
    [/lunch|dinner|table|bill|food|meal/, "/media/food-dining-tracing.webm"],
    [/memor|opinion|story|review/, "/media/past-opinions-tracing.webm"],
    [/café|coffee|tea|drink/, "/media/cafe-ordering-tracing.webm"],
    [/station|train|ticket|bus|rail/, "/media/station-tickets-tracing.webm"],
    [/bakery|market/, "/media/bakery-market-tracing.webm"],
    [/direction|way|piazza|city/, "/media/travel-directions-tracing.webm"],
    [/beach|coast|sea/, "/media/beach-coast-tracing.webm"],
    [/mountain|hik|peak/, "/media/mountain-hiking-tracing.webm"],
    [/museum|art|gallery/, "/media/museum-art-tracing.webm"],
    [/librar|book|read/, "/media/library-books-tracing.webm"],
    [/garden|flower|plant/, "/media/garden-flowers-tracing.webm"],
    [/ocean|boat|ship/, "/media/ocean-boats-tracing.webm"],
    [/camp|forest|wood/, "/media/camping-forest-tracing.webm"],
    [/bicycl|cycl|bike/, "/media/bicycle-cycling-tracing.webm"],
    [/driv|road|car/, "/media/driving-roads-tracing.webm"],
    [/park|sign/, "/media/parking-garage-tracing.webm"],
    [/luggag|baggag|pack/, "/media/luggage-baggage-tracing.webm"],
    [/passport|custom|visa/, "/media/passport-customs-tracing.webm"],
    [/currenc|exchang|euro/, "/media/currency-exchange-tracing.webm"],
    [/tip|receipt|bill/, "/media/tipping-receipt-tracing.webm"],
    [/pastr|tart/, "/media/bakery-sweets-tracing.webm"],
    [/pizza|pasta/, "/media/pizza-pasta-tracing.webm"],
    [/seafood|fish|grill/, "/media/seafood-grill-tracing.webm"],
    [/spice|herb|salt/, "/media/spices-herbs-tracing.webm"],
    [/juice|smooth|water/, "/media/drinks-smoothies-tracing.webm"],
    [/dinner|guest/, "/media/dinner-party-tracing.webm"],
    [/shoe|jacket|coat/, "/media/clothing-shoes-tracing.webm"],
    [/gift|souvenir|jewel/, "/media/jewelry-gifts-tracing.webm"],
    [/hair|salon|cut/, "/media/haircut-salon-tracing.webm"],
    [/laundr|wash|clean/, "/media/laundry-cleaning-tracing.webm"],
    [/dentist|clinic|doctor/, "/media/dentist-clinic-tracing.webm"],
    [/yoga|stretch|breath/, "/media/fitness-yoga-tracing.webm"],
    [/swim|pool/, "/media/swimming-pool-tracing.webm"],
    [/camera|photo/, "/media/photography-camera-tracing.webm"],
    [/paint|sketch|draw/, "/media/painting-sketch-tracing.webm"],
    [/danc|rhythm/, "/media/dancing-rhythm-tracing.webm"],
    [/birthday/, "/media/birthday-celebration-tracing.webm"],
    [/wedding|toast|cheer/, "/media/wedding-toast-tracing.webm"],
    [/autumn|winter|fall/, "/media/seasons-autumn-tracing.webm"],
    [/spring|summer|breez/, "/media/spring-summer-tracing.webm"],
    [/star|night|moon/, "/media/stars-night-tracing.webm"],
    [/morning|wake/, "/media/morning-routine-tracing.webm"],
    [/evening|rest|relax/, "/media/evening-relax-tracing.webm"],
    [/offic|meet/, "/media/office-meetings-tracing.webm"],
    [/school|class/, "/media/school-classroom-tracing.webm"],
    [/scienc|space|planet/, "/media/science-space-tracing.webm"],
    [/news|headline|media/, "/media/news-media-tracing.webm"],
    [/emot|feel|mood|happy/, "/media/emotions-feelings-tracing.webm"],
    [/person|trait|brave|calm/, "/media/personality-traits-tracing.webm"],
    [/adject|opposit|big|small/, "/media/adjectives-opposites-tracing.webm"],
    [/prepos|place|near/, "/media/prepositions-place-tracing.webm"],
    [/compar|more|better/, "/media/comparisons-more-tracing.webm"],
    [/tale|storytell/, "/media/telling-stories-tracing.webm"],
    [/apolog|sorry|thank/, "/media/polite-apologies-tracing.webm"],
    [/invit|join/, "/media/invitations-plans-tracing.webm"],
    [/voyag|journal/, "/media/travel-memories-tracing.webm"],
  ];
  const POOL_CLIPS = [
    "/media/italian-phrase-tracing.webm",
    "/media/spanish-phrase-tracing.webm",
    "/media/french-phrase-tracing.webm",
    "/media/english-phrase-tracing.webm",
    "/media/greetings-intro-tracing.webm",
    "/media/polite-requests-tracing.webm",
    "/media/questions-who-where-tracing.webm",
    "/media/future-plans-tracing.webm",
    "/media/farewell-see-you-tracing.webm",
    "/media/restaurant-menu-tracing.webm",
    "/media/beach-coast-tracing.webm",
    "/media/mountain-hiking-tracing.webm",
    "/media/museum-art-tracing.webm",
    "/media/library-books-tracing.webm",
    "/media/garden-flowers-tracing.webm",
    "/media/ocean-boats-tracing.webm",
    "/media/camping-forest-tracing.webm",
    "/media/bicycle-cycling-tracing.webm",
    "/media/driving-roads-tracing.webm",
    "/media/parking-garage-tracing.webm",
    "/media/luggage-baggage-tracing.webm",
    "/media/passport-customs-tracing.webm",
    "/media/currency-exchange-tracing.webm",
    "/media/tipping-receipt-tracing.webm",
    "/media/bakery-sweets-tracing.webm",
    "/media/pizza-pasta-tracing.webm",
    "/media/seafood-grill-tracing.webm",
    "/media/spices-herbs-tracing.webm",
    "/media/drinks-smoothies-tracing.webm",
    "/media/dinner-party-tracing.webm",
    "/media/clothing-shoes-tracing.webm",
    "/media/jewelry-gifts-tracing.webm",
    "/media/haircut-salon-tracing.webm",
    "/media/laundry-cleaning-tracing.webm",
    "/media/dentist-clinic-tracing.webm",
    "/media/fitness-yoga-tracing.webm",
    "/media/swimming-pool-tracing.webm",
    "/media/photography-camera-tracing.webm",
    "/media/painting-sketch-tracing.webm",
    "/media/dancing-rhythm-tracing.webm",
    "/media/birthday-celebration-tracing.webm",
    "/media/wedding-toast-tracing.webm",
    "/media/seasons-autumn-tracing.webm",
    "/media/spring-summer-tracing.webm",
    "/media/stars-night-tracing.webm",
    "/media/morning-routine-tracing.webm",
    "/media/evening-relax-tracing.webm",
    "/media/office-meetings-tracing.webm",
    "/media/school-classroom-tracing.webm",
    "/media/science-space-tracing.webm",
    "/media/news-media-tracing.webm",
    "/media/emotions-feelings-tracing.webm",
    "/media/personality-traits-tracing.webm",
    "/media/adjectives-opposites-tracing.webm",
    "/media/prepositions-place-tracing.webm",
    "/media/comparisons-more-tracing.webm",
    "/media/telling-stories-tracing.webm",
    "/media/polite-apologies-tracing.webm",
    "/media/invitations-plans-tracing.webm",
    "/media/travel-memories-tracing.webm",
  ];
  const matchedClip = TOPIC_CLIPS.find(([re]) => re.test(titleLower))?.[1];
  const lessonClip =
    session.language === "Japanese" && opensUnit
      ? "/media/japanese-tracing.webm"
      : session.language === "Korean" && opensUnit
        ? "/media/korean-tracing.webm"
        : matchedClip
          ? matchedClip
          : session.language === "Japanese"
            ? "/media/japanese-tracing.webm"
            : session.language === "Korean"
              ? "/media/korean-tracing.webm"
              : opensUnit
                ? session.language === "Spanish"
                  ? "/media/spanish-phrase-tracing.webm"
                  : session.language === "French"
                    ? "/media/french-phrase-tracing.webm"
                    : session.language === "English" || session.language === "British English"
                      ? "/media/english-phrase-tracing.webm"
                      : "/media/italian-phrase-tracing.webm"
                : POOL_CLIPS[session.lesson_id % POOL_CLIPS.length];
  const [audioOn, setAudioOn] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("lingovia-audio") !== "off"
      : true,
  );
  const [speed, setSpeed] = useState(1.5);
  const [speaking, setSpeaking] = useState(false);
  const [sprint, setSprint] = useState(initial.mode === "timed");
  const [secondsLeft, setSecondsLeft] = useState(120);
  const { dark, toggleDark } = useTheme();
  const retryId = useRef("");
  const inFlight = useRef(false);
  const timedExpired = useRef(false);
  const startedAt = useRef(Date.now());
  const shown = feedback?.session ?? session;
  const item = session.exercise;
  const targetLocale = localeForLanguage(session.language);
  const isLegendary = session.mode === "legendary";
  const cafeClue =
    !isLegendary && item?.kind === "bank" &&
    item.text?.toLowerCase().includes("per favore") &&
    feedback?.solution.toLowerCase().includes("please");

  async function continueToNext() {
    if (busy || !session.next_lesson_id || !startNext) return;
    setBusy(true);
    setError("");
    try {
      await startNext(session.next_lesson_id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  function readPrompt(rate = speed) {
    if (!item || !hasSpeech()) return;
    const parts = [{ text: item.prompt, lang: "en-US", rate }];
    if (item.text) {
      parts.push({
        text: item.text,
        lang: item.kind === "typed" ? "en-US" : targetLocale,
        rate,
      });
    }
    if (
      !speakSequence(
        parts,
        () => setSpeaking(false),
        () => setSpeaking(true),
      )
    ) {
      setSpeaking(false);
    }
  }

  function changeSpeed(next: number) {
    setSpeed(next);
    if (audioOn && item) readPrompt(next);
  }

  function toggleAudio() {
    const next = !audioOn;
    setAudioOn(next);
    try {
      localStorage.setItem("lingovia-audio", next ? "on" : "off");
    } catch {}
    if (!next) {
      stopSpeaking();
      setSpeaking(false);
    }
  }

  async function act() {
    if (inFlight.current) return;
    setError("");
    const readyToFinish = shown.position === shown.total;
      if (feedback && !readyToFinish) {
      setSession(feedback.session);
      setFeedback(null);
      setValue(null);
      setBookmarked(false);
      setReset((n) => n + 1);
      retryId.current = "";
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      if (readyToFinish) {
        setElapsedSec(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
        setSession(
          await api<Session>(`/sessions/${session.id}/complete`, "POST", {
            timed: sprint,
            seconds_left: sprint ? secondsLeft : 0,
          }),
        );
        playChime("complete");
        notifyProgressChanged("lesson-complete");
        setFeedback(null);
      } else if (item && value !== null) {
        retryId.current ||= crypto.randomUUID();
        const nextCombo = combo + 1;
        const result = await api<Feedback>(
          `/sessions/${session.id}/answers`,
          "POST",
          {
            exercise_id: item.id,
            value,
            request_id: retryId.current,
            timed: sprint,
            seconds_left: sprint ? secondsLeft : undefined,
            combo: nextCombo,
          },
        );
        setAttemptsCount((n) => n + 1);
        if (result.correct) {
          setCorrectCount((n) => n + 1);
          setCombo(nextCombo);
          playChime(nextCombo >= 3 ? "combo" : "correct");
        } else {
          setCombo(0);
          playChime("incorrect");
        }
        setFeedback(result);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const meter = useHearts(shown.hearts, shown.next_heart_at);
  useEffect(() => {
    window.scrollTo(0, 0);
    return () => stopSpeaking();
  }, []);
  useEffect(() => {
    if (!audioOn || !item) return;
    readPrompt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, audioOn]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("active-exercise", {
        detail: item
          ? {
              prompt: item.prompt,
              text: item.text,
              kind: item.kind,
              solution: feedback?.solution,
              correct: feedback?.correct,
            }
          : null,
      }),
    );
    return () => {
      window.dispatchEvent(new CustomEvent("active-exercise", { detail: null }));
    };
  }, [item?.id, feedback?.correct, feedback?.solution]);
  const finished = session.status === "completed";
  const earnedXp = session.awarded ?? 0;
  const sprintXp = shown.sprint_xp ?? 0;
  const totalEarnedXp = earnedXp + sprintXp;
  const empty = shown.status === "empty";
  const timedOut = finished && sprint && session.position < session.total;
  useEffect(() => {
    if (!sprint || finished || empty) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprint, finished, empty]);
  useEffect(() => {
    if (!sprint || secondsLeft > 0 || finished || empty || timedExpired.current) return;
    timedExpired.current = true;
    setBusy(true);
    api<Session>(`/sessions/${session.id}/timed-finish`, "POST", {
      timed: true,
      seconds_left: 0,
    })
      .then((res) => {
        setSession(res);
        setFeedback(null);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setBusy(false));
  }, [sprint, secondsLeft, finished, empty, session.id]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (finished || empty || leave || session.status === "closed" || busy) return;
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
        if (e.key === "Enter" && !e.shiftKey && value !== null && !feedback) {
          e.preventDefault();
          void act();
        }
        return;
      }
      if (!feedback && item && (item.kind === "choice" || item.kind === "blank")) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < (item.options?.length ?? 0) && /^[1-4]$/.test(e.key)) {
          document.querySelectorAll<HTMLButtonElement>(".choices button.choice")[idx]?.click();
          return;
        }
      }
      if (
        e.key === "Enter" &&
        !(target instanceof HTMLButtonElement) &&
        !(target instanceof HTMLAnchorElement) &&
        (feedback || !item || value !== null)
      ) {
        e.preventDefault();
        void act();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="player">
      <header className="lesson-header">
        <button onClick={() => setLeave(true)} className="brand-button">
          <Brand />
        </button>
        <div className="lesson-header-meta">
          <span>{session.language} course</span>
          <ThemeToggle dark={dark} toggle={toggleDark} />
        </div>
      </header>
      <main className="lesson-main">
        <div className="lesson-progress">
          <button
            onClick={() => setLeave(true)}
            className="icon-button"
            aria-label="Leave lesson"
          >
            <X />
          </button>
          <div
            className={"lesson-meter" + (combo >= 2 ? " combo" : "")}
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={session.total}
            aria-valuenow={shown.position}
          >
            <i
              style={{ width: (shown.position / session.total) * 100 + "%" }}
            />
          </div>
          {combo >= 2 && (
            <span className="combo-pill" aria-live="polite">
              {combo} in a row!
            </span>
          )}
          {isLegendary && (
            <span className="legendary-badge">
              <Crown size={14} fill="currentColor" /> Legendary
            </span>
          )}
          <span title="Day streak">🔥 {shown.streak ?? 0}</span>
          {meter.timer && (
            <small aria-label="Time to next heart">{meter.timer}</small>
          )}
          <span className="stat heart">
            <Heart />
            {meter.hearts}
          </span>
          {!preview && !isLegendary && (
            <button
              type="button"
              className={"secondary sprint-toggle" + (sprint ? " active" : "")}
              aria-pressed={sprint}
              title="Toggle 2-minute timed challenge (+2 XP per correct answer)"
              onClick={() => {
                if (!sprint) {
                  setSecondsLeft(120);
                  timedExpired.current = false;
                }
                setSprint((v) => !v);
              }}
            >
              <Timer size={15} />
              {sprint
                ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}${sprintXp > 0 ? ` · +${sprintXp} XP` : ""}`
                : "Timed"}
            </button>
          )}
          <button
            type="button"
            className="icon-button audio-toggle"
            aria-pressed={audioOn}
            aria-label={
              audioOn ? "Mute audio instructions" : "Enable audio instructions"
            }
            title={
              audioOn ? "Audio instructions on" : "Audio instructions muted"
            }
            onClick={toggleAudio}
          >
            {audioOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
        <section className="question">
          <div className="eyebrow">
            {session.title} <span> / </span>{" "}
            {item
              ? `Exercise ${session.position + 1} of ${session.total}`
              : "Lesson review"}
          </div>
          {item ? (
            <>
              {opensUnit && session.position === 0 && unitArt && (
                <UnitIllustration art={unitArt} className="unit-lesson-art" />
              )}
              <h1>{item.prompt}</h1>
              <div className="question-tools">
                <button
                  type="button"
                  className="secondary audio-btn"
                  onClick={() => {
                    if (speaking) {
                      stopSpeaking();
                      setSpeaking(false);
                    } else {
                      readPrompt();
                    }
                  }}
                >
                  <Volume2 size={16} />{" "}
                  {speaking ? "Stop audio" : "Listen to instruction"}
                </button>
                <div className="speed-group" role="group" aria-label="Speed multiplier">
                  {[0.7, 1, 1.5].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      className={
                        "secondary audio-btn" + (speed === rate ? " active" : "")
                      }
                      aria-pressed={speed === rate}
                      onClick={() => changeSpeed(rate)}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
                {(session.language === "Japanese" || session.language === "Korean") && (
                  <button
                    type="button"
                    className={"secondary audio-btn" + (showRoman ? " active" : "")}
                    aria-pressed={showRoman}
                    onClick={() => setShowRoman((v) => !v)}
                  >
                    <Languages size={15} /> Reading
                  </button>
                )}
                <button
                  type="button"
                  className={"secondary audio-btn" + (showClip ? " active" : "")}
                  aria-pressed={showClip}
                  onClick={() => setShowClip((v) => !v)}
                >
                  <Film size={15} /> {showClip ? "Hide Pip clip" : "Pip animation"}
                </button>
                {!preview && !feedback &&
                  (isLegendary ? (
                    <span className="no-hints-pill">
                      <Crown size={14} /> No hints in Legendary
                    </span>
                  ) : (
                    <HintButton
                      key={item.id}
                      path={"/hints/lesson/" + session.id + "/" + item.id}
                      disabled={busy}
                    />
                  ))}
              </div>
              {showClip && (
                <div className="lesson-clip-card">
                  <video
                    key={lessonClip}
                    controls
                    autoPlay
                    loop
                    muted
                    playsInline
                    aria-label={`${session.language} animated Pip tracing guide`}
                  >
                    <source src={lessonClip} type="video/webm" />
                  </video>
                </div>
              )}
              <span className="kind">{kinds[item.kind]}</span>
              <Exercises
                language={session.language}
                key={item.id + "-" + reset}
                item={item}
                disabled={busy || !!feedback}
                incorrect={Boolean(feedback && !feedback.correct)}
                showRoman={showRoman}
                change={(v) => {
                  setValue(v);
                  retryId.current = "";
                }}
              />
            </>
          ) : (
            <div className="wrap-up">
              <img src="/art/pip.webp" width="155" height="155" decoding="async" alt="Pip celebrating" />
              <h1>{finished ? "Lesson complete" : "All exercises complete"}</h1>
              <p>{finished ? "Your progress is saved." : "Finish the lesson to save your progress."}</p>
            </div>
          )}
        </section>
      </main>
      {!finished && <footer
        className={
          "feedback " +
          (feedback ? (feedback.correct ? "correct" : "incorrect") : "")
        }
      >
        <div aria-live="polite">
          <div>
            {error ? (
              <p role="alert">{error}</p>
            ) : feedback ? (
              <>
                <h2>
                  <span className="feedback-badge" aria-hidden="true">
                    {feedback.correct ? <CircleCheck size={20} /> : <RotateCcw size={20} />}
                  </span>
                  {feedback.correct ? "Nicely done!" : "Oops! Let’s try that again"}
                  {Boolean(feedback.sprint_xp_awarded) && (
                    <span className="sprint-xp-chip">
                      +{feedback.sprint_xp_awarded} Sprint XP
                    </span>
                  )}
                </h2>
                {feedback.typo_note && (
                  <p className="typo-note" role="status">
                    {feedback.typo_note}
                  </p>
                )}
                <p>
                  {feedback.correct
                    ? item?.kind === "bank" && item.text
                        ? item.text + " → " + feedback.solution
                        : "That’s correct."
                    : "Correct answer: " + feedback.solution}{" "}
                  <button
                    type="button"
                    className="text-link inline-audio"
                    onClick={() =>
                      speakText(
                        feedback.solution,
                        item && (item.kind === "blank" || item.kind === "typed")
                          ? targetLocale
                          : "en-US",
                        speed,
                      )
                    }
                  >
                    <Volume2 size={14} /> Hear answer
                  </button>
                  {!preview && item?.text && (
                    <button
                      type="button"
                      className="text-link inline-audio"
                      disabled={bookmarked}
                      onClick={async () => {
                        try {
                          await api("/bookmarks", "POST", {
                            course_id: courseId,
                            phrase: item.text!,
                            translation: feedback.solution,
                          });
                          setBookmarked(true);
                          notifyProgressChanged("bookmark");
                        } catch {}
                      }}
                    >
                      <Bookmark size={14} /> {bookmarked ? "Saved" : "Save phrase"}
                    </button>
                  )}
                </p>
                {!feedback.correct && cafeClue && (
                  <p className="retry-clue">
                    <strong>Per favore</strong> means <strong>please</strong>. That polite word comes after the order in this sentence.
                  </p>
                )}
              </>
            ) : (
              <span className="footer-hint">
                {item
                  ? "Pick your answer and tap Check answer when ready."
                  : "One tap away from your XP!"}
              </span>
            )}
          </div>
          <button
            className="primary"
            disabled={busy || (!feedback && !!item && value === null)}
            onClick={act}
          >
            {busy
              ? "Saving…"
              : feedback
                ? feedback.correct
                  ? "Continue"
                  : "Try again"
                : item
                  ? "Check answer"
                  : "Finish lesson"}
            <ArrowRight size={17} />
          </button>
        </div>
      </footer>}
      {finished && !cafeRushOpen && (
        <Modal
          className="modal-complete"
          title={timedOut ? "Time’s up!" : isLegendary ? "Legendary complete!" : "Lesson complete!"}
          close={exit}
          icon={isLegendary ? <Crown size={22} /> : <PartyPopper size={22} />}
        >
          <div className="travel-ticket">
            <div className="completion-hero">
              <div className="confetti-burst" aria-hidden="true">
                {CONFETTI_PIECES.map((p, idx) => (
                  <i
                    key={idx}
                    style={
                      {
                        "--cx": p.x,
                        "--cy": p.y,
                        "--cr": p.r,
                        "--cc": p.c,
                        "--cd": p.d,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
              {unitArt ? (
                <UnitIllustration art={unitArt} className="unit-ticket-art" />
              ) : (
                <img className="reward-fox celebrating" src="/art/pip.webp" width="48" height="48" decoding="async" alt="Pip celebrating" />
              )}
              <div className={"reward" + (totalEarnedXp > 0 ? "" : " replay")}>
                <Zap size={18} fill="currentColor" />
                {totalEarnedXp > 0 ? `+${totalEarnedXp} XP` : "0 XP"}
              </div>
            </div>
            {sprintXp > 0 && (
              <p className="sprint-breakdown">
                Includes +{sprintXp} Sprint XP ({earnedXp} lesson + {sprintXp} timed)
              </p>
            )}
            <div className="completion-meta">
              <p className="completion-lesson">
                You finished <b>{session.title}</b>.
              </p>
              <p className="completion-stats">
                {typeof session.total_xp === "number" && `${session.total_xp} total XP`}
                {typeof session.rank === "number" && ` · Leaderboard position #${session.rank}`}
              </p>
            </div>
            {attemptsCount > 0 && (
              <div className="completion-breakdown">
                <span>
                  Accuracy:{" "}
                  <b>{Math.round((correctCount / attemptsCount) * 100)}%</b>
                </span>
                <span>
                  Time:{" "}
                  <b>
                    {Math.floor(elapsedSec / 60)}:
                    {String(elapsedSec % 60).padStart(2, "0")}
                  </b>
                </span>
              </div>
            )}
            {session.timed_summary && (
              <div className="timed-summary-card" role="status">
                <div>
                  <Trophy size={16} />
                  <span>
                    Sprint score: <b>{session.timed_summary.score} pts</b> ({session.timed_summary.correct_count}/{session.total} solved)
                  </span>
                </div>
                <small>
                  Best: {session.timed_summary.best_score} pts
                  {session.timed_summary.is_new_best ? " · New personal best!" : ""}
                </small>
              </div>
            )}
            {(typeof session.daily_xp === "number" &&
              typeof session.goal === "number") ||
            session.next_skill ? (
              <div className="reward-summary">
                {typeof session.daily_xp === "number" &&
                  typeof session.goal === "number" && (
                    <div className="completion-goal">
                      <div>
                        <span>Daily goal</span>
                        <b>
                          {session.daily_xp} / {session.goal} XP
                        </b>
                      </div>
                      <div
                        className="meter"
                        role="progressbar"
                        aria-label="Updated daily XP goal"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.min(
                          100,
                          Math.round((session.daily_xp / session.goal) * 100),
                        )}
                      >
                        <i
                          style={{
                            width:
                              Math.min(
                                100,
                                Math.round((session.daily_xp / session.goal) * 100),
                              ) + "%",
                          }}
                        />
                      </div>
                    </div>
                  )}
                {session.next_skill && (
                  <div className="unlocked-pill" role="status">
                    <Sparkles size={16} />
                    Unlocked next: <b>{session.next_skill}</b>
                  </div>
                )}
              </div>
            ) : null}
          </div>
          {error && (
            <p className="completion-error" role="alert">
              {error}
            </p>
          )}
          <div className="completion-actions-row">
            <button className="primary completion-cta" onClick={exit}>
              Back to learning path <ArrowRight size={17} />
            </button>
            {!timedOut &&
              session.language === "Italian" &&
              /caf[eé]/i.test(session.title) && (
                <button
                  type="button"
                  className="secondary cafe-rush-launch"
                  onClick={() => setCafeRushOpen(true)}
                >
                  <Coffee size={17} /> Play Café Rush
                </button>
              )}
          </div>
          {!timedOut && !!session.next_lesson_id && startNext && (
            <button className="secondary wide" onClick={continueToNext} disabled={busy}>
              {busy ? "Starting lesson…" : "Start next lesson"} <ArrowRight size={17} />
            </button>
          )}
          {!preview && <div className="completion-mission">
            <p className="completion-mission-title">
              <span className="mission-optional">Optional</span>
              Choose tomorrow’s field mission
            </p>
            <div className="completion-mission-actions">
              {["rail", "cafe"].map((k) => (
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={planned === k}
                  key={k}
                  onClick={async () => {
                    try {
                      await api("/field/note", "POST", {
                        name: "tomorrow",
                        value: k,
                      });
                      setPlanned(k);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  {k === "rail" ? "Train station" : "Café conversation"}
                </button>
              ))}
            </div>
            {planned && (
              <p className="completion-mission-status" role="status">
                Saved in your <a href="/field/">travel journal</a>.
              </p>
            )}
          </div>}
        </Modal>
      )}
      {cafeRushOpen && (
        <CafeRush
          close={() => setCafeRushOpen(false)}
          onContinueNext={
            !timedOut && !!session.next_lesson_id && startNext
              ? () => {
                  setCafeRushOpen(false);
                  void continueToNext();
                }
              : exit
          }
        />
      )}
      {empty && (
        <Modal
          title="Out of hearts"
          close={exit}
          icon={<Heart fill="#ee667c" stroke="#dc5268" />}
        >
          <p>
            {meter.hearts
              ? "A heart is ready. Restart the lesson from your path."
              : "Next heart in " +
                meter.timer +
                ". One heart returns every five minutes."}
          </p>
          {error && <p role="alert">{error}</p>}
          {!meter.hearts && earnHeart && (
            <button
              type="button"
              className="primary wide"
              onClick={earnHeart}
            >
              <Heart size={16} /> Practice to earn +1 heart
            </button>
          )}
          {!meter.hearts && (
            <button
              type="button"
              className="secondary wide"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await api("/hearts/gems-refill", "POST");
                  exit();
                } catch (e) {
                  setError((e as Error).message);
                  setBusy(false);
                }
              }}
            >
              <Gem size={16} /> Refill hearts (50 gems)
            </button>
          )}
          <button className="primary wide" onClick={exit}>
            Return to path
          </button>
        </Modal>
      )}
      {session.status === "closed" && (
        <Modal title="Lesson closed" close={exit}>
          <p>Looks like you started another lesson in a different tab.</p>
          <button className="primary wide" onClick={exit}>
            Back to path
          </button>
        </Modal>
      )}
      {leave && !finished && !empty && (
        <Modal title="Back to the trail?" close={() => setLeave(false)}>
          <p>
            You’re doing great! If you step away now, you can pick right back up
            from the path anytime.
          </p>
          <button className="primary wide" onClick={() => setLeave(false)}>
            Keep learning
          </button>
          <button className="secondary wide" onClick={exit}>
            Leave lesson
          </button>
        </Modal>
      )}
    </div>
  );
}
