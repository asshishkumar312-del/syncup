import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/icons";
import { HowItWorksReel } from "@/components/landing/HowItWorksReel";
import { JoinForm } from "@/components/landing/JoinForm";
import { LinkDemo } from "@/components/landing/LinkDemo";
import { LiveMock } from "@/components/landing/LiveMock";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Toaster } from "@/components/ui";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const TICKER = [
  "username sign-in",
  "nested folders",
  "slash commands",
  "live typing sync",
  "likes & comments",
  "revocable share links",
  "⌘K command palette",
  "version history",
  "focus mode",
  "markdown & PDF export",
  "midnight dark mode",
];

const FEATURE_CARDS = [
  {
    icon: "shield" as const,
    tag: "accounts + guest mode",
    title: "Save with @username, or jump in as a guest",
    body: "Create an account to return to every folder, document, comment, and link from any device—or test instantly in 1 click and claim a username later.",
  },
  {
    icon: "bolt" as const,
    tag: "live typing",
    title: "450ms autosave & animated typing presence",
    body: "Changes land smoothly in Postgres with 1-second sync, live bouncing typing dots, and automatic conflict protection when two people edit at once.",
  },
  {
    icon: "checklist" as const,
    tag: "smart editor",
    title: "Slash commands, Markdown & live checklists",
    body: "Type / for blocks, # or - or [] for instant formatting, highlight text for a floating toolbar, and click checkboxes directly on the page.",
  },
  {
    icon: "heart" as const,
    tag: "incognito ready",
    title: "Guest comments, likes & zero-login links",
    body: "Open any share link even in strict incognito mode. Collaborators can read, edit, comment, and react with likes without creating an account.",
  },
  {
    icon: "search" as const,
    tag: "keyboard first",
    title: "⌘K Command Palette & starter templates",
    body: "Jump between documents and folders in milliseconds with ⌘K, or start fast with built-in Meeting Notes, Product Spec, and Runbook templates.",
  },
  {
    icon: "printer" as const,
    tag: "portable & calm",
    title: "Focus mode, Midnight Studio & PDF / .md",
    body: "Collapse all chrome for distraction-free writing, flip between Warm Paper and Midnight Dark, or export cleanly to Markdown or print-ready PDF.",
  },
];

const USE_CASES = [
  { label: "Product specs", detail: "Draft RFCs with inline comments, checklists & rev history" },
  { label: "Client handoffs", detail: "Send one revocable link — no client sign-ups required" },
  { label: "Meeting notes", detail: "Start from a template and track action items live" },
  { label: "Team runbooks", detail: "Nest folders cleanly with code blocks & ⌘K jump" },
];

const PRINCIPLES = [
  {
    k: "01",
    t: "Nothing is a mock",
    b: "Folders, documents, revisions, presence rows, comments and share tokens all live in PostgreSQL and are read back through Drizzle on every request.",
  },
  {
    k: "02",
    t: "Conflict is visible, not silent",
    b: "When two people save the same document, the revision counter catches it. You get a banner naming the other editor instead of a lost paragraph.",
  },
  {
    k: "03",
    t: "Guests are first-class",
    b: "Someone with a can-edit link gets a real cursor, a real name in the version history, and the same autosave loop as a signed-in member.",
  },
  {
    k: "04",
    t: "History is cheap",
    b: "Snapshots are throttled to one every twenty seconds plus every rename and manual checkpoint, so the timeline stays readable.",
  },
];

