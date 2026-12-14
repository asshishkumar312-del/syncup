"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { Button, Spinner } from "@/components/ui";
import { AVATAR_COLORS, cn, colorForName } from "@/lib/util";
import { toast } from "@/lib/toast";

const SUGGESTIONS = ["Ari", "Noor", "Devon", "Mira", "Kai", "Jun"];

export function JoinForm({
  variant = "hero",
  currentUser,
}: {
  variant?: "hero" | "band";
  currentUser?: { id: string; name: string } | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(currentUser?.name ?? "");
  const [color, setColor] = useState(() => (currentUser?.name ? colorForName(currentUser.name) : AVATAR_COLORS[0]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dark = variant === "band";

  async function join(overrideName?: string, overrideColor?: string) {
    const trimmed = (overrideName ?? name).trim();
    const chosenColor = overrideColor ?? color;
    if (trimmed.length < 2) {
      setError("Use at least 2 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed, color: chosenColor }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
      toast.success(`Workspace ready — welcome, ${trimmed}.`);
      router.push("/app");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      setBusy(false);
    }
  }

  function launchDemo() {
    const pick = SUGGESTIONS[Math.floor(Math.random() * SUGGESTIONS.length)];
    void join(`${pick} Guest`, colorForName(pick));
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
            Signed in as <strong className={dark ? "text-shell-ink" : "text-ink"}>{currentUser.name}</strong>
          </span>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void join();
          }}
          className="space-y-3"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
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
                autoFocus
                placeholder="Your name — e.g. Ari Salas"
                onChange={(event) => {
                  setName(event.target.value);
                  setColor(colorForName(event.target.value || "SyncSpace"));
                  setError(null);
                }}
                className={cn(
                  "w-full rounded-xl border py-2.5 pl-9 pr-3 text-sm outline-none transition-all",
                  dark
                    ? "border-shell-line bg-shell-soft text-shell-ink placeholder:text-shell-ink/40 focus:border-accent focus:ring-2 focus:ring-accent/40"
                    : "border-line bg-surface text-ink placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/18",
                )}
              />
            </div>
            <Button type="submit" variant="primary" className="shrink-0 px-5 py-2.5" disabled={busy}>
              {busy ? <Spinner /> : <Icon name="bolt" className="h-4 w-4" />}
              {busy ? "Opening" : "Open workspace"}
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className={cn("text-[11px] font-semibold uppercase tracking-[0.09em]", dark ? "text-shell-ink/45" : "text-muted")}>
              Cursor color
            </span>
            <div className="flex items-center gap-1.5">
              {AVATAR_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Use color ${swatch}`}
                  onClick={() => setColor(swatch)}
                  className={cn(
                    "h-5 w-5 rounded-full transition-transform",
                    color === swatch
                      ? "scale-110 ring-2 ring-offset-2"
                      : "opacity-70 hover:scale-105 hover:opacity-100",
                    dark ? "ring-offset-shell" : "ring-offset-paper",
                  )}
                  style={{
                    background: swatch,
                    ...(color === swatch ? ({ "--tw-ring-color": swatch } as React.CSSProperties) : {}),
                  }}
                />
              ))}
            </div>
            <span className={cn("text-[11px]", dark ? "text-shell-ink/40" : "text-muted/80")}>
              No email, no password — guests are created instantly.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className={cn("text-[11px]", dark ? "text-shell-ink/45" : "text-muted")}>Try:</span>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setName(suggestion);
                  setColor(colorForName(suggestion));
                }}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  dark
                    ? "border-shell-line text-shell-ink/65 hover:border-accent/60 hover:text-shell-ink"
                    : "border-line text-muted hover:border-accent/50 hover:text-accent-deep",
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>

          {error && <p className="text-[13px] font-medium text-danger">{error}</p>}
        </form>
      )}
    </div>
  );
}
