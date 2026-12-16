"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import {
  Avatar,
  Button,
  Dropdown,
  EmptyState,
  IconButton,
  MenuItem,
  Modal,
  Spinner,
  TextField,
} from "@/components/ui";
import { useWorkspace } from "@/components/workspace/context";
import { parseTags } from "@/lib/covers";
import { cn, docGlyph, folderIcon, relativeTime } from "@/lib/util";
import { toast } from "@/lib/toast";

export function FolderView({ folderId }: { folderId: string }) {
  const { data, refresh, busy } = useWorkspace();
  const router = useRouter();

  const folder = data.flatFolders.find((item) => item.id === folderId);
  const children = data.flatFolders.filter((item) => item.parentId === folderId);
  const docs = data.documents.filter((doc) => doc.folderId === folderId);

  const crumbs = useMemo(() => {
    const chain: Array<{ id: string; name: string }> = [];
    let cursor = folder?.parentId ?? null;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const parent = data.flatFolders.find((item) => item.id === cursor);
      if (!parent) break;
      chain.unshift({ id: parent.id, name: parent.name });
      cursor = parent.parentId;
    }
    return chain;
  }, [folder, data.flatFolders]);

  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(folder?.name ?? "");
  const [creating, setCreating] = useState<"doc" | "folder" | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const folderLink = useMemo(() => {
    const existing = data.sharedLinks.find(
      (link) => link.resourceId === folderId && link.resourceType === "folder",
    );
    return existing
      ? { token: existing.token, permission: existing.permission, views: existing.views }
      : null;
  }, [data.sharedLinks, folderId]);

  if (!folder) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <EmptyState
          icon="folder"
          title="Folder not found"
          body="It may have been deleted, or it belongs to another workspace."
          action={<Button variant="dark" onClick={() => router.push("/app")}>Back to dashboard</Button>}
        />
      </div>
    );
  }

  async function patchFolder(body: Record<string, unknown>, message?: string) {
    const response = await fetch(`/api/folders/${folderId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      toast.danger(payload.error ?? "Update failed.");
      return false;
    }
    if (message) toast.success(message);
    await refresh();
    return true;
  }

  async function deleteFolder() {
    if (!window.confirm(`Delete “${folder!.name}”? Its subfolders and documents are removed too.`)) {
      return;
    }
    const response = await fetch(`/api/folders/${folderId}`, { method: "DELETE" });
    if (!response.ok) {
      toast.danger("Delete failed.");
      return;
    }
    toast.success("Folder deleted.");
    await refresh();
    router.push("/app");
  }

  async function createInside(kind: "doc" | "folder") {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (kind === "folder") {
        const response = await fetch("/api/folders", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: trimmed, parentId: folderId }),
        });
        if (!response.ok) {
          toast.danger("Could not create the subfolder.");
          return;
        }
        const payload = (await response.json()) as { folder: { id: string } };
        toast.success("Subfolder created.");
        setCreating(null);
        setDraft("");
        await refresh();
        router.push(`/app/f/${payload.folder.id}`);
      } else {
        const response = await fetch("/api/documents", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title: trimmed, folderId }),
        });
        if (!response.ok) {
          toast.danger("Could not create the document.");
          return;
        }
        const payload = (await response.json()) as { document: { id: string } };
        setCreating(null);
        setDraft("");
        await refresh();
        router.push(`/app/d/${payload.document.id}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function mintFolderLink(permission: "view" | "edit") {
    const response = await fetch("/api/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resourceId: folderId, resourceType: "folder", permission }),
    });
    if (!response.ok) {
      toast.danger("Could not create the folder link.");
      return;
    }
    const payload = (await response.json()) as {
      link: { token: string; permission: string; views: number };
    };
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${payload.link.token}`);
      toast.success("Folder link copied.");
    } catch {
      toast.show(`${window.location.origin}/share/${payload.link.token}`);
    }
    await refresh();
  }

  async function revokeFolderLink() {
    const existing = data.sharedLinks.find(
      (link) => link.resourceId === folderId && link.resourceType === "folder",
    );
    if (!existing) return;
    await fetch(`/api/share/${existing.id}`, { method: "DELETE" });
    toast.success("Folder link revoked.");
    await refresh();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-muted">
        <Link href="/app" className="transition-colors hover:text-ink">
          workspace
        </Link>
        {crumbs.map((crumb) => (
          <span key={crumb.id} className="flex items-center gap-1">
            <Icon name="chevronRight" className="h-3 w-3" />
            <Link href={`/app/f/${crumb.id}`} className="transition-colors hover:text-ink">
              {crumb.name}
            </Link>
          </span>
        ))}
        <Icon name="chevronRight" className="h-3 w-3" />
        <span className="text-ink-soft">{folder.name}</span>
      </nav>

      {/* header */}
      <div className="mt-4 flex flex-wrap items-start gap-4 rounded-3xl border border-line bg-surface p-6 shadow-card">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-[24px] text-accent-deep shadow-sm">
          {folderIcon(folder.name)}
        </span>
        <div className="min-w-0 flex-1">
          {renaming ? (
            <div className="flex max-w-md items-center gap-2">
              <TextField
                autoFocus
                value={nameDraft}
                onChange={setNameDraft}
                onSubmit={async () => {
                  if (await patchFolder({ name: nameDraft }, "Folder renamed.")) setRenaming(false);
                }}
              />
              <Button
                variant="primary"
                onClick={async () => {
                  if (await patchFolder({ name: nameDraft }, "Folder renamed.")) setRenaming(false);
                }}
              >
                Save
              </Button>
            </div>
          ) : (
            <h1 className="font-display text-[clamp(1.7rem,3.4vw,2.4rem)] font-bold leading-tight tracking-tight text-ink">
              {folder.name}
            </h1>
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted">
            <span>
              {docs.length} document{docs.length === 1 ? "" : "s"}
            </span>
            <span>
              {children.length} subfolder{children.length === 1 ? "" : "s"}
            </span>
            <span>touched {relativeTime(folder.updatedAt)}</span>
            {folder.starred && (
              <span className="inline-flex items-center gap-1 text-ember">
                <Icon name="star" className="h-3 w-3 fill-current" /> starred
              </span>
            )}
            {busy && <Spinner className="h-3 w-3 text-accent" />}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" icon="pencil" onClick={() => { setNameDraft(folder.name); setRenaming((v) => !v); }}>
            Rename
          </Button>
          <Button
            variant="outline"
            icon="star"
            onClick={() => void patchFolder({ starred: !folder.starred })}
          >
            {folder.starred ? "Unstar" : "Star"}
          </Button>
          <Button variant="dark" icon="link" onClick={() => setShareOpen(true)}>
            Share folder
          </Button>
          <Button variant="primary" icon="docPlus" onClick={() => { setCreating("doc"); setDraft(""); }}>
            New document
          </Button>
          <Dropdown
            width="w-52"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-label="More folder actions"
                className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:text-ink"
              >
                <Icon name="more" className="h-4 w-4" />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  icon="folderPlus"
                  onClick={() => {
                    close();
                    setCreating("folder");
                    setDraft("");
                  }}
                >
                  New subfolder
                </MenuItem>
                <MenuItem
                  icon="rows"
                  onClick={() => {
                    close();
                    router.push("/app");
                  }}
                >
                  All documents
                </MenuItem>
                <MenuItem
                  icon="trash"
                  tone="danger"
                  onClick={() => {
                    close();
                    void deleteFolder();
                  }}
                >
                  Delete folder
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      </div>

      {/* subfolders */}
      {children.length > 0 && (
        <section className="mt-9">
          <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
            Subfolders
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((child) => (
              <Link
                key={child.id}
                href={`/app/f/${child.id}`}
                className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-card transition-all hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-lift"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper-deep text-[17px] text-ink-soft">
                  {folderIcon(child.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-ink">
                    {child.name}
                  </span>
                  <span className="block font-mono text-[10.5px] text-muted">
                    {child.docCount} docs · {child.childCount} nested
                  </span>
                </span>
                <Icon
                  name="chevronRight"
                  className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-deep"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* documents */}
      <section className="mt-9">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
            Documents in this folder
          </h2>
          <span className="font-mono text-[11px] text-muted">{docs.length}</span>
        </div>

        {docs.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon="doc"
              title="This folder is empty"
              body="Create a document here, or drop one in from the dashboard by moving it to this folder."
              action={
                <Button
                  variant="dark"
                  icon="docPlus"
                  onClick={() => {
                    setCreating("doc");
                    setDraft("");
                  }}
                >
                  New document
                </Button>
              }
            />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            {docs.map((doc) => (
              <li key={doc.id} className="group relative">
                <Link href={`/app/d/${doc.id}`} className="flex items-start gap-3.5 py-3.5 pl-4 pr-20 transition-colors hover:bg-paper/70 sm:pr-12">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-paper font-mono text-[13px] text-accent-deep">
                    {doc.icon ? <span className="text-[17px] leading-none">{doc.icon}</span> : docGlyph(doc.title)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[14.5px] font-semibold text-ink">{doc.title}</span>
                      {doc.starred && <Icon name="star" className="h-3.5 w-3.5 shrink-0 fill-ember text-ember" />}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">{doc.preview}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2.5 font-mono text-[10.5px] text-muted">
                      <span>rev {doc.revision}</span>
                      <span>{doc.words} words</span>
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
                    name="star"
                    label={doc.starred ? "Remove star" : "Star"}
                    active={doc.starred}
                    onClick={async () => {
                      await fetch(`/api/documents/${doc.id}`, {
                        method: "PATCH",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ starred: !doc.starred }),
                      });
                      await refresh();
                    }}
                  />
                  <IconButton
                    name="trash"
                    label="Delete document"
                    onClick={async () => {
                      if (!window.confirm(`Delete “${doc.title}”?`)) return;
                      await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
                      toast.success("Document deleted.");
                      await refresh();
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* share folder dialog */}
      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share this folder"
        subtitle="A folder link lists every document inside it — read-only or editable."
      >
        <div className="space-y-3">
          {folderLink ? (
            <>
              <div className="rounded-xl border border-line bg-paper p-3">
                <p className="truncate font-mono text-[12px] text-ink">
                  {typeof window !== "undefined" ? window.location.origin : ""}/share/{folderLink.token}
                </p>
                <p className="mt-1.5 font-mono text-[10.5px] text-muted">
                  {folderLink.permission} · {folderLink.views} opens
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  icon="copy"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(`${window.location.origin}/share/${folderLink.token}`)
                      .then(() => toast.success("Link copied."))
                      .catch(() => toast.danger("Clipboard blocked."));
                  }}
                >
                  Copy link
                </Button>
                <Button variant="outline" icon="eye" onClick={() => void mintFolderLink("view")}>
                  Make view-only
                </Button>
                <Button variant="danger" icon="lock" onClick={() => void revokeFolderLink()}>
                  Revoke
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" icon="eye" onClick={() => void mintFolderLink("view")}>
                View-only folder link
              </Button>
              <Button variant="primary" icon="pencil" onClick={() => void mintFolderLink("edit")}>
                Editable folder link
              </Button>
            </div>
          )}
          <p className="text-[12.5px] leading-relaxed text-muted">
            Folder links expose the folder contents page. Individual documents keep their own links
            and permissions.
          </p>
        </div>
      </Modal>

      {/* create dialog */}
      <Modal
        open={creating !== null}
        onClose={() => setCreating(null)}
        title={creating === "folder" ? "New subfolder" : "New document"}
        subtitle={`Inside “${folder.name}”`}
      >
        <div className="space-y-4">
          <TextField
            autoFocus
            label={creating === "folder" ? "Subfolder name" : "Document title"}
            value={draft}
            onChange={setDraft}
            placeholder={creating === "folder" ? "e.g. Client work" : "e.g. Sprint retro"}
            onSubmit={() => creating && void createInside(creating)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreating(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => creating && void createInside(creating)} disabled={saving || !draft.trim()}>
              {saving && <Spinner />}
              Create
            </Button>
          </div>
        </div>
      </Modal>

      <div className="mt-10 flex items-center gap-2 border-t border-line pt-5 font-mono text-[10.5px] text-muted">
        <Avatar name={data.user.name} color={data.user.color} size={18} />
        owned by {data.user.name} · {docs.length + children.length} children
      </div>
    </div>
  );
}
