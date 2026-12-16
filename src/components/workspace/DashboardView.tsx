"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Avatar, Button, Dropdown, EmptyState, IconButton, MenuItem, Spinner } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/context";
import { parseTags } from "@/lib/covers";
import { cn, clockTime, docGlyph, folderIcon, relativeTime } from "@/lib/util";
import { toast } from "@/lib/toast";

type View = "all" | "starred" | "shared";

const TABS: Array<{ id: View; label: string; icon: "rows" | "star" | "link" }> = [
  { id: "all", label: "All documents", icon: "rows" },
  { id: "starred", label: "Starred", icon: "star" },
  { id: "shared", label: "Shared", icon: "link" },
];

export function DashboardView({ view, initialQuery }: { view: View; initialQuery: string }) {
  const { data, refresh, busy } = useWorkspace();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [pending, setPending] = useState<string | null>(null);

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  const folderName = useMemo(() => {
    const map = new Map<string, string>();
    data.flatFolders.forEach((folder) => map.set(folder.id, folder.name));
    return map;
  }, [data.flatFolders]);

  const sharedDocIds = useMemo(
    () => new Set(data.sharedLinks.filter((l) => l.resourceType === "document").map((l) => l.resourceId)),
    [data.sharedLinks],
  );

  const needle = query.trim().toLowerCase();

  const documents = useMemo(() => {
    let list = data.documents;
    if (view === "starred") list = list.filter((doc) => doc.starred);
    if (view === "shared") list = list.filter((doc) => sharedDocIds.has(doc.id));
    if (needle) {
      list = list.filter(
        (doc) =>
          doc.title.toLowerCase().includes(needle) ||
          doc.preview.toLowerCase().includes(needle) ||
          (doc.folderId ? (folderName.get(doc.folderId) ?? "").toLowerCase().includes(needle) : false),
      );
    }
    return list;
  }, [data.documents, view, needle, folderName, sharedDocIds]);

  const folders = useMemo(() => {
    let list = data.flatFolders;
    if (view === "starred") list = list.filter((folder) => folder.starred);
    if (needle) list = list.filter((folder) => folder.name.toLowerCase().includes(needle));
    return list;
  }, [data.flatFolders, view, needle]);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  async function mutate(key: string, run: () => Promise<Response>, success: string) {
    setPending(key);
    try {
      const response = await run();
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        toast.danger(payload.error ?? "That did not work.");
        return;
      }
      toast.success(success);
      await refresh();
    } finally {
      setPending(null);
    }
  }

  async function starDoc(id: string, starred: boolean) {
    await mutate(`star-${id}`, () =>
      fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ starred }),
      }), starred ? "Starred." : "Star removed.");
  }

  async function deleteDoc(id: string, title: string) {
    if (!window.confirm(`Delete “${title}”? Its version history and comments go too.`)) return;
    await mutate(`del-${id}`, () => fetch(`/api/documents/${id}`, { method: "DELETE" }), "Document deleted.");
  }

  async function moveDoc(id: string, folderId: string | null) {
    await mutate(`move-${id}`, () =>
      fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folderId }),
      }), "Moved.");
  }

  async function shareDoc(id: string) {
    setPending(`share-${id}`);
    try {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resourceId: id, resourceType: "document", permission: "view" }),
      });
      if (!response.ok) {
        toast.danger("Could not create a link.");
        return;
      }
      const payload = (await response.json()) as { link: { token: string } };
      const url = `${window.location.origin}/share/${payload.link.token}`;
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Share link copied — view only.");
      } catch {
        toast.show(url);
      }
      await refresh();
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* header */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(36rem 18rem at 95% -10%, rgba(15, 118, 110, 0.11), transparent 60%), radial-gradient(24rem 14rem at 15% 110%, rgba(196, 93, 25, 0.08), transparent 60%)",
          }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p suppressHydrationWarning className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              {today}
            </p>
            <h1 suppressHydrationWarning className="mt-2 font-display text-[clamp(1.8rem,3.4vw,2.55rem)] font-bold leading-[1.04] tracking-tight text-ink">
              {greeting()}, {data.user.name.split(" ")[0]}.
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px] text-ink-soft">
              <span className="rounded-lg border border-line-soft bg-paper px-2 py-0.5 font-mono text-[11.5px] text-ink">
                {data.stats.documents} doc{data.stats.documents === 1 ? "" : "s"}
              </span>
              <span className="rounded-lg border border-line-soft bg-paper px-2 py-0.5 font-mono text-[11.5px] text-ink">
                {data.stats.folders} folder{data.stats.folders === 1 ? "" : "s"}
              </span>
              <span className="rounded-lg border border-accent/25 bg-accent-soft/70 px-2 py-0.5 font-mono text-[11.5px] text-accent-deep">
                {data.stats.sharedLinks} active link{data.stats.sharedLinks === 1 ? "" : "s"}
              </span>
            </p>
          </div>

          <div className="relative w-full max-w-xs">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search titles and text…"
              className="w-full rounded-xl border border-line bg-paper/70 py-2.5 pl-9 pr-3 text-[13.5px] text-ink outline-none transition-all placeholder:text-muted/70 focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15"
            />
          </div>
        </div>
      </div>

      {/* tabs + stats */}
      <div className="hide-scrollbar mt-6 flex items-center gap-2 overflow-x-auto border-b border-line pb-0">
        {TABS.map((tab) => {
          const active = view === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.id === "all" ? "/app" : `/app?view=${tab.id}`}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px] font-semibold transition-colors",
                active
                  ? "border-accent text-accent-deep"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              <Icon name={tab.icon} className="h-4 w-4" />
              {tab.label}
              <span className="rounded-full bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] text-muted">
                {tab.id === "all"
                  ? data.stats.documents
                  : tab.id === "starred"
                    ? data.documents.filter((d) => d.starred).length
                    : sharedDocIds.size}
              </span>
            </Link>
          );
        })}
        <Button
          variant="ghost"
          icon="sparkle"
          className="ml-auto mb-1.5 shrink-0 whitespace-nowrap"
          onClick={() => router.push("/app?view=all")}
        >
          Reset filters
        </Button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_19rem]">
        <div className="min-w-0 space-y-8">
          {/* documents */}
          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-[17px] font-semibold tracking-tight text-ink">
                {needle ? `Results for “${query}”` : view === "shared" ? "Documents with live links" : "Recent documents"}
              </h2>
              <span className="font-mono text-[11px] text-muted">{documents.length}</span>
            </div>

            {documents.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="doc"
                  title={needle ? "Nothing matches that search" : "No documents here yet"}
                  body={
                    needle
                      ? "Try a shorter phrase, or clear the search to see everything in the workspace."
                      : "Create your first document — it opens straight into the editor with autosave on."
                  }
                  action={
                    <Button
                      variant="dark"
                      icon="docPlus"
                      onClick={async () => {
                        const response = await fetch("/api/documents", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ title: "Untitled document", folderId: null }),
                        });
                        if (!response.ok) {
                          toast.danger("Could not create a document.");
                          return;
                        }
                        const payload = (await response.json()) as { document: { id: string } };
                        await refresh();
                        router.push(`/app/d/${payload.document.id}`);
                      }}
                    >
                      New document
                    </Button>
                  }
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                {documents.map((doc) => (
                  <li key={doc.id} className="group relative transition-colors hover:bg-paper/65">
                    <Link href={`/app/d/${doc.id}`} className="flex items-start gap-3.5 py-4 pl-4 pr-28 sm:pr-12">
                      <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-paper font-mono text-[13px] text-accent-deep shadow-[0_1px_1px_rgba(0,0,0,0.03)] transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft/50">
                        {doc.icon ? <span className="text-[18px] leading-none">{doc.icon}</span> : docGlyph(doc.title)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[14.5px] font-semibold text-ink">
                            {doc.title}
                          </span>
                          {doc.starred && (
                            <Icon name="star" className="h-3.5 w-3.5 shrink-0 fill-ember text-ember" />
                          )}
                          {sharedDocIds.has(doc.id) && (
                            <Icon name="link" className="h-3.5 w-3.5 shrink-0 text-accent" />
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] text-muted">{doc.preview}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-muted">
                          {doc.folderId && folderName.get(doc.folderId) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-paper-deep px-1.5 py-0.5 text-ink-soft">
                              <Icon name="folder" className="h-2.5 w-2.5" />
                              {folderName.get(doc.folderId)}
                            </span>
                          )}
                          <span>rev {doc.revision}</span>
                          <span>{doc.words} words</span>
                          {doc.likeCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-danger">
                              <Icon name="heart" className="h-2.5 w-2.5 fill-current" />
                              {doc.likeCount}
                            </span>
                          )}
                          {parseTags(doc.tags).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-line bg-paper px-1.5 py-0.5 text-[10px] text-ink-soft"
                            >
                              #{tag}
                            </span>
                          ))}
                          <span>edited {relativeTime(doc.updatedAt)}</span>
                        </span>
                      </span>
                    </Link>

                    <div className="absolute right-2 top-2 flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:focus-within:opacity-100 sm:group-hover:opacity-100">
                      <IconButton
                        name={doc.starred ? "star" : "star"}
                        label={doc.starred ? "Remove star" : "Star document"}
                        active={doc.starred}
                        onClick={() => void starDoc(doc.id, !doc.starred)}
                      />
                      <IconButton
                        name="link"
                        label="Copy share link"
                        onClick={() => void shareDoc(doc.id)}
                      />
                      <Dropdown
                        width="w-56"
                        trigger={({ toggle }) => (
                          <IconButton name="more" label="Document options" onClick={toggle} />
                        )}
                      >
                        {(close) => (
                          <>
                            <MenuItem
                              icon="doc"
                              onClick={() => {
                                close();
                                router.push(`/app/d/${doc.id}`);
                              }}
                            >
                              Open editor
                            </MenuItem>
                            <MenuItem
                              icon="folder"
                              onClick={() => {
                                close();
                                void moveDoc(doc.id, null);
                              }}
                            >
                              Move to root
                            </MenuItem>
                            {data.flatFolders.slice(0, 5).map((folder) => (
                              <MenuItem
                                key={folder.id}
                                icon="folder"
                                onClick={() => {
                                  close();
                                  void moveDoc(doc.id, folder.id);
                                }}
                              >
                                Move to {folder.name}
                              </MenuItem>
                            ))}
                            <MenuItem
                              icon="trash"
                              tone="danger"
                              onClick={() => {
                                close();
                                void deleteDoc(doc.id, doc.title);
                              }}
                            >
                              Delete document
                            </MenuItem>
                          </>
                        )}
                      </Dropdown>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* folders */}
          {view !== "shared" && (
            <section>
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-[17px] font-semibold tracking-tight text-ink">
                  Folders
                </h2>
                <span className="font-mono text-[11px] text-muted">{folders.length}</span>
              </div>

              {folders.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface/60 px-4 py-6 text-center text-[13px] text-muted">
                  No folders match. Use <strong className="text-ink-soft">New → New folder</strong> in
                  the sidebar to start a tree.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {folders.map((folder) => (
                    <Link
                      key={folder.id}
                      href={`/app/f/${folder.id}`}
                      className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-lift"
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-[17px] text-accent-deep">
                          {folderIcon(folder.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-semibold text-ink">{folder.name}</p>
                          <p className="mt-0.5 font-mono text-[10.5px] text-muted">
                            {folder.docCount} doc{folder.docCount === 1 ? "" : "s"} ·{" "}
                            {folder.childCount} subfolder{folder.childCount === 1 ? "" : "s"}
                          </p>
                        </div>
                        {folder.starred && (
                          <Icon name="star" className="h-4 w-4 shrink-0 fill-ember text-ember" />
                        )}
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-[2.4rem] text-[12.5px] leading-relaxed text-muted">
                        {data.documents
                          .filter((doc) => doc.folderId === folder.id)
                          .slice(0, 3)
                          .map((doc) => doc.title)
                          .join(" · ") || "Empty folder — add a document or a subfolder."}
                      </p>
                      <p className="mt-2.5 border-t border-line-soft pt-2 font-mono text-[10px] text-muted">
                        touched {relativeTime(folder.updatedAt)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* right rail */}
        <aside className="min-w-0 space-y-5">
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <h3 className="flex items-center gap-2 font-display text-[14.5px] font-semibold text-ink">
              <Icon name="history" className="h-4 w-4 text-accent" />
              Activity
            </h3>
            {data.activity.length === 0 ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                Saves, renames and restores show up here as they happen.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {data.activity.map((item) => (
                  <li key={item.id} className="relative border-l border-line-soft pl-3.5">
                    <span className="absolute -left-[3.5px] top-1.5 h-1.5 w-1.5 rounded-full bg-accent" />
                    <Link
                      href={`/app/d/${item.documentId}`}
                      className="block text-[12.5px] leading-snug text-ink-soft transition-colors hover:text-accent-deep"
                    >
                      <strong className="font-semibold text-ink">{item.authorName}</strong> touched{" "}
                      <span className="font-medium">{item.title}</span>
                    </Link>
                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {clockTime(item.createdAt)} · {relativeTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="shell-glow rounded-2xl border border-shell-line bg-shell p-4 text-shell-ink shadow-lift grain">
            <h3 className="flex items-center gap-2 font-display text-[14.5px] font-semibold">
              <Icon name="link" className="h-4 w-4 text-accent" />
              Live share links
            </h3>
            {data.sharedLinks.length === 0 ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-shell-ink/55">
                No links yet. Share a document to mint a revocable token.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.sharedLinks.slice(0, 5).map((link) => {
                  const doc = data.documents.find((item) => item.id === link.resourceId);
                  const folder = data.flatFolders.find((item) => item.id === link.resourceId);
                  return (
                    <li key={link.id} className="rounded-lg bg-shell-soft/70 p-2.5">
                      <p className="truncate text-[12.5px] font-medium text-shell-ink/90">
                        {doc?.title ?? folder?.name ?? "Shared resource"}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-shell-ink/50">
                        <Icon
                          name={link.permission === "edit" ? "pencil" : "eye"}
                          className="h-3 w-3"
                        />
                        {link.permission} · {link.views} views
                      </p>
                      <div className="mt-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(`${window.location.origin}/share/${link.token}`)
                              .then(() => toast.success("Link copied."))
                              .catch(() => toast.danger("Clipboard blocked."));
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-shell-line py-1 text-[11px] font-semibold text-shell-ink/75 transition-colors hover:border-accent hover:text-shell-ink"
                        >
                          <Icon name="copy" className="h-3 w-3" />
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void mutate(`revoke-${link.id}`, () =>
                              fetch(`/api/share/${link.id}`, { method: "DELETE" }), "Link revoked.")
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-md border border-danger/30 py-1 px-2 text-[11px] font-semibold text-[#e79b8c] transition-colors hover:bg-danger/15"
                        >
                          {pending === `revoke-${link.id}` ? (
                            <Spinner className="h-3 w-3" />
                          ) : (
                            <Icon name="lock" className="h-3 w-3" />
                          )}
                          Revoke
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <h3 className="flex items-center gap-2 font-display text-[14.5px] font-semibold text-ink">
              <Icon name="users" className="h-4 w-4 text-plum" />
              Your cursor
            </h3>
            <div className="mt-3 flex items-center gap-2.5">
              <Avatar name={data.user.name} color={data.user.color} size={34} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">{data.user.name}</p>
                <p className="font-mono text-[10.5px] text-muted">
                  color {data.user.color}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              Open the same document in two tabs to watch presence work: avatars appear, typing shows
              as an ember dot, and rows expire after twelve quiet seconds.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
