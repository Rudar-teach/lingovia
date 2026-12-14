"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen,
  Flame,
  Gem,
  Heart,
  Map,
  Moon,
  Sun,
  Trophy,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import type { Learner } from "../lib/api";

export function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
    function onStorage(e: StorageEvent) {
      if (e.key === "lingovia-theme") {
        const next = e.newValue === "dark";
        document.documentElement.dataset.theme = next ? "dark" : "";
        setDark(next);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  function toggleDark() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "";
    try {
      localStorage.setItem("lingovia-theme", next ? "dark" : "light");
    } catch {}
  }
  return { dark, toggleDark };
}

export function ThemeToggle({
  dark,
  toggle,
}: {
  dark: boolean;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      title={dark ? "Light mode" : "Dark mode"}
      onClick={toggle}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export type Page = "learn" | "league" | "profile";
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <i />
        <b />
      </span>
      lingovia<span className="brand-period">.</span>
    </span>
  );
}
export function Header({
  timer,
  account,
  demo = false,
  dark = false,
  toggleDark,
  page,
  learner,
  go,
  open,
}: {
  timer: string;
  account: string | null;
  demo?: boolean;
  dark?: boolean;
  toggleDark?: () => void;
  page: Page;
  learner: Learner;
  go: (p: Page) => void;
  open: (s: string) => void;
}) {
  const links = [
    { id: "learn", label: "Learn", icon: Map },
    { id: "league", label: "Leaderboard", icon: Trophy },
    { id: "profile", label: "Profile", icon: UserRound },
  ] as const;
  return (
    <header className="top">
      <div className="top-inner">
        <button
          className="brand-button"
          aria-label="Lingovia home"
          onClick={() => go("learn")}
        >
          <Brand />
        </button>
        <nav aria-label="Main navigation">
          {links.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? "nav active" : "nav"}
              aria-current={page === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
        <a className="course-switch" href="/">
          Languages
        </a>
        <a className="course-switch" href="/guides/">
          Guides
        </a>
        <div className="stats">
          <button
            title="Day streak"
            aria-label={learner.streak + " day streak"}
            className="stat fire"
            onClick={() => open("streak")}
          >
            <Flame />
            {learner.streak}
          </button>
          <button
            title="Total XP"
            aria-label={learner.xp + " total XP"}
            className="stat xp"
            onClick={() => go("profile")}
          >
            <Zap />
            {learner.xp}
          </button>
          <button
            title="Gems"
            aria-label={learner.gems + " gems"}
            className="stat gem"
            onClick={() => open("gems")}
          >
            <Gem />
            {learner.gems}
          </button>
          <button
            title="Hearts"
            aria-label={learner.hearts + " hearts"}
            className="stat heart"
            onClick={() => open("hearts")}
          >
            <Heart />
            {learner.hearts} {timer && <small>{timer}</small>}
          </button>
        </div>
        {toggleDark && <ThemeToggle dark={dark} toggle={toggleDark} />}
        {demo && <span className="demo-badge">Demo</span>}
        {(!account || demo) && (
          <div className="auth-links">
            <a className="auth-link" href="/?auth=login">
              Log in
            </a>
            <a className="auth-link" href="/?auth=signup">
              Sign up
            </a>
          </div>
        )}
        <button
          className="profile-button"
          aria-label="Open learner profile"
          onClick={() => go("profile")}
        >
          <Avatar me />
        </button>
      </div>
    </header>
  );
}

export function Avatar({
  me = false,
  index = 0,
}: {
  me?: boolean;
  index?: number;
}) {
  return (
    <span className={"avatar avatar-" + (me ? "me" : index % 4)}>
      {me ? (
        <img src="/art/pip.webp" width="39" height="39" decoding="async" alt="" />
      ) : (
        <span aria-hidden="true">{["👩🏽‍🦱", "👨🏻", "👩🏻", "👨🏾‍🦱"][index % 4]}</span>
      )}
    </span>
  );
}

export function Modal({
  title,
  children,
  close,
  icon,
  className,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => {
      el?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={className ? `modal ${className}` : "modal"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="modal-body">
        <button
          className="icon-button close"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={19} />
        </button>
        {icon && <div className="modal-icon">{icon}</div>}
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function GuideButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="secondary guide" onClick={onClick}>
      <BookOpen size={17} /> Course guide
    </button>
  );
}

export function PublicNav({ backHref = "/", backLabel = "← Choose a language" }: { backHref?: string; backLabel?: string }) {
  const { dark, toggleDark } = useTheme();
  return (
    <header className="welcome-nav public-guide-nav">
      <div>
        <a aria-label="Lingovia home" href="/">
          <Brand />
        </a>
        <nav aria-label="Page navigation">
          <a className="secondary" href={backHref}>
            {backLabel}
          </a>
          <a className="secondary" href="/learn/#learn">
            Learning path
          </a>
          <ThemeToggle dark={dark} toggle={toggleDark} />
        </nav>
      </div>
    </header>
  );
}
