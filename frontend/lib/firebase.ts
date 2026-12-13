const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const hasFirebaseAuth = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

const AUTH_ERRORS: Record<string, string> = {
  "auth/popup-closed-by-user": "Google sign-in was cancelled before finishing.",
  "auth/cancelled-popup-request": "Another Google sign-in window is already open.",
  "auth/popup-blocked":
    "Your browser blocked the Google sign-in popup. Allow popups for this site and try again.",
  "auth/network-request-failed":
    "Network error during Google sign-in. Check your connection and try again.",
  "auth/unauthorized-domain":
    "This domain is not yet authorized for Google sign-in.",
};

export async function signInWithGoogle(): Promise<string> {
  if (!hasFirebaseAuth) {
    throw new Error("Google sign-in is not configured for this build.");
  }
  const [{ getApp, getApps, initializeApp }, authMod] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await authMod.signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    await authMod.signOut(auth).catch(() => {});
    return idToken;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "";
    if (code && AUTH_ERRORS[code]) {
      throw new Error(AUTH_ERRORS[code]);
    }
    throw new Error(
      err instanceof Error
        ? err.message
        : "Could not sign in with Google. Please try again.",
    );
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  if (!hasFirebaseAuth) {
    throw new Error("Email recovery is not configured for this build.");
  }
  const [{ getApp, getApps, initializeApp }, authMod] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  await authMod.sendPasswordResetEmail(auth, email.trim());
}

export async function sendMagicLink(email: string): Promise<void> {
  if (!hasFirebaseAuth) {
    throw new Error("Magic-link sign-in is not configured for this build.");
  }
  const [{ getApp, getApps, initializeApp }, authMod] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  const clean = email.trim();
  const redirectUrl = typeof window !== "undefined" ? `${window.location.origin}/` : "/";
  await authMod.sendSignInLinkToEmail(auth, clean, {
    url: redirectUrl,
    handleCodeInApp: true,
  });
  if (typeof window !== "undefined") {
    localStorage.setItem("lingovia-email-link", clean);
  }
}
