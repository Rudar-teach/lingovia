"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api, type Dashboard } from "../lib/api";

export function GuideAccess({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<"loading" | "allowed" | "guest" | "error">("loading");
  useEffect(() => {
    let current = true;
    api<Dashboard>("/dashboard").then(
      (data) => { if (current) setAccess(data.username && !data.demo ? "allowed" : "guest"); },
      () => { if (current) setAccess("error"); },
    );
    return () => { current = false; };
  }, []);
  if (access === "allowed") return children;
  return (
    <main className="policy-page" aria-busy={access === "loading"}>
      <h1>Video &amp; audio guides</h1>
      {access === "loading" ? <p>Checking your session…</p> : (
        <>
          <p>{access === "error" ? "We couldn’t check your session. Try signing in again." : "Log in or sign up to watch the Lingovia guides."}</p>
          <a className="primary" href="/learn/?auth=login&from=guides">Log in</a>{" "}
          <a className="secondary" href="/learn/?auth=signup&from=guides">Sign up</a>
        </>
      )}
    </main>
  );
}
