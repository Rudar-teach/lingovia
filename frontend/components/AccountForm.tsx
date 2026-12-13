"use client";
import { useState, type FormEvent } from "react";
import { ArrowRight, Compass, Eye, EyeOff, Mail } from "lucide-react";
import { api } from "../lib/api";
import {
  hasFirebaseAuth,
  sendMagicLink,
  sendPasswordReset,
  signInWithGoogle,
} from "../lib/firebase";
import { Modal } from "./Chrome";

export type AuthMode = "login" | "signup";

export function AccountForm({
  mode,
  setMode,
  courseId,
  courseName,
  close,
  notice,
  redirectTo = "/field/",
  isDemo = false,
}: {
  mode: AuthMode;
  setMode: (m: AuthMode) => void;
  courseId: number;
  courseName: string;
  close: () => void;
  notice?: string;
  redirectTo?: string;
  isDemo?: boolean;
}) {
  const [username, setUsername] = useState(""),
    [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false),
    [agree, setAgree] = useState(false),
    [migrateDemo, setMigrateDemo] = useState(isDemo);
  const [googleToken, setGoogleToken] = useState(""),
    [googleName, setGoogleName] = useState(""),
    [googleAgree, setGoogleAgree] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false),
    [recoveryEmail, setRecoveryEmail] = useState(""),
    [recoveryMsg, setRecoveryMsg] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const signup = mode === "signup";

  async function exchangeGoogle(idToken: string, adultAccepted: boolean) {
    const result = await api<{
      username: string | null;
      needs_consent: boolean;
      display_name?: string;
    }>("/auth/google", "POST", {
      id_token: idToken,
      course_id: courseId,
      adult: adultAccepted,
      accepted: adultAccepted,
      migrate_demo: migrateDemo,
    });
    if (result.needs_consent) {
      setGoogleToken(idToken);
      setGoogleName(result.display_name || "learner");
      setGoogleAgree(false);
      setBusy(false);
      return;
    }
    location.assign(redirectTo);
  }

  async function handleGoogle() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const idToken = await signInWithGoogle();
      await exchangeGoogle(idToken, signup && agree);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function finishGoogleSignup(e: FormEvent) {
    e.preventDefault();
    if (busy || !googleToken) return;
    setBusy(true);
    setError("");
    try {
      await exchangeGoogle(googleToken, googleAgree);
    } catch (err) {
      const message = (err as Error).message;
      if (/expired/i.test(message)) setGoogleToken("");
      setError(message);
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/auth/" + mode, "POST", {
        username: username.trim(),
        password,
        ...(signup
          ? {
              course_id: courseId,
              adult: agree,
              accepted: agree,
              migrate_demo: migrateDemo,
            }
          : {}),
      });
      location.assign(redirectTo);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={
        googleToken
          ? "Finish Google sign-up"
          : signup
            ? "Create your account"
            : "Welcome back"
      }
      close={close}
      icon={<Compass />}
    >
      {googleToken ? (
        <>
          <p>
            Welcome aboard, {googleName}! One quick check below and your{" "}
            {courseName} adventure begins at 0 XP.
          </p>
          <form className="account-form" onSubmit={finishGoogleSignup}>
            <label className="agree">
              <input
                required
                type="checkbox"
                checked={googleAgree}
                onChange={(e) => setGoogleAgree(e.target.checked)}
              />
              <span>
                I’m 18 or older and accept the{" "}
                <a href="/policies/" target="_blank" rel="noreferrer">
                  privacy policy and terms
                </a>
                .
              </span>
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary wide" disabled={busy || !googleAgree}>
              {busy ? "Please wait…" : "Continue with Google"}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
          <button
            className="mode-switch"
            disabled={busy}
            onClick={() => {
              setGoogleToken("");
              setError("");
            }}
          >
            Back to sign-in options
          </button>
        </>
      ) : (
        <>
          <p>
            {notice ||
              (signup
                ? `Claim your spot on the ${courseName} trail—save every lesson, streak, and XP milestone across devices.`
                : "Pip saved your spot! Log back in to pick up your streak right where you left off.")}
          </p>
          {hasFirebaseAuth && (
            <>
              <button
                type="button"
                className="secondary wide google-auth-btn"
                disabled={busy}
                onClick={handleGoogle}
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                  />
                </svg>
                {busy ? "Connecting to Google…" : "Continue with Google"}
              </button>
              <div className="auth-divider" aria-hidden="true">
                <span>or</span>
              </div>
            </>
          )}
          <form className="account-form" onSubmit={submit}>
            <label>
              Username
              <input
                required
                autoComplete="username"
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9_]{3,32}"
                title="3–32 letters, numbers or underscores"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            {signup && (
              <small>
                Use a nickname with 3–32 letters, numbers or underscores.
              </small>
            )}
            <label>
              Password
              <span className="password-box">
                <input
                  required
                  type={visible ? "text" : "password"}
                  minLength={signup ? 12 : 1}
                  maxLength={128}
                  autoComplete={signup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {signup && (
              <>
                <small>
                  Use at least 12 characters. Keep your password somewhere safe.
                  Password accounts have no email recovery.
                </small>
                {isDemo && (
                  <label className="agree">
                    <input
                      type="checkbox"
                      checked={migrateDemo}
                      onChange={(e) => setMigrateDemo(e.target.checked)}
                    />
                    <span>Keep my current demo XP, streak, and completed lessons</span>
                  </label>
                )}
                <label className="agree">
                  <input
                    required
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                  />
                  <span>
                    I’m 18 or older and accept the{" "}
                    <a href="/policies/" target="_blank" rel="noreferrer">
                      privacy policy and terms
                    </a>
                    .
                  </span>
                </label>
              </>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary wide" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Log in"}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
          {!signup && hasFirebaseAuth && (
            <div className="recovery-box">
              <button
                type="button"
                className="mode-switch"
                onClick={() => setRecoveryOpen((v) => !v)}
              >
                <Mail size={14} /> Forgot password or want a magic email link?
              </button>
              {recoveryOpen && (
                <div className="recovery-row">
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                  />
                  <div className="recovery-actions">
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy || !recoveryEmail.trim()}
                      onClick={async () => {
                        setBusy(true);
                        setRecoveryMsg("");
                        try {
                          await sendPasswordReset(recoveryEmail);
                          setRecoveryMsg("Password reset email sent!");
                        } catch (err) {
                          setError((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Send reset link
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy || !recoveryEmail.trim()}
                      onClick={async () => {
                        setBusy(true);
                        setRecoveryMsg("");
                        try {
                          await sendMagicLink(recoveryEmail);
                          setRecoveryMsg("Magic sign-in link sent to your inbox!");
                        } catch (err) {
                          setError((err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Email magic link
                    </button>
                  </div>
                  {recoveryMsg && <small className="recovery-ok">{recoveryMsg}</small>}
                </div>
              )}
            </div>
          )}
          <button
            className="mode-switch"
            onClick={() => setMode(signup ? "login" : "signup")}
          >
            {signup ? "Already registered? Log in" : "New to Lingovia? Sign up"}
          </button>
        </>
      )}
    </Modal>
  );
}