export default async function LandingPage() {
  const user = await readSession();

  return (
    <main className="min-h-screen bg-paper text-ink">
      <Toaster />

      {/* ------------------------------------------------------------ nav */}
      <header className="sticky top-0 z-50 border-b border-line/70 bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-6 sm:px-5">
          <Link href="/" className="group flex shrink-0 items-center gap-2">
            <BrandMark size={32} className="transition-transform duration-200 group-hover:scale-105 sm:h-[34px] sm:w-[34px]" />
            <span className="font-display text-[16px] font-bold tracking-tight sm:text-[17.5px]">SyncSpace</span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {[
              { href: "#workspace", label: "Workspace" },
              { href: "#features", label: "Features" },
              { href: "#how", label: "How sync works" },
              { href: "#links", label: "Share links" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-1.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            {user ? (
              <Link
                href="/app"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-shell-line bg-shell px-2.5 py-2 text-xs font-semibold text-shell-ink transition-colors hover:bg-accent hover:text-white sm:gap-2 sm:px-3.5 sm:text-sm"
              >
                <Icon name="arrowLeft" className="h-4 w-4 rotate-180" />
                <span className="sm:hidden">Workspace</span>
                <span className="hidden sm:inline">{user.name.split(" ")[0]}&apos;s workspace</span>
              </Link>
            ) : (
              <>
                <a
                  href="#join"
                  className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink sm:block"
                >
                  Sign in
                </a>
                <a
                  href="#join"
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-accent px-2.5 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 sm:gap-2 sm:px-3.5 sm:text-sm"
                >
                  <Icon name="bolt" className="h-4 w-4" />
                  <span className="sm:hidden">Start</span>
                  <span className="hidden sm:inline">Get started</span>
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid-paper pointer-events-none absolute inset-0 -z-20 opacity-65 [mask-image:radial-gradient(ellipse_at_top,black_40%,transparent_80%)]" />
        <div className="hero-aurora pointer-events-none absolute inset-0 -z-10 opacity-75" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-5 sm:py-16 lg:grid-cols-[1.02fr_1fr] lg:gap-16 lg:py-24">
          <div className="animate-rise min-w-0">
            <div className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-accent/25 bg-surface/85 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-accent-deep shadow-sm backdrop-blur sm:rounded-full sm:px-3.5 sm:text-[11.5px] sm:tracking-[0.1em]">
              <span className="live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span>shared folders · live documents · honest links</span>
            </div>
            <h1 className="mt-5 font-display text-[clamp(2.25rem,5.7vw,4.35rem)] font-extrabold leading-[0.98] tracking-[-0.038em] text-ink">
              A folder, a document,
              <br />
              and a link that
              <span className="relative ml-2 mr-0.5 inline-block">
                <span className="relative z-10 bg-gradient-to-r from-accent-deep to-accent bg-clip-text italic text-transparent">
                  works
                </span>
                <span className="absolute inset-x-0 bottom-1.5 -z-0 h-3 rounded-full bg-ember/25" />
              </span>
              .
            </h1>
            <p className="mt-5 max-w-lg text-[16.5px] leading-relaxed text-ink-soft">
              SyncSpace is a collaborative workspace where teams nest folders, write rich documents
              side by side, and hand out revocable links — with presence cursors, autosave and a
              version timeline that remembers who changed what.
            </p>
            <div id="join" className="mt-7 scroll-mt-24">
              <JoinForm currentUser={user} />
            </div>
            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-5">
              {[
                { k: "0", v: "friction to share" },
                { k: "1s", v: "live typing sync" },
                { k: "∞", v: "nested folders" },
              ].map((stat) => (
                <div key={stat.v}>
                  <dt className="font-display text-2xl font-bold tracking-tight text-ink">{stat.k}</dt>
                  <dd className="mt-0.5 text-[12.5px] leading-snug text-muted">{stat.v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="animate-rise min-w-0 lg:pl-4" style={{ animationDelay: "120ms" }}>
            <LiveMock />
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- ticker */}
      <div className="overflow-hidden border-y border-shell-line bg-shell py-3">
        <div className="ticker-track flex w-max items-center gap-6 whitespace-nowrap">
          {[...TICKER, ...TICKER].map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="flex items-center gap-6 font-mono text-[12px] uppercase tracking-[0.18em] text-shell-ink/60"
            >
              {item}
              <Icon name="sparkle" className="h-3 w-3 text-accent" />
            </span>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------ workspace */}
      <section id="workspace" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-accent-deep">
              inside the workspace
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-bold leading-[1.06] tracking-tight text-ink">
              Everything a small team needs, nothing it has to configure.
            </h2>
          </div>
          <p className="max-w-sm text-[14.5px] leading-relaxed text-muted">
            The sidebar is the whole product: a tree on the left, the open document in the middle,
            and a rail for comments, history and sharing on the right.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {/* folder tree — spans 2 */}
          <div className="min-w-0 rounded-3xl border border-line bg-surface p-5 shadow-card ring-1 ring-black/[0.02] transition-shadow hover:shadow-lift sm:p-6 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">Nested folder tree</h3>
              <span className="rounded-full bg-paper-deep px-2 py-0.5 font-mono text-[10.5px] text-muted">
                unlimited depth
              </span>
            </div>
            <div className="mt-4 space-y-1">
              {[
                { depth: 0, name: "Product", icon: "folder" as const, meta: "6 docs", open: true },
                { depth: 1, name: "Specs", icon: "folder" as const, meta: "3 docs", open: false },
                { depth: 1, name: "Research", icon: "folder" as const, meta: "2 docs", open: false },
                { depth: 1, name: "Q3 Launch Plan", icon: "doc" as const, meta: "rev 41", active: true },
                { depth: 0, name: "Engineering", icon: "folder" as const, meta: "4 docs", open: true },
                { depth: 1, name: "Runbooks", icon: "folder" as const, meta: "1 doc", open: false },
                { depth: 0, name: "Go-to-market", icon: "folder" as const, meta: "2 docs", open: false },
              ].map((row, index) => (
                <div
                  key={row.name}
                  className={[
                    "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px]",
                    row.active ? "bg-accent-soft text-accent-deep" : "text-ink-soft hover:bg-paper",
                  ].join(" ")}
                  style={{ marginLeft: `${row.depth * 1.15}rem` }}
                >
                  {row.depth > 0 && <span className="h-px w-3 bg-line" />}
                  <Icon
                    name={row.open ? "chevronDown" : row.active ? "doc" : row.icon}
                    className={row.active ? "h-4 w-4" : "h-4 w-4 text-muted"}
                  />
                  <span className={row.active ? "font-semibold" : "font-medium"}>{row.name}</span>
                  <span className="ml-auto font-mono text-[10.5px] text-muted">{row.meta}</span>
                  {index === 3 && (
                    <span className="flex -space-x-1.5">
                      {["#b4531f", "#3d5a80"].map((color) => (
                        <span
                          key={color}
                          className="h-4 w-4 rounded-full ring-2 ring-surface"
                          style={{ background: color }}
                        />
                      ))}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 border-t border-line-soft pt-4">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-dashed border-line text-muted">
                <Icon name="plus" className="h-3.5 w-3.5" />
              </span>
              <span className="text-[12.5px] text-muted">
                New folders inherit the parent — drag-free, click-only.
              </span>
            </div>
          </div>

          {/* presence */}
          <div className="flex min-w-0 flex-col gap-5">
            <div className="flex-1 rounded-3xl border border-line bg-surface p-6 shadow-card transition-shadow hover:shadow-lift">
              <h3 className="font-display text-base font-semibold text-ink">Live presence</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                A heartbeat row per editor, pruned after twelve seconds of silence.
              </p>
              <ul className="mt-4 space-y-2.5">
                {[
                  { name: "Noor Haddad", color: "#b4531f", state: "typing…", live: true },
                  { name: "Devon Pike", color: "#3d5a80", state: "reading", live: true },
                  { name: "Mira Okafor", color: "#7c3a6d", state: "idle 4m", live: false },
                ].map((person) => (
                  <li key={person.name} className="flex items-center gap-2.5">
                    <span
                      className="h-6 w-6 shrink-0 rounded-full text-center text-[9px] font-bold leading-6 text-white"
                      style={{ background: person.color }}
                    >
                      {person.name
                        .split(" ")
                        .map((p) => p[0])
                        .join("")}
                    </span>
                    <span className="truncate text-[13px] font-medium text-ink">{person.name}</span>
                    <span
                      className={[
                        "ml-auto shrink-0 font-mono text-[10.5px]",
                        person.live ? "text-accent-deep" : "text-muted",
                      ].join(" ")}
                    >
                      {person.live && <span className="live-dot mr-1 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
                      {person.state}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="shell-glow flex-1 rounded-3xl border border-shell-line bg-shell p-6 text-shell-ink shadow-lift grain">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold">
                <Icon name="history" className="h-4 w-4 text-accent" />
                Version timeline
              </h3>
              <ol className="mt-3.5 space-y-3 border-l border-shell-line pl-4">
                {[
                  { who: "Noor", what: "edited §2 milestones", when: "12s" },
                  { who: "Devon", what: "created checkpoint", when: "4m" },
                  { who: "You", what: "renamed document", when: "1h" },
                ].map((item) => (
                  <li key={item.what} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-accent" />
                    <p className="text-[12.5px] leading-snug text-shell-ink/85">
                      <strong className="font-semibold text-shell-ink">{item.who}</strong> {item.what}
                    </p>
                    <p className="font-mono text-[10px] text-shell-ink/45">{item.when} ago · restore →</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-16">
          <div>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-accent-deep">
              built for real teams
            </p>
            <h2 className="mt-2.5 font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold leading-[1.08] tracking-tight text-ink">
              Everything you expect from a modern doc studio.
            </h2>
          </div>
          <a
            href="#join"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent-deep sm:text-sm"
          >
            <Icon name="sparkle" className="h-4 w-4 text-accent" />
            Create free account
          </a>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_CARDS.map((card) => (
            <div
              key={card.title}
              className="group rounded-3xl border border-line bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-lift"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent-deep transition-transform group-hover:scale-105">
                  <Icon name={card.icon} className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-paper-deep px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                  {card.tag}
                </span>
              </div>
              <h3 className="mt-4 font-display text-[17px] font-bold leading-snug tracking-tight text-ink">
                {card.title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{card.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-3 rounded-3xl border border-line bg-surface/80 p-5 shadow-card sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((item) => (
            <div key={item.label} className="rounded-2xl border border-line-soft bg-paper/70 p-3.5">
              <p className="font-display text-[14px] font-bold text-ink">{item.label}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------------- how */}
      <section id="how" className="scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-ember">
                how sync works
              </p>
              <h2 className="mt-3 max-w-2xl font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-bold leading-[1.06] tracking-tight text-ink">
                Four steps from blank screen to a link someone can trust.
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 font-mono text-[11px] text-muted">
              <Icon name="play" className="h-3 w-3 text-accent" />
              Interactive 18s walkthrough
            </span>
          </div>
          <HowItWorksReel />
        </div>
      </section>

      {/* --------------------------------------------------------- links */}
      <section id="links" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <LinkDemo />
      </section>

      {/* ---------------------------------------------------- principles */}
      <section id="principles" className="scroll-mt-20 border-y border-line bg-paper-deep/50">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="min-w-0">
              <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-plum">
                principles
              </p>
              <h2 className="mt-3 font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-bold leading-[1.06] tracking-tight text-ink">
                Built like a tool people keep open all day.
              </h2>
              <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-ink-soft">
                SyncSpace started as a folder with documents in it and grew into a workspace. The
                rules below are what kept it honest while it grew.
              </p>
              <a
                href="#join"
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent-deep"
              >
                <Icon name="bolt" className="h-4 w-4 text-accent" />
                Start a workspace
              </a>
            </div>
            <ul className="divide-y divide-line border-y border-line">
              {PRINCIPLES.map((item) => (
                <li key={item.k} className="grid grid-cols-[auto_1fr] gap-5 py-6">
                  <span className="font-mono text-[12px] text-accent-deep">{item.k}</span>
                  <div>
                    <h3 className="font-display text-[17px] font-semibold tracking-tight text-ink">
                      {item.t}
                    </h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{item.b}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ cta */}
      <section className="shell-glow relative overflow-hidden bg-shell text-shell-ink">
        <div className="grain mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-5 sm:py-24 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-extrabold leading-[1.02] tracking-tight">
              Your next document is
              <br />
              one name away.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-shell-ink/65">
              Sign up with a username to keep your workspace forever, or test immediately with an
              instant guest sandbox — three folders, three documents and a scratchpad ready to go.
            </p>
          </div>
          <div className="w-full min-w-0 max-w-xl lg:justify-self-end">
            <JoinForm variant="band" currentUser={user} defaultMode="login" />
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- footer */}
      <footer className="border-t border-shell-line bg-shell text-shell-ink/70">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <BrandMark size={34} />
              <span className="font-display text-[17px] font-bold tracking-tight text-shell-ink">
                SyncSpace
              </span>
            </div>
            <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed">
              Shared folders and documents with real-time collaboration. Next.js App Router on the
              front, PostgreSQL and Drizzle behind every write.
            </p>
            <p className="mt-4 font-mono text-[11px] text-shell-ink/40">
              folders · documents · revisions · presence · comments · share_links
            </p>
          </div>
          {[
            {
              h: "Product",
              links: [
                ["#workspace", "Workspace"],
                ["#how", "How sync works"],
                ["#links", "Share links"],
                ["#principles", "Principles"],
              ],
            },
            {
              h: "In the app",
              links: [
                ["/app", "Dashboard"],
                ["/app", "New document"],
                ["/app", "Starred"],
                ["/app", "Version history"],
              ],
            },
          ].map((column) => (
            <div key={column.h}>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-shell-ink/45">
                {column.h}
              </p>
              <ul className="mt-3.5 space-y-2">
                {column.links.map(([href, label]) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-[13.5px] transition-colors hover:text-shell-ink"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-shell-line">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 font-mono text-[11px] text-shell-ink/40">
            <span>SyncSpace — shared folders, documents and links.</span>
            <span>PostgreSQL · Drizzle ORM · Next.js</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
