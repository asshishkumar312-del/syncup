"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon, type IconName } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, Dropdown, MenuItem, Modal, Spinner, TextField, Toaster } from "@/components/ui";
import { CommandPalette } from "@/components/workspace/CommandPalette";
import { useWorkspace } from "@/components/workspace/context";
import { cn, folderIcon } from "@/lib/util";
import { toast } from "@/lib/toast";
import type { FolderNode } from "@/lib/queries";

const TEMPLATES = [
  {
    id: "blank",
    label: "Blank page",
    title: "Untitled document",
    content: "<p></p>",
  },
  {
    id: "meeting",
    label: "Meeting notes",
    title: "Weekly team sync",
    content:
      "<h1>Weekly team sync</h1><p><strong>Attendees:</strong> </p><h2>Agenda</h2><ul><li>Wins from this week</li><li>Blockers &amp; decisions</li></ul><h2>Action items</h2><p class=\"task\">☐&nbsp;&nbsp;Follow up on launch checklist</p><p class=\"task\">☐&nbsp;&nbsp;Share notes link with team</p>",
  },
  {
    id: "spec",
    label: "Product spec",
    title: "Feature proposal",
    content:
      "<h1>Feature proposal</h1><blockquote>Problem statement: summarize what users struggle with today and why it matters.</blockquote><h2>Goals</h2><ul><li>Primary outcome</li><li>Success metric</li></ul><h2>Open questions</h2><p class=\"task\">☐&nbsp;&nbsp;Confirm scope &amp; edge cases</p>",
  },
  {
    id: "runbook",
    label: "Runbook",
    title: "Deployment runbook",
    content:
      "<h1>Deployment runbook</h1><h2>1. Pre-flight checks</h2><p class=\"task\">☐&nbsp;&nbsp;Verify DATABASE_URL &amp; migrations</p><p class=\"task\">☐&nbsp;&nbsp;Run typecheck &amp; production build</p><h2>2. Commands</h2><pre><code>npm run typecheck\nnpm run build</code></pre>",
  },
];

