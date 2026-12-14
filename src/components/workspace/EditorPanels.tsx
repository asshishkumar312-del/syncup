"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Avatar, Button, EmptyState, Spinner } from "@/components/ui";
import { cn, relativeTime } from "@/lib/util";
import { toast } from "@/lib/toast";

export type ShareLinkItem = {
  id: string;
  token: string;
  permission: string;
  views: number;
  createdAt: string;
};

export type RevisionItem = {
  id: string;
  title: string;
  authorName: string;
  label: string;
  createdAt: string;
};

export type CommentItem = {
  id: string;
  authorName: string;
  authorColor: string;
  body: string;
  resolved: boolean;
  createdAt: string;
};

/* ------------------------------------------------------------ share panel */

export function SharePanel({
  resourceId,
  resourceType,
  links,
  onChanged,
}: {
  resourceId: string;
  resourceType: "document" | "folder";
  links: ShareLinkItem[];
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const link = links[0];

  async function mint(permission: "view" | "edit") {
    setBusy(true);
    try {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resourceId, resourceType, permission }),
      });
      if (!response.ok) {
        toast.danger("Could not create a link.");
        return;
      }
      const payload = (await response.json()) as { link: ShareLinkItem; created: boolean };
      const url = `${window.location.origin}/share/${payload.link.token}`;
      try {
        await navigator.clipboard.writeText(url);
        toast.success(payload.created ? "Link created and copied." : "Permission updated and link copied.");
      } catch {
        toast.show(url);
      }
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function setPermission(permission: "view" | "edit") {
    if (!link) return mint(permission);
    setBusy(true);
    try {
      const response = await fetch(`/api/share/${link.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ permission }),
      });
      if (!response.ok) {
        toast.danger("Could not change permissions.");
        return;
      }
      toast.success(`Link is now “can ${permission}”.`);
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!link) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/share/${link.id}`, { method: "DELETE" });
      if (!response.ok) {
        toast.danger("Could not revoke the link.");
        return;
      }
      toast.success("Link revoked — the token no longer resolves.");
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${link.token}`);
      toast.success("Link copied to clipboard.");
    } catch {
      toast.danger("Clipboard blocked by the browser.");
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] leading-relaxed text-muted">
        Anyone holding this token can open the {resourceType} without an account. Revoking is
        instant and permanent for that token.
      </p>

      {link ? (
        <>
          <div className="rounded-xl border border-line bg-paper p-3">
            <div className="flex items-center gap-2">
              <Icon name="globe" className="h-4 w-4 shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink">
                /share/{link.token}
              </span>
              <button
                type="button"
                onClick={copy}
                className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-ink-soft transition-colors hover:text-accent-deep"
                aria-label="Copy link"
              >
                <Icon name="copy" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-3 border-t border-line-soft pt-2.5 font-mono text-[10.5px] text-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="eye" className="h-3 w-3" />
                {link.views} opens
              </span>
              <span className="inline-flex items-center gap-1">
                <Icon name="history" className="h-3 w-3" />
                {relativeTime(link.createdAt)}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
              Permission
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "view" as const, label: "Can view", icon: "eye" as const, blurb: "Read-only" },
                  { id: "edit" as const, label: "Can edit", icon: "pencil" as const, blurb: "Guests can type" },
                ]
              ).map((option) => {
                const active = link.permission === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void setPermission(option.id)}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition-all disabled:opacity-60",
                      active
                        ? "border-accent bg-accent-soft/70 shadow-card"
                        : "border-line bg-surface hover:border-accent/40",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                      <Icon
                        name={option.icon}
                        className={cn("h-3.5 w-3.5", active ? "text-accent-deep" : "text-muted")}
                      />
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted">{option.blurb}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" icon="copy" onClick={copy} className="flex-1">
              Copy link
            </Button>
            <Button variant="danger" icon="lock" onClick={revoke} disabled={busy}>
              Revoke
            </Button>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-paper/60 p-4 text-center">
          <p className="text-[12.5px] leading-relaxed text-muted">
            No active link. Mint one and choose what the holder can do.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Button icon="eye" variant="outline" disabled={busy} onClick={() => void mint("view")}>
              View-only link
            </Button>
            <Button icon="pencil" disabled={busy} onClick={() => void mint("edit")}>
              {busy ? <Spinner /> : null}
              Editable link
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- history panel */

export function HistoryPanel({
  documentId,
  revisions,
  onRestored,
}: {
  documentId: string;
  revisions: RevisionItem[];
  onRestored: (payload: { content: string; title: string; revision: number }) => Promise<void>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(revisionId: string) {
    setOpenId(revisionId);
    setPreview(null);
    setBusy(true);
    try {
      const response = await fetch(
        `/api/documents/${documentId}/revisions?revisionId=${revisionId}`,
      );
      if (!response.ok) {
        toast.danger("Could not load that version.");
        return;
      }
      const payload = (await response.json()) as {
        revision: { title: string; content: string };
      };
      setPreview({ title: payload.revision.title, content: payload.revision.content });
    } finally {
      setBusy(false);
    }
  }

  async function restore(revisionId: string) {
    if (!window.confirm("Restore this version? The current text is snapshotted first.")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revisionId }),
      });
      if (!response.ok) {
        toast.danger("Restore failed.");
        return;
      }
      const payload = (await response.json()) as {
        document: { content: string; title: string; revision: number };
      };
      await onRestored({
        content: payload.document.content,
        title: payload.document.title,
        revision: payload.document.revision,
      });
      toast.success("Version restored.");
      setOpenId(null);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  if (revisions.length === 0) {
    return (
      <EmptyState
        icon="history"
        title="No versions yet"
        body="Snapshots are written on rename, on manual checkpoints and at most once every twenty seconds while typing."
      />
    );
  }

  return (
    <ol className="space-y-2">
      {revisions.map((revision, index) => {
        const open = openId === revision.id;
        return (
          <li
            key={revision.id}
            className={cn(
              "overflow-hidden rounded-xl border bg-surface transition-colors",
              open ? "border-accent/40" : "border-line",
            )}
          >
            <button
              type="button"
              onClick={() => (open ? setOpenId(null) : void load(revision.id))}
              className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-paper/60"
            >
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-paper-deep font-mono text-[10px] text-muted">
                {revisions.length - index}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-semibold text-ink">
                  {revision.title}
                </span>
                <span className="mt-0.5 block font-mono text-[10px] text-muted">
                  {revision.authorName} · {revision.label} · {relativeTime(revision.createdAt)}
                </span>
              </span>
              <Icon
                name="chevronDown"
                className={cn("mt-1 h-3.5 w-3.5 shrink-0 text-muted transition-transform", open && "rotate-180")}
              />
            </button>

            {open && (
              <div className="animate-fade border-t border-line-soft bg-paper/50 px-3 py-3">
                {busy && !preview && <Spinner className="h-3.5 w-3.5 text-accent" />}
                {preview && (
                  <>
                    <div
                      className="doc-body max-h-56 overflow-y-auto rounded-lg border border-line bg-surface px-3 py-2.5 text-[12.5px]"
                      dangerouslySetInnerHTML={{ __html: preview.content }}
                    />
                    <div className="mt-2.5 flex justify-end gap-2">
                      <Button variant="outline" icon="close" onClick={() => setOpenId(null)}>
                        Close
                      </Button>
                      <Button
                        variant="dark"
                        icon="restore"
                        disabled={busy}
                        onClick={() => void restore(revision.id)}
                      >
                        Restore
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* --------------------------------------------------------- comments panel */

export function CommentsPanel({
  documentId,
  comments,
  onChanged,
  currentUserName,
}: {
  documentId: string;
  comments: CommentItem[];
  onChanged: () => Promise<void>;
  currentUserName: string;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/documents/${documentId}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (!response.ok) {
        toast.danger("Comment did not post.");
        return;
      }
      setBody("");
      toast.success("Comment posted.");
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function toggle(commentId: string, resolved: boolean) {
    await fetch(`/api/documents/${documentId}/comments`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ commentId, resolved }),
    });
    await onChanged();
  }

  async function remove(commentId: string) {
    await fetch(`/api/documents/${documentId}/comments?commentId=${commentId}`, {
      method: "DELETE",
    });
    await onChanged();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5">
        <Avatar name={currentUserName} color="#0f766e" size={28} />
        <div className="min-w-0 flex-1">
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={1200}
            placeholder="Leave a note for whoever opens this next…"
            className="w-full resize-none rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/15"
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                void add();
              }
            }}
          />
          <div className="mt-1.5 flex items-center justify-between">
            <span className="font-mono text-[10px] text-muted">⌘↵ to post</span>
            <Button variant="primary" icon="comment" onClick={() => void add()} disabled={busy || !body.trim()}>
              {busy ? <Spinner /> : null}
              Comment
            </Button>
          </div>
        </div>
      </div>

      {comments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-paper/60 px-3 py-6 text-center text-[12.5px] leading-relaxed text-muted">
          The thread is empty. Comments are stored per document and survive every save.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className={cn(
                "rounded-xl border bg-surface p-3 transition-colors",
                comment.resolved ? "border-line-soft opacity-65" : "border-line",
              )}
            >
              <div className="flex items-center gap-2">
                <Avatar name={comment.authorName} color={comment.authorColor} size={22} />
                <span className="truncate text-[12.5px] font-semibold text-ink">
                  {comment.authorName}
                </span>
                <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">
                  {relativeTime(comment.createdAt)}
                </span>
              </div>
              <p
                className={cn(
                  "mt-2 text-[13px] leading-relaxed text-ink-soft",
                  comment.resolved && "line-through decoration-line",
                )}
              >
                {comment.body}
              </p>
              <div className="mt-2.5 flex gap-1.5 border-t border-line-soft pt-2">
                <button
                  type="button"
                  onClick={() => void toggle(comment.id, !comment.resolved)}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-muted transition-colors hover:bg-paper-deep hover:text-ink"
                >
                  <Icon name={comment.resolved ? "restore" : "check"} className="h-3 w-3" />
                  {comment.resolved ? "Reopen" : "Resolve"}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(comment.id)}
                  className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                >
                  <Icon name="trash" className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
