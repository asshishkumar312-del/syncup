"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { Button, Spinner } from "@/components/ui";
import { AVATAR_COLORS, cn, colorForName } from "@/lib/util";
import { toast } from "@/lib/toast";

const SUGGESTIONS = ["Ari", "Noor", "Devon", "Mira", "Kai", "Jun"];

type AuthMode = "signup" | "login" | "guest";

export function JoinForm({
  variant = "hero",
  currentUser,
  defaultMode = "signup",
}: {
  variant?: "hero" | "band";
  currentUser?: { id: string; name: string; username?: string | null; isGuest?: boolean } | null;
  defaultMode?: AuthMode;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [name, setName] = useState(currentUser?.name ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [color, setColor] = useState(() =>
    currentUser?.name ? colorForName(currentUser.name) : AVATAR_COLORS[0],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dark = variant === "band";

  async function submitAuth() {
    setError(null);

    if (mode === "guest") {
      const trimmed = name.trim();
      if (trimmed.length < 2) {
        setError("Display name needs at least 2 characters.");
        return;
      }
      setBusy(true);
      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: trimmed, color }),
        });
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
        toast.success(`Guest workspace ready — welcome, ${trimmed}.`);
        router.push("/app");
        router.refresh();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        setBusy(false);
      }
      return;
    }

    if (mode === "login") {
      if (!username.trim() || !password) {
        setError("Enter your username and password.");
        return;
      }
      setBusy(true);
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          user?: { name: string };
        };
        if (!response.ok) throw new Error(data.error ?? `Sign in failed (${response.status}).`);
        toast.success(`Welcome back, ${data.user?.name ?? username.trim()}.`);
        router.push("/app");
        router.refresh();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        setBusy(false);
      }
      return;
    }

    // signup
    const cleanUser = username.trim().replace(/^@+/, "");
    if (cleanUser.length < 3) {
      setError("Username must be at least 3 characters.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    const displayName = name.trim().length >= 2 ? name.trim() : cleanUser;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: displayName,
          username: cleanUser,
          password,
          color,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? `Sign up failed (${response.status}).`);
      toast.success(`Account @${cleanUser.toLowerCase()} created!`);
      router.push("/app");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  function launchDemo() {
    const pick = SUGGESTIONS[Math.floor(Math.random() * SUGGESTIONS.length)];
    setBusy(true);
    setError(null);
    void fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: `${pick} Guest`, color: colorForName(pick) }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
        toast.success(`Demo workspace ready — welcome, ${pick}.`);
        router.push("/app");
        router.refresh();
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        setBusy(false);
      });
  }

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/session", { method: "DELETE" });
      toast.show("Signed out.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const inputClass = cn(
    "w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none transition-all",
    dark
      ? "border-shell-line bg-shell-soft text-shell-ink placeholder:text-shell-ink/40 focus:border-accent focus:ring-2 focus:ring-accent/40"
      : "border-line bg-surface text-ink placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/18",
  );

  return (
    <div className={cn("w-full", dark ? "max-w-xl" : "max-w-md")}>
      {currentUser ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant={dark ? "primary" : "dark"} icon="arrowLeft" onClick={() => router.push("/app")}>
            Back to your workspace
          </Button>
          <Button
            variant={dark ? "dark" : "outline"}
            icon="logout"
            disabled={busy}
            onClick={() => void logout()}
            className={dark ? "border border-shell-line" : undefined}
          >
            Log out
          </Button>
          <span className={cn("text-sm", dark ? "text-shell-ink/65" : "text-muted")}>
            Signed in as{" "}
            <strong className={dark ? "text-shell-ink" : "text-ink"}>
              {currentUser.name}
            </strong>
            {currentUser.username ? (
              <span className="ml-1 font-mono text-xs opacity-75">@{currentUser.username}</span>
            ) : null}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "rounded-2xl border p-4 shadow-card",
            dark
              ? "border-shell-line bg-shell-soft/70"
              : "border-line bg-surface/90 backdrop-blur",
          )}
        >
          {/* Mode tabs */}
          <div
            className={cn(
              "mb-3.5 grid grid-cols-3 gap-1 rounded-xl p-1",
              dark ? "bg-shell" : "bg-paper-deep/80",
            )}
          >
            {(
              [
                { id: "signup", label: "Sign up" },
                { id: "login", label: "Sign in" },
                { id: "guest", label: "Quick guest" },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setError(null);
                  }}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-[12.5px] font-semibold transition-all",
                    active
                      ? dark
                        ? "bg-accent text-white shadow-sm"
                        : "bg-surface text-ink shadow-sm"
                      : dark
                        ? "text-shell-ink/60 hover:text-shell-ink"
                        : "text-muted hover:text-ink",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submitAuth();
            }}
            className="space-y-2.5"
          >
            {(mode === "signup" || mode === "guest") && (
              <div className="relative">
                <span
                  className={cn(
                    "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
                    dark ? "text-shell-ink/45" : "text-muted",
                  )}
                >
                  <Icon name="cursor" className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={name}
                  maxLength={40}
                  placeholder={mode === "signup" ? "Display name (e.g. Ari Salas)" : "Your name — e.g. Ari Salas"}
                  onChange={(event) => {
                    setName(event.target.value);
                    setColor(colorForName(event.target.value || "SyncSpace"));
                    setError(null);
                  }}
                  className={inputClass}
                />
              </div>
            )}

            {(mode === "signup" || mode === "login") && (
              <>
                <div className="relative">
                  <span
                    className={cn(
                      "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
                      dark ? "text-shell-ink/45" : "text-muted",
                    )}
                  >
                    <Icon name="user" className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    value={username}
                    maxLength={32}
                    autoComplete="username"
                    placeholder="Username (e.g. ari.salas)"
                    onChange={(event) => {
                      setUsername(event.target.value);
                      setError(null);
                    }}
                    className={inputClass}
                  />
                </div>

                <div className="relative">
                  <span
                    className={cn(
                      "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
                      dark ? "text-shell-ink/45" : "text-muted",
                    )}
                  >
                    <Icon name="lock" className="h-4 w-4" />
                  </span>
                  <input
                    type="password"
                    value={password}
                    maxLength={100}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder={mode === "signup" ? "Password (min 6 characters)" : "Your password"}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError(null);
                    }}
                    className={inputClass}
                  />
                </div>
              </>
            )}

            <div className="flex flex-col gap-2 pt-0.5 sm:flex-row">
              <Button type="submit" variant="primary" className="flex-1 py-2.5" disabled={busy}>
                {busy ? <Spinner /> : <Icon name="bolt" className="h-4 w-4" />}
                {busy
                  ? "Opening…"
                  : mode === "login"
                    ? "Sign in to workspace"
                    : mode === "signup"
                      ? "Create account"
                      : "Open guest space"}
              </Button>
              <Button
                type="button"
                variant={dark ? "dark" : "outline"}
                icon="sparkle"
                disabled={busy}
                onClick={launchDemo}
                className={cn("shrink-0 px-3.5 py-2.5", dark && "border border-shell-line")}
              >
                Instant demo
              </Button>
            </div>

            {mode !== "login" && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                <span className={cn("text-[10.5px] font-semibold uppercase tracking-[0.09em]", dark ? "text-shell-ink/45" : "text-muted")}>
                  Cursor
                </span>
                <div className="flex items-center gap-1.5">
                  {AVATAR_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Use color ${swatch}`}
                      onClick={() => setColor(swatch)}
                      className={cn(
                        "h-4 w-4 rounded-full transition-transform",
                        color === swatch
                          ? "scale-110 ring-2 ring-offset-2"
                          : "opacity-70 hover:scale-105 hover:opacity-100",
                        dark ? "ring-offset-shell" : "ring-offset-surface",
                      )}
                      style={{
                        background: swatch,
                        ...(color === swatch ? ({ "--tw-ring-color": swatch } as React.CSSProperties) : {}),
                      }}
                    />
                  ))}
                </div>
                <span className={cn("text-[11px]", dark ? "text-shell-ink/45" : "text-muted")}>
                  {mode === "signup"
                    ? "Sign back in anytime with your username."
                    : "Zero-signup sandbox."}
                </span>
              </div>
            )}

            {mode === "login" && (
              <p className={cn("pt-1 text-[11.5px]", dark ? "text-shell-ink/55" : "text-muted")}>
                Sign in with the username you registered to pick up right where you left off.
              </p>
            )}

            {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
