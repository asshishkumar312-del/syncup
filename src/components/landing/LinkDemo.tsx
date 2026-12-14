"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/util";

const PERMISSIONS = [
  {
    id: "view",
    label: "Can view",
    icon: "eye" as const,
    blurb: "Read-only. No account needed, no editor chrome — just the page.",
    accent: "#3d5a80",
  },
  {
    id: "edit",
    label: "Can edit",
    icon: "pencil" as const,
    blurb: "Anyone with the link can type. Every save is snapshotted with their name on it.",
    accent: "#0f766e",
  },
];

export function LinkDemo() {
  const [permission, setPermission] = useState<"view" | "edit">("edit");
  const [revoked, setRevoked] = useState(false);
  const [copied, setCopied] = useState(false);

  const token = useMemo(() => "7kq2mf8x4tpd", []);
  const url = revoked
    ? "syncspace.app/s/revoked"
    : `syncspace.app/s/${token}?mode=${permission}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`https://${url}`);
      setCopied(true);
      toast.success("Link copied to clipboard.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.danger("Clipboard blocked by the browser.");
    }
  }

  const active = PERMISSIONS.find((item) => item.id === permission)!;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
      <div className="order-2 min-w-0 lg:order-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
          <Icon name="link" className="h-3.5 w-3.5 text-accent" />
          one resource, one link
        </div>
        <h2 className="mt-4 font-display text-[clamp(1.8rem,3.4vw,2.6rem)] font-bold leading-[1.08] tracking-tight text-ink">
          A link is a permission you can take back.
        </h2>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">
          Every folder and document can be exposed through a single opaque token. Flip it between
          view and edit, watch the counter climb, and revoke it the moment trust changes. The
          workspace never leaks a login.
        </p>

        <div className="mt-5 space-y-2">
          {PERMISSIONS.map((item) => {
            const selected = permission === item.id && !revoked;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPermission(item.id as "view" | "edit");
                  setRevoked(false);
                }}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all",
                  selected
                    ? "border-transparent bg-surface shadow-card ring-2"
                    : "border-line bg-surface/50 hover:border-line hover:bg-surface",
                )}
                style={selected ? ({ "--tw-ring-color": item.accent } as React.CSSProperties) : undefined}
              >
                <span
                  className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white"
                  style={{ background: item.accent }}
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                </span>
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {item.label}
                    {selected && (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-white"
                        style={{ background: item.accent }}
                      >
                        active
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">
                    {item.blurb}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* interactive link card */}
      <div className="order-1 min-w-0 lg:order-2">
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border bg-surface p-5 shadow-card transition-colors",
            revoked ? "border-danger/30" : "border-line",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
              <Icon name="doc" className="h-3.5 w-3.5 text-accent" />
              Q3 Launch Plan
            </p>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                revoked ? "bg-danger/12 text-danger" : "bg-accent-soft text-accent-deep",
              )}
            >
              {revoked ? "revoked" : "active"}
            </span>
          </div>

          <div
            className={cn(
              "mt-3 flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors",
              revoked ? "border-danger/25 bg-danger/10" : "border-line bg-paper",
            )}
          >
            <Icon
              name={revoked ? "lock" : "globe"}
              className={cn("h-4 w-4 shrink-0", revoked ? "text-danger" : "text-accent")}
            />
            <span
              className={cn(
                "flex-1 truncate font-mono text-[12px]",
                revoked ? "text-danger line-through" : "text-ink",
              )}
            >
              {url}
            </span>
            <button
              type="button"
              onClick={copy}
              disabled={revoked}
              className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-ink-soft transition-colors hover:text-accent-deep disabled:opacity-40"
              aria-label="Copy link"
            >
              <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
            </button>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              { label: "opens", value: revoked ? "0" : "128" },
              { label: "editors", value: revoked ? "0" : permission === "edit" ? "4" : "0" },
              { label: "logins", value: "0" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-lg border border-line-soft bg-paper/60 px-2 py-2">
                <dt className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                  {stat.label}
                </dt>
                <dd className="font-display text-lg font-bold text-ink">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-3 text-[12.5px] leading-relaxed text-muted">{active.blurb}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRevoked((value) => !value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
                revoked
                  ? "border-accent/30 bg-accent-soft text-accent-deep hover:bg-accent/15"
                  : "border-danger/25 bg-danger/10 text-danger hover:bg-danger/15",
              )}
            >
              <Icon name={revoked ? "restore" : "lock"} className="h-3.5 w-3.5" />
              {revoked ? "Restore link" : "Revoke link"}
            </button>
            <button
              type="button"
              onClick={() => toast.show("Revoking is instant — the token stops resolving.")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft transition-colors hover:border-ink/20 hover:text-ink"
            >
              <Icon name="info" className="h-3.5 w-3.5" />
              How it works
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
