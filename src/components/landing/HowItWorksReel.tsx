"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/util";

type StepMeta = {
  n: string;
  time: string;
  title: string;
  body: string;
  tag: string;
};

const STEPS: StepMeta[] = [
  {
    n: "01",
    time: "00:00",
    title: "Name yourself",
    body: "Type a display name and pick a cursor color. A guest identity is written to Postgres on the spot — no email, no verification loop.",
    tag: "POST /api/session",
  },
  {
    n: "02",
    time: "00:05",
    title: "Build the folder tree",
    body: "Root folders nest as deep as the work demands. Rename, star, move or delete; deleting a folder cleans up its subfolders and documents.",
    tag: "POST /api/folders",
  },
  {
    n: "03",
    time: "00:09",
    title: "Write together",
    body: "Every keystroke autosaves into a document row and bumps a revision counter. Other tabs poll that counter and sync changes in ~1 second.",
    tag: "PATCH /api/documents/[id]",
  },
  {
    n: "04",
    time: "00:14",
    title: "Hand out a link",
    body: "Mint a token, choose can-view or can-edit, and share it. Revoking kills the token instantly — the counter keeps the audit trail.",
    tag: "POST /api/share",
  },
];

const DURATION_MS = 4600;

export function HowItWorksReel() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % STEPS.length);
      setCycle((c) => c + 1);
    }, DURATION_MS);
    return () => clearInterval(timer);
  }, [playing, active]);

  function selectStep(index: number) {
    setActive(index);
    setCycle((c) => c + 1);
  }

  const current = STEPS[active];

  return (
    <div className="mt-10 grid gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
      {/* -------------------------------------------------- interactive chapters */}
      <div className="min-w-0 space-y-3">
        {STEPS.map((step, index) => {
          const isCurrent = index === active;
          const isPast = index < active;
          return (
            <button
              key={step.n}
              type="button"
              onClick={() => selectStep(index)}
              className={cn(
                "group relative w-full overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200",
                isCurrent
                  ? "border-accent/45 bg-paper shadow-card"
                  : "border-line bg-surface hover:border-ink/20 hover:bg-paper/60",
              )}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-semibold transition-colors",
                    isCurrent
                      ? "bg-accent text-white"
                      : isPast
                        ? "bg-accent-soft text-accent-deep"
                        : "bg-paper-deep text-muted",
                  )}
                >
                  {isPast ? <Icon name="check" className="h-3.5 w-3.5" /> : step.n}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[17px] font-semibold tracking-tight text-ink">
                      {step.title}
                    </h3>
                    <span className="font-mono text-[10.5px] text-muted">{step.time}</span>
                  </div>
                  <p
                    className={cn(
                      "mt-1.5 text-[13.5px] leading-relaxed transition-colors",
                      isCurrent ? "text-ink-soft" : "text-muted",
                    )}
                  >
                    {step.body}
                  </p>
                </div>
              </div>

              {/* live progress bar */}
              <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-line-soft">
                {isCurrent ? (
                  <div
                    key={`prog-${active}-${cycle}`}
                    className="reel-progress h-full w-full rounded-full bg-gradient-to-r from-accent-deep to-accent"
                    style={{ animationPlayState: playing ? "running" : "paused" }}
                  />
                ) : (
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      isPast ? "w-full bg-accent/40" : "w-0 bg-transparent",
                    )}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* -------------------------------------------------- cinema video stage */}
      <div className="relative min-w-0">
        <div className="absolute -inset-4 -z-10 rounded-[2.25rem] bg-gradient-to-br from-accent/15 via-transparent to-ember/15 blur-xl" />

        <div className="shell-glow overflow-hidden rounded-3xl border border-shell-line bg-shell text-shell-ink shadow-lift grain">
          {/* player top chrome */}
          <div className="flex flex-wrap items-center gap-2 border-b border-shell-line bg-shell-soft/75 px-3.5 py-3 sm:gap-3 sm:px-4">
            <div className="hidden gap-1.5 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full bg-[#d9604c]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#dda53f]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#6faa6a]" />
            </div>

            <div className="flex min-w-0 items-center gap-2 rounded-lg border border-shell-line bg-shell px-2.5 py-1 font-mono text-[10.5px] text-shell-ink/75">
              <span className="live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="truncate">syncspace-demo.mp4</span>
            </div>

            <span className="ml-auto hidden rounded-md bg-shell px-2 py-0.5 font-mono text-[10px] text-accent sm:inline-block">
              {current.tag}
            </span>

            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause walkthrough" : "Play walkthrough"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-shell-line bg-shell px-2.5 py-1 text-[11.5px] font-semibold text-shell-ink transition-colors hover:border-accent/60 hover:text-accent"
            >
              <Icon name={playing ? "pause" : "play"} className="h-3 w-3" />
              {playing ? "Pause" : "Play"}
            </button>
          </div>

          {/* animated stage viewport */}
          <div className="relative min-h-[21.5rem] p-5 sm:p-7">
            <div key={`scene-${active}-${cycle}`} className="animate-rise h-full">
              {active === 0 && <SceneIdentity />}
              {active === 1 && <SceneFolders />}
              {active === 2 && <SceneEditor />}
              {active === 3 && <SceneShare />}
            </div>
          </div>

          {/* bottom video scrubber */}
          <div className="border-t border-shell-line bg-shell-soft/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause" : "Play"}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-white transition-transform hover:scale-105"
              >
                <Icon name={playing ? "pause" : "play"} className="h-3.5 w-3.5" />
              </button>

              <div className="grid flex-1 grid-cols-4 gap-1.5">
                {STEPS.map((step, index) => {
                  const isCurrent = index === active;
                  const isPast = index < active;
                  return (
                    <button
                      key={step.n}
                      type="button"
                      onClick={() => selectStep(index)}
                      aria-label={`Jump to step ${step.n}: ${step.title}`}
                      className="group py-1.5"
                    >
                      <span className="block h-1.5 w-full overflow-hidden rounded-full bg-shell-line">
                        {isCurrent ? (
                          <span
                            key={`scrub-${active}-${cycle}`}
                            className="reel-progress block h-full w-full rounded-full bg-accent"
                            style={{ animationPlayState: playing ? "running" : "paused" }}
                          />
                        ) : (
                          <span
                            className={cn(
                              "block h-full rounded-full transition-colors",
                              isPast ? "w-full bg-accent/60" : "w-0 group-hover:w-full group-hover:bg-shell-ink/20",
                            )}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="shrink-0 font-mono text-[10.5px] text-shell-ink/60">
                {current.time} / 00:18
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ scenes */

function SceneIdentity() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
          step 01 · instant guest session
        </span>
        <span className="rounded-full border border-shell-line bg-shell-soft px-2 py-0.5 font-mono text-[10px] text-shell-ink/65">
          0 passwords
        </span>
      </div>

      <div className="rounded-2xl border border-shell-line bg-shell-soft/90 p-4 sm:p-5">
        <p className="text-[12px] font-medium text-shell-ink/65">Enter workspace</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-accent/60 bg-shell px-3 py-2.5 text-[14px] font-medium text-shell-ink shadow-[0_0_0_3px_rgba(15,118,110,0.18)]">
            <Icon name="cursor" className="h-4 w-4 text-accent" />
            <span>Ari Salas</span>
            <span className="blink inline-block h-4 w-[2px] bg-accent" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2.5 text-[13px] font-semibold text-white">
            <Icon name="bolt" className="h-3.5 w-3.5" />
            Open
          </span>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-shell-ink/50">
            Cursor
          </span>
          {["#0f766e", "#b4531f", "#3d5a80", "#7c3a6d", "#5c7a1e"].map((c, idx) => (
            <span
              key={c}
              className={cn(
                "h-4 w-4 rounded-full",
                idx === 0 && "ring-2 ring-white ring-offset-2 ring-offset-shell-soft",
              )}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/15 px-3.5 py-2.5 font-mono text-[11px] text-shell-ink/90">
        <Icon name="check" className="h-4 w-4 shrink-0 text-accent" />
        <span className="truncate">INSERT INTO users (name: &quot;Ari Salas&quot;) · 3 folders seeded</span>
        <span className="ml-auto shrink-0 text-accent">11ms</span>
      </div>
    </div>
  );
}

function SceneFolders() {
  const rows = [
    { depth: 0, name: "Product", count: "3 docs", icon: "folder" as const, active: false },
    { depth: 1, name: "Specs", count: "2 docs", icon: "folder" as const, active: true },
    { depth: 2, name: "Q3 Launch Plan", count: "rev 41", icon: "doc" as const, active: false },
    { depth: 0, name: "Engineering", count: "4 docs", icon: "folder" as const, active: false },
    { depth: 1, name: "Runbooks", count: "1 doc", icon: "folder" as const, active: false },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
          step 02 · nested hierarchy
        </span>
        <span className="rounded-full border border-shell-line bg-shell-soft px-2 py-0.5 font-mono text-[10px] text-shell-ink/65">
          unlimited depth
        </span>
      </div>

      <div className="space-y-1.5 rounded-2xl border border-shell-line bg-shell-soft/90 p-4">
        {rows.map((row) => (
          <div
            key={row.name}
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px]",
              row.active ? "border border-accent/40 bg-accent/20 text-white" : "text-shell-ink/75",
            )}
            style={{ marginLeft: `${row.depth * 1.1}rem` }}
          >
            {row.depth > 0 && <span className="h-px w-2.5 bg-shell-line" />}
            <Icon name={row.icon} className={cn("h-4 w-4", row.active ? "text-accent" : "text-shell-ink/50")} />
            <span className="font-medium">{row.name}</span>
            <span className="ml-auto font-mono text-[10px] text-shell-ink/50">{row.count}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-shell-line bg-shell-soft px-3.5 py-2.5 text-[12px] text-shell-ink/80">
        <span className="flex items-center gap-2">
          <Icon name="folderPlus" className="h-4 w-4 text-accent" />
          Subfolder &ldquo;Specs&rdquo; linked under Product
        </span>
        <span className="font-mono text-[10px] text-accent">saved</span>
      </div>
    </div>
  );
}

function SceneEditor() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
          step 03 · live autosave &amp; presence
        </span>
        <span className="flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/20 px-2.5 py-0.5 font-mono text-[10px] text-shell-ink">
          <span className="live-dot h-1.5 w-1.5 rounded-full bg-accent" />
          rev 42 · synced
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-shell-line bg-surface text-ink shadow-card">
        <div className="sync-bar h-1 w-full" />
        <div className="relative p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-lg font-bold text-ink">Q3 Launch Plan</h4>
            <div className="flex -space-x-1.5">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#0f766e] text-[9px] font-bold text-white ring-2 ring-surface">
                AS
              </span>
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#b4531f] text-[9px] font-bold text-white ring-2 ring-surface">
                NH
              </span>
            </div>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">
            Rollout starts Monday with revocable guest links and live presence cursors.
          </p>
          <div className="relative mt-3 rounded-lg bg-paper p-2.5 font-mono text-[11.5px] text-ink-soft">
            <span>Snapshot saved · 20s throttle · conflict-safe</span>
            <div className="caret-a pointer-events-none absolute right-6 top-1.5">
              <span className="block h-4 w-[2px] rounded-full bg-[#b4531f]" />
              <span className="mt-0.5 inline-block rounded bg-[#b4531f] px-1.5 py-0.5 font-sans text-[9px] font-semibold text-white">
                Noor typing…
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[11px] text-shell-ink/65">
        <span>Polling interval: 1.5s</span>
        <span className="text-accent">Version history updated</span>
      </div>
    </div>
  );
}

function SceneShare() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-accent">
          step 04 · revocable access
        </span>
        <span className="rounded-full border border-accent/35 bg-accent/20 px-2.5 py-0.5 font-mono text-[10px] text-shell-ink">
          zero login required
        </span>
      </div>

      <div className="rounded-2xl border border-shell-line bg-shell-soft/90 p-5">
        <div className="flex items-center gap-2 rounded-xl border border-shell-line bg-shell px-3 py-2.5">
          <Icon name="globe" className="h-4 w-4 shrink-0 text-accent" />
          <span className="truncate font-mono text-[12px] text-shell-ink">
            syncspace.app/share/7kq2mf8x4tpd
          </span>
          <span className="ml-auto rounded-md bg-accent px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
            LIVE
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-shell-line bg-shell p-3">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-shell-ink/80">
              <Icon name="eye" className="h-3.5 w-3.5" />
              Can view
            </span>
            <span className="mt-0.5 block font-mono text-[10px] text-shell-ink/50">Read-only</span>
          </div>
          <div className="rounded-xl border border-accent/60 bg-accent/20 p-3">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Icon name="pencil" className="h-3.5 w-3.5 text-accent" />
              Can edit
            </span>
            <span className="mt-0.5 block font-mono text-[10px] text-accent">Active permission</span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-shell-line pt-3">
          <span className="font-mono text-[11px] text-shell-ink/65">14 opens · created just now</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/15 px-2.5 py-1 text-[11.5px] font-semibold text-[#f2a699]">
            <Icon name="lock" className="h-3 w-3" />
            Instant revoke
          </span>
        </div>
      </div>
    </div>
  );
}