export function Shell({ children }: { children: ReactNode }) {
  const { data, refresh, busy } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creating, setCreating] = useState<"folder" | "document" | null>(null);
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("blank");
  const [parentId, setParentId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [claimUser, setClaimUser] = useState("");
  const [claimPass, setClaimPass] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const starred = useMemo(
    () => data.documents.filter((doc) => doc.starred).length,
    [data.documents],
  );

  async function createFolder(parent: string | null, folderName: string) {
    const response = await fetch("/api/folders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: folderName, parentId: parent }),
    });
    if (!response.ok) {
      toast.danger("Could not create that folder.");
      return null;
    }
    const payload = (await response.json()) as { folder: { id: string; name: string } };
    await refresh();
    toast.success(`Folder “${payload.folder.name}” created.`);
    return payload.folder;
  }

  async function createDocument(folderId: string | null, title: string, content?: string) {
    const response = await fetch("/api/documents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, folderId, content }),
    });
    if (!response.ok) {
      toast.danger("Could not create that document.");
      return null;
    }
    const payload = (await response.json()) as { document: { id: string } };
    await refresh();
    router.push(`/app/d/${payload.document.id}`);
    return payload.document;
  }

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    if (creating === "folder") {
      const folder = await createFolder(parentId, trimmed);
      if (folder) {
        setCreating(null);
        setName("");
        setParentId(null);
        router.push(`/app/f/${folder.id}`);
      }
    } else if (creating === "document") {
      const tpl = TEMPLATES.find((t) => t.id === templateId);
      const doc = await createDocument(parentId, trimmed, tpl?.content);
      if (doc) {
        setCreating(null);
        setName("");
        setParentId(null);
      }
    }
    setSaving(false);
  }

  function openCreate(kind: "folder" | "document", parent: string | null = null) {
    setCreating(kind);
    setParentId(parent);
    setTemplateId("blank");
    setName(kind === "folder" ? "" : "Untitled document");
    setMobileOpen(false);
  }

  async function claimAccount() {
    setClaimError(null);
    const clean = claimUser.trim().replace(/^@+/, "");
    if (clean.length < 3) {
      setClaimError("Username must be at least 3 characters.");
      return;
    }
    if (claimPass.length < 6) {
      setClaimError("Password must be at least 6 characters.");
      return;
    }
    setClaimBusy(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: data.user.name,
          username: clean,
          password: claimPass,
          color: data.user.color,
          upgradeGuest: true,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save account.");
      toast.success(`Saved as @${clean.toLowerCase()} — sign in anytime!`);
      setSaveOpen(false);
      setClaimUser("");
      setClaimPass("");
      await refresh();
      router.refresh();
    } catch (caught) {
      setClaimError(caught instanceof Error ? caught.message : "Could not save account.");
    } finally {
      setClaimBusy(false);
    }
  }

  async function leave() {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  const sidebar = (
    <div className="shell-glow flex h-full flex-col border-r border-shell-line bg-shell text-shell-ink">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <BrandMark size={34} />
        <div className="min-w-0">
          <p className="truncate font-display text-[15.5px] font-bold leading-tight tracking-tight">
            SyncSpace
          </p>
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-shell-ink/45">
            {data.stats.documents} docs · {data.stats.folders} folders
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="ml-auto grid h-7 w-7 place-items-center rounded-lg text-shell-ink/60 hover:bg-shell-soft hover:text-shell-ink lg:hidden"
          aria-label="Close navigation"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 pb-3">
        <Dropdown
          align="left"
          width="w-[15.5rem]"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              className="flex w-full items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,0_10px_20px_-10px_rgba(15,118,110,0.9)] transition-all hover:brightness-110"
            >
              <Icon name="plus" className="h-4 w-4" />
              New
              <Icon name="chevronDown" className="ml-auto h-3.5 w-3.5 opacity-70" />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem
                icon="docPlus"
                onClick={() => {
                  close();
                  openCreate("document");
                }}
              >
                New document
              </MenuItem>
              <MenuItem
                icon="folderPlus"
                onClick={() => {
                  close();
                  openCreate("folder");
                }}
              >
                New folder
              </MenuItem>
            </>
          )}
        </Dropdown>
      </div>

      <nav className="px-3 pb-2">
        {[
          { href: "/app", label: "All documents", icon: "rows" as IconName, count: data.stats.documents },
          {
            href: "/app?view=starred",
            label: "Starred",
            icon: "star" as IconName,
            count: starred,
            active: pathname === "/app" && false,
          },
          {
            href: "/app?view=shared",
            label: "Shared links",
            icon: "link" as IconName,
            count: data.stats.sharedLinks,
          },
        ].map((item) => {
          const active = item.href === "/app" && pathname === "/app";
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors",
                active
                  ? "bg-shell-soft text-shell-ink"
                  : "text-shell-ink/65 hover:bg-shell-soft/70 hover:text-shell-ink",
              )}
            >
              <Icon name={item.icon} className="h-4 w-4" />
              {item.label}
              <span className="ml-auto font-mono text-[10.5px] text-shell-ink/45">{item.count}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 border-t border-shell-line px-4 pb-1.5 pt-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-shell-ink/40">
          folders
        </span>
        {busy && <Spinner className="ml-auto h-3 w-3 text-accent" />}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <FolderBranch
          nodes={filterTree(data.folders, query.trim().toLowerCase())}
          depth={0}
          activePath={pathname}
          onNewFolder={(parent) => openCreate("folder", parent)}
          onChanged={refresh}
        />
        {data.folders.length === 0 && (
          <p className="px-3 py-4 text-[12.5px] leading-relaxed text-shell-ink/45">
            No folders yet. Create one and it will appear here, nestable to any depth.
          </p>
        )}
      </div>

      <div className="border-t border-shell-line p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-shell-soft/70 p-2">
          <Avatar name={data.user.name} color={data.user.color} size={30} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-tight">{data.user.name}</p>
            <p className="truncate font-mono text-[10px] text-shell-ink/45">
              {data.user.username ? `@${data.user.username}` : "guest workspace"}
            </p>
          </div>
          <Dropdown
            direction="up"
            width="w-52"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-label="Account options"
                className="grid h-7 w-7 place-items-center rounded-lg text-shell-ink/60 transition-colors hover:bg-shell hover:text-shell-ink"
              >
                <Icon name="more" className="h-4 w-4" />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  icon="docPlus"
                  onClick={() => {
                    close();
                    openCreate("document");
                  }}
                >
                  New document
                </MenuItem>
                <MenuItem
                  icon="folderPlus"
                  onClick={() => {
                    close();
                    openCreate("folder");
                  }}
                >
                  New folder
                </MenuItem>
                {data.user.isGuest !== false && (
                  <MenuItem
                    icon="shield"
                    onClick={() => {
                      close();
                      setSaveOpen(true);
                    }}
                  >
                    Save account…
                  </MenuItem>
                )}
                <MenuItem
                  icon="logout"
                  tone="danger"
                  onClick={() => {
                    close();
                    void leave();
                  }}
                >
                  Log out
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="sticky top-0 hidden h-screen w-[17.5rem] shrink-0 lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="animate-fade absolute inset-0 bg-shell/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="animate-rise absolute inset-y-0 left-0 w-[17.5rem]">{sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-line/80 bg-paper/85 px-3 backdrop-blur-xl sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-ink-soft lg:hidden"
          >
            <Icon name="rows" className="h-4 w-4" />
          </button>

          <div className="relative hidden max-w-xs flex-1 sm:block">
            <Icon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter folders and documents"
              className="w-full rounded-xl border border-line bg-surface py-1.5 pr-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/15"
              style={{ paddingLeft: "2.1rem" }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setQuery("");
              }}
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick jump"
              title="Quick jump (⌘K)"
              className="grid h-8 w-8 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:border-accent/40 hover:text-ink md:hidden"
            >
              <Icon name="search" className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/40 hover:text-ink md:inline-flex"
            >
              <Icon name="search" className="h-3.5 w-3.5" />
              <span>Quick jump</span>
              <kbd className="rounded border border-line bg-paper px-1 font-mono text-[10px]">⌘K</kbd>
            </button>

            <span className="hidden items-center gap-2 rounded-full border border-line bg-surface/80 px-2.5 py-1 font-mono text-[10.5px] text-muted lg:inline-flex">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-accent" />
              {data.user.username ? `@${data.user.username}` : data.user.name}
            </span>

            {data.user.isGuest !== false && (
              <button
                type="button"
                onClick={() => setSaveOpen(true)}
                className="hidden items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-[12px] font-semibold text-accent-deep transition-colors hover:bg-accent hover:text-white md:inline-flex"
              >
                <Icon name="shield" className="h-3.5 w-3.5" />
                Save account
              </button>
            )}

            <ThemeToggle />

            <button
              type="button"
              onClick={() => openCreate("document")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-shell-line bg-shell px-3.5 py-1.5 text-[13px] font-semibold text-shell-ink shadow-sm transition-all hover:-translate-y-px hover:bg-accent hover:text-white"
            >
              <Icon name="docPlus" className="h-4 w-4" />
              <span className="hidden sm:inline">New document</span>
            </button>
            <Avatar name={data.user.name} color={data.user.color} size={30} />
            <button
              type="button"
              onClick={() => void leave()}
              title="Log out"
              aria-label="Log out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink-soft transition-colors hover:border-danger/35 hover:bg-danger/8 hover:text-danger"
            >
              <Icon name="logout" className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </header>

        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <Modal
        open={creating !== null}
        onClose={() => {
          setCreating(null);
          setName("");
        }}
        title={creating === "folder" ? "New folder" : "New document"}
        subtitle={
          creating === "folder"
            ? "Folders nest — pick a parent to place this one inside."
            : "Documents open in the editor the moment they are created."
        }
      >
        <div className="space-y-4">
          {creating === "document" && (
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
                Starter template
              </span>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((tpl) => {
                  const selected = templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setTemplateId(tpl.id);
                        setName(tpl.title);
                      }}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-left text-[12.5px] font-semibold transition-all",
                        selected
                          ? "border-accent bg-accent-soft text-accent-deep"
                          : "border-line bg-surface text-ink-soft hover:border-accent/40 hover:text-ink",
                      )}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <TextField
            autoFocus
            label={creating === "folder" ? "Folder name" : "Document title"}
            value={name}
            onChange={setName}
            placeholder={creating === "folder" ? "e.g. Client work" : "e.g. Sprint retro notes"}
            onSubmit={() => void submit()}
          />
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
              Location
            </span>
            <select
              value={parentId ?? ""}
              onChange={(event) => setParentId(event.target.value || null)}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/18"
            >
              <option value="">Root — no parent folder</option>
              {data.flatFolders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreating(null)}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-muted transition-colors hover:bg-paper-deep hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            >
              {saving && <Spinner />}
              Create
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save your workspace"
        subtitle="Claim a username and password so you can log back in from anywhere and keep every folder and document."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void claimAccount();
          }}
          className="space-y-4"
        >
          <TextField
            autoFocus
            label="Username"
            value={claimUser}
            onChange={(val) => {
              setClaimUser(val);
              setClaimError(null);
            }}
            placeholder="e.g. ari.salas"
            maxLength={32}
          />
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
              Password
            </span>
            <input
              type="password"
              value={claimPass}
              maxLength={100}
              onChange={(event) => {
                setClaimPass(event.target.value);
                setClaimError(null);
              }}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/18"
            />
          </label>
          {claimError && <p className="text-[13px] font-medium text-danger">{claimError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSaveOpen(false)}
              className="rounded-xl px-3.5 py-2 text-sm font-semibold text-muted transition-colors hover:bg-paper-deep hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={claimBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            >
              {claimBusy && <Spinner />}
              Save workspace
            </button>
          </div>
        </form>
      </Modal>

      {paletteOpen && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNewDocument={() => openCreate("document")}
          onNewFolder={() => openCreate("folder")}
        />
      )}

      <Toaster />
    </div>
  );
}

