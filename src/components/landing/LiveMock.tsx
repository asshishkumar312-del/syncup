import { Icon } from "@/components/icons";

const EDITORS = [
  { name: "Noor Haddad", color: "#b4531f", typing: true },
  { name: "Devon Pike", color: "#3d5a80", typing: false },
];

/**
 * A static-but-alive rendering of a SyncSpace document with two remote cursors.
 * Purely presentational: no network, no state.
 */
export function LiveMock() {
  return (
    <div className="relative">
      <div className="absolute -inset-8 -z-10 rounded-[2.5rem] bg-gradient-to-br from-accent/15 via-paper-deep/60 to-ember/15 blur-xl" />

      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-lift ring-1 ring-black/[0.03]">
        {/* window chrome */}
        <div className="flex items-center gap-3 border-b border-line-soft bg-paper/80 px-4 py-3">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d9604c]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#dda53f]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#6faa6a]" />
          </div>
          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-line-soft bg-surface px-2.5 py-1 font-mono text-[10.5px] text-muted shadow-[0_1px_1px_rgba(0,0,0,0.03)]">
            <Icon name="lock" className="h-3 w-3 text-accent" />
            syncspace.app/app/d/q3-launch-plan
          </div>
          <div className="flex -space-x-1.5">
            {EDITORS.map((editor) => (
              <span
                key={editor.name}
                className="grid h-5 w-5 place-items-center rounded-full text-[8px] font-bold text-white ring-2 ring-surface"
                style={{ background: editor.color }}
                title={editor.name}
              >
                {editor.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </span>
            ))}
          </div>
        </div>

        {/* toolbar */}
        <div className="flex items-center gap-1 border-b border-line-soft px-3 py-1.5 text-muted">
          {(["bold", "italic", "underline", "quote", "list", "code"] as const).map((tool) => (
            <span
              key={tool}
              className="grid h-6 w-6 place-items-center rounded-md text-ink-soft/70"
            >
              <Icon name={tool} className="h-3.5 w-3.5" />
            </span>
          ))}
          <span className="mx-1.5 h-4 w-px bg-line" />
          <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-deep">
            H2
          </span>
          <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px]">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-accent" />
            saving…
          </span>
        </div>

        {/* document surface */}
        <div className="relative px-6 py-6 sm:px-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
            Go-to-market / Q3 Launch Plan
          </p>
          <h3 className="mt-1.5 font-display text-[22px] font-bold leading-tight tracking-tight text-ink">
            Ship the shared workspace
          </h3>
          <p className="mt-2.5 text-[13px] leading-relaxed text-ink-soft">
            SyncSpace gives a small team a folder, a document and a link that works — without a
            six-week rollout.
          </p>

          <div className="relative mt-3 space-y-1.5">
            <p className="text-[13px] leading-relaxed text-ink-soft">
              Week 1–2 · share-link permissions, revoke flow, view counter.
            </p>
            <p className="text-[13px] leading-relaxed text-ink-soft">
              Week 3–4 · presence cursors and typing indicators.
            </p>

            {/* remote caret A */}
            <div className="caret-a pointer-events-none absolute left-[38%] top-1 z-10">
              <span className="block h-4 w-[2px] rounded-full bg-[#b4531f]" />
              <span
                className="mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[9px] font-semibold text-white shadow-sm"
                style={{ background: "#b4531f" }}
              >
                Noor is typing
              </span>
            </div>

            {/* remote caret B */}
            <div className="caret-b pointer-events-none absolute left-[64%] top-8 z-10">
              <span className="block h-4 w-[2px] rounded-full bg-[#3d5a80]" />
              <span
                className="mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[9px] font-semibold text-white shadow-sm"
                style={{ background: "#3d5a80" }}
              >
                Devon
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-accent/20 bg-accent-soft/65 px-3 py-2">
            <Icon name="link" className="h-3.5 w-3.5 shrink-0 text-accent-deep" />
            <span className="truncate font-mono text-[10.5px] text-accent-deep">
              syncspace.app/s/7kq2mf8x4tpd · can edit
            </span>
            <span className="ml-auto shrink-0 rounded-full bg-accent px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
              live
            </span>
          </div>
        </div>
      </div>

      {/* floating presence card */}
      <div className="float-y absolute -bottom-6 -left-5 hidden w-56 rounded-2xl border border-line bg-surface/95 p-3.5 shadow-lift backdrop-blur-md sm:block">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">
          <Icon name="users" className="h-3 w-3" /> in this document
        </p>
        <ul className="mt-2 space-y-1.5">
          {EDITORS.map((editor) => (
            <li key={editor.name} className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: editor.color }}
              />
              <span className="truncate text-[11.5px] font-medium text-ink">{editor.name}</span>
              {editor.typing && (
                <span className="ml-auto font-mono text-[9px] text-ember">typing</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* floating revision badge */}
      <div className="animate-rise absolute -right-3 -top-4 hidden items-center gap-2 rounded-2xl border border-line bg-surface/95 px-3 py-2 shadow-lift backdrop-blur-md sm:flex">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-accent-soft text-accent-deep">
          <Icon name="history" className="h-3.5 w-3.5" />
        </span>
        <div>
          <p className="font-mono text-[10px] font-semibold text-ink">rev 41 saved</p>
          <p className="font-mono text-[9px] text-muted">Postgres checkpoint</p>
        </div>
      </div>
    </div>
  );
}
