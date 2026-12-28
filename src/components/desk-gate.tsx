import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { startAetherLink } from "@/lib/aether-link";
import { startAgentNotices } from "@/lib/agent-notices";
import { startIntelligence } from "@/lib/intelligence";
import { startDeskSignals } from "@/lib/reminders";

export function isPublicPath(path: string) {
  return path === "/go" || path.startsWith("/go/") || path === "/world" || path.startsWith("/world/") || path.startsWith("/offer/") || path.startsWith("/pap");
}

type Phase = "checking" | "in" | "out";

export function DeskGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const open = isPublicPath(path);
  const [phase, setPhase] = useState<Phase>(open ? "in" : "checking");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (open) {
      setPhase("in");
      return;
    }
    let cancel = false;
    void (async () => {
      const data = await readSession();
      if (cancel) return;
      setExpiresAt(data.expiresAt);
      setPhase(data.ok ? "in" : "out");
    })();
    return () => {
      cancel = true;
    };
  }, [open, path]);

  useEffect(() => {
    if (open || phase !== "in" || !expiresAt) return;
    const timer = window.setTimeout(() => setPhase("out"), Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [open, phase, expiresAt]);

  useEffect(() => {
    if (open || phase !== "in" || started.current) return;
    started.current = true;
    startDeskSignals();
    startIntelligence();
    startAetherLink();
    startAgentNotices();
  }, [open, phase]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/desk-session", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as { ok?: boolean; expiresAt?: number };
      if (!response.ok || !data.ok || !data.expiresAt) {
        setPhase("out");
        setError("That username or password does not open the desk.");
        return;
      }
      setPassword("");
      setExpiresAt(data.expiresAt);
      setPhase("in");
    } catch {
      setError("The desk did not answer. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (open || phase === "in") return <>{children}</>;

  if (phase === "checking") {
    return (
      <main className="grid min-h-screen place-items-center bg-bg px-6 text-ink">
        <p className="text-sm text-muted">Checking the session.</p>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen bg-bg text-ink md:grid-cols-[minmax(0,1.1fr)_minmax(20rem,28rem)]">
      <section className="relative hidden overflow-hidden bg-ink text-paper md:block">
        <div className="absolute inset-x-0 top-0 h-1 bg-brass" />
        <div className="flex h-full flex-col justify-between px-10 py-12">
          <p className="font-display text-3xl">Aidyl Systems</p>
          <div>
            <h1 className="max-w-md font-display text-5xl leading-none">The desk is locked.</h1>
            <p className="mt-4 max-w-sm text-sm text-paper/70">
              Carshipy, BetterDealTV, and the rest of the desk stay behind this sign-in. A session lasts 60 minutes.
            </p>
          </div>
          <p className="text-xs text-paper/50">The public Carshipy pages stay open. They do not open this desk.</p>
        </div>
      </section>
      <section className="flex items-center px-5 py-12">
        <form onSubmit={submit} className="mx-auto w-full max-w-sm">
          <p className="text-xs tracking-[0.18em] text-brass uppercase">Desk sign-in</p>
          <h2 className="mt-2 font-display text-4xl md:hidden">The desk is locked.</h2>
          <p className="mt-2 text-sm text-muted md:hidden">A session lasts 60 minutes. The public pages stay outside this lock.</p>
          <label className="mt-8 block text-sm">
            Username
            <input
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3"
            />
          </label>
          <label className="mt-4 block text-sm">
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3"
            />
          </label>
          {error ? <p className="mt-4 text-sm text-clay">{error}</p> : null}
          <button disabled={busy || phase === "checking"} className="mt-6 w-full rounded-full bg-ink px-4 py-3 text-sm text-paper disabled:opacity-60">
            {busy ? "Checking…" : "Open the desk"}
          </button>
        </form>
      </section>
    </main>
  );
}

async function readSession() {
  try {
    const response = await fetch("/api/desk-session", { credentials: "include" });
    const data = (await response.json()) as { ok?: boolean; expiresAt?: number };
    return { ok: Boolean(data.ok), expiresAt: data.expiresAt ?? null };
  } catch {
    return { ok: false, expiresAt: null };
  }
}

export async function endDeskSession() {
  await fetch("/api/desk-session", { method: "DELETE", credentials: "include" });
  window.location.assign("/");
}