/* ------------------------------------------------------------ folder tree */

/** Prune the tree down to folders matching the needle (ancestors are kept). */
function filterTree(nodes: FolderNode[], needle: string): FolderNode[] {
  if (!needle) return nodes;
  const out: FolderNode[] = [];
  for (const node of nodes) {
    const kids = filterTree(node.children, needle);
    if (node.name.toLowerCase().includes(needle) || kids.length > 0) {
      out.push({ ...node, children: kids });
    }
  }
  return out;
}

function FolderBranch({
  nodes,
  depth,
  activePath,
  onNewFolder,
  onChanged,
}: {
  nodes: FolderNode[];
  depth: number;
  activePath: string;
  onNewFolder: (parentId: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  async function patchFolder(id: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/folders/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      toast.danger(payload.error ?? "Update failed.");
      return false;
    }
    await onChanged();
    return true;
  }

  async function deleteFolder(id: string, folderName: string) {
    if (!window.confirm(`Delete “${folderName}”? Subfolders and their documents go with it.`)) return;
    const response = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.danger("Delete failed.");
      return;
    }
    toast.success(`“${folderName}” deleted.`);
    await onChanged();
  }

  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => {
        const active = activePath === `/app/f/${node.id}`;
        const isCollapsed = collapsed[node.id] ?? false;
        return (
          <li key={node.id}>
            <div
              className={cn(
                "group flex items-center gap-1.5 rounded-lg pr-1 transition-colors",
                active ? "bg-shell-soft" : "hover:bg-shell-soft/60",
              )}
              style={{ paddingLeft: `${depth * 12 + 6}px` }}
            >
              <button
                type="button"
                onClick={() =>
                  setCollapsed((value) => ({ ...value, [node.id]: !isCollapsed }))
                }
                aria-label={isCollapsed ? "Expand folder" : "Collapse folder"}
                className={cn(
                  "grid h-5 w-5 shrink-0 place-items-center rounded text-shell-ink/45 transition-opacity hover:text-shell-ink",
                  node.children.length === 0 && "opacity-0",
                )}
              >
                <Icon name="chevronDown" className={cn("h-3 w-3 transition-transform", isCollapsed && "-rotate-90")} />
              </button>

              <span className="text-[13px] leading-none text-shell-ink/50">{folderIcon(node.name)}</span>

              {renaming === node.id ? (
                <input
                  autoFocus
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => setRenaming(null)}
                  onKeyDown={async (event) => {
                    if (event.key === "Enter") {
                      const ok = await patchFolder(node.id, { name: draft });
                      if (ok) setRenaming(null);
                    }
                    if (event.key === "Escape") setRenaming(null);
                  }}
                  className="min-w-0 flex-1 rounded border border-accent/50 bg-shell px-1 py-0.5 text-[13px] text-shell-ink outline-none"
                />
              ) : (
                <Link
                  href={`/app/f/${node.id}`}
                  className={cn(
                    "min-w-0 flex-1 truncate py-1.5 text-[13.5px] font-medium",
                    active ? "text-shell-ink" : "text-shell-ink/75 group-hover:text-shell-ink",
                  )}
                >
                  {node.name}
                </Link>
              )}

              <span className="font-mono text-[10px] text-shell-ink/35 opacity-0 transition-opacity group-hover:opacity-100">
                {node.docCount + node.childCount}
              </span>

              <Dropdown
                width="w-48"
                trigger={({ toggle }) => (
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={`Options for ${node.name}`}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded text-shell-ink/50 opacity-0 transition-opacity hover:bg-shell hover:text-shell-ink group-hover:opacity-100 focus:opacity-100"
                  >
                    <Icon name="more" className="h-3.5 w-3.5" />
                  </button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem
                      icon="docPlus"
                      onClick={() => {
                        close();
                        onNewFolder(node.id);
                      }}
                    >
                      New subfolder
                    </MenuItem>
                    <MenuItem
                      icon="pencil"
                      onClick={() => {
                        close();
                        setDraft(node.name);
                        setRenaming(node.id);
                      }}
                    >
                      Rename
                    </MenuItem>
                    <MenuItem
                      icon="star"
                      onClick={() => {
                        close();
                        void patchFolder(node.id, { starred: !node.starred });
                      }}
                    >
                      {node.starred ? "Remove star" : "Star folder"}
                    </MenuItem>
                    <MenuItem
                      icon="trash"
                      tone="danger"
                      onClick={() => {
                        close();
                        void deleteFolder(node.id, node.name);
                      }}
                    >
                      Delete folder
                    </MenuItem>
                  </>
                )}
              </Dropdown>
            </div>

            {!isCollapsed && node.children.length > 0 && (
              <FolderBranch
                nodes={node.children}
                depth={depth + 1}
                activePath={activePath}
                onNewFolder={onNewFolder}
                onChanged={onChanged}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
