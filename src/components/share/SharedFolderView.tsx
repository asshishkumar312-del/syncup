"use client";

import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, Button, Spinner, Toaster } from "@/components/ui";
import { toast } from "@/lib/toast";
import { cn, docGlyph, relativeTime } from "@/lib/util";

type FolderDocItem = {
  id: string;
  title: string;
  content: string;
  revision: number;
  updatedAt: string;
  starred: boolean;
};

export function SharedFolderView({
  token,
  folderName,
  permission,
  sharedBy,
  views,
  documents: initialDocs,
}: {
  token: string;
  folderName: string;
  permission: "view" | "edit";
  sharedBy: string;
  views: number;
  documents: FolderDocItem[];
}) {
  const editable = permission === "edit";
  const [docs, setDocs] = useState<FolderDocItem[]>(initialDocs);
  const [openId, setOpenId] = useState<string | null>(initialDocs[0]?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }

  function startEdit(doc: FolderDocItem) {
    setEditingId(doc.id);
    setEditTitle(doc.title);
    setEditText(doc.content.replace(/<[^>]*>/g, "\n").replace(/\n{2,}/g, "\n").trim());
  }

  async function saveDoc(doc: FolderDocItem) {
    setSavingId(doc.id);
    try {
      const html = editText
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `<p>${line.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
        .join("") || "<p></p>";

      const response = await fetch(`/api/public/${token}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          title: editTitle,
          content: html,
          baseRevision: doc.revision,
          guestName: "Folder guest",
        }),
      });
      if (!response.ok) {
        toast.danger("Could not save changes.");
        return;
      }
      const payload = (await response.json()) as {
        document: { id: string; title: string; content: string; revision: number; updatedAt: string };
      };
      setDocs((prev) =>
        prev.map((d) =>
          d.id === doc.id
            ? {
                ...d,
                title: payload.document.title,
                content: payload.document.content,
                revision: payload.document.revision,
                updatedAt: payload.document.updatedAt,
              }
            : d,
        ),
      );
      setEditingId(null);
      toast.success("Document saved.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="bg-dot-paper min-h-screen bg-paper">
      <Toaster />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <span className="flex items-center gap-2">
            <BrandMark size={32} />
            <span className="font-display text-[15px] font-bold tracking-tight text-ink">SyncSpace</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[10.5px] text-muted">
            <Icon name="folder" className="h-3 w-3 text-accent" />
            shared folder · can {permission}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden font-mono text-[10.5px] text-muted sm:block">
              {views} opens · {docs.length} docs
            </span>
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-ink-soft transition-colors hover:text-accent-deep"
            >
              <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-9 sm:px-6">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-[24px] text-accent-deep">
            <Icon name="folder" className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[clamp(1.7rem,4vw,2.4rem)] font-bold leading-tight tracking-tight text-ink">
              {folderName}
            </h1>
            <p className="mt-1.5 font-mono text-[11px] text-muted">
              shared by {sharedBy} · {docs.length} document{docs.length === 1 ? "" : "s"} ·{" "}
              {editable ? "guests can edit" : "read-only"}
            </p>
          </div>
          <Avatar name={sharedBy} color="#0f766e" size={36} title={`Shared by ${sharedBy}`} />
        </div>

        {docs.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-line bg-surface/70 px-5 py-10 text-center text-[13.5px] text-muted">
            This folder is empty right now. Documents added by the owner appear here on refresh.
          </p>
        ) : (
          <ul className="mt-8 space-y-3">
            {docs.map((doc) => {
              const open = openId === doc.id;
              const isEditing = editingId === doc.id;
              return (
                <li
                  key={doc.id}
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-surface shadow-card transition-colors",
                    open ? "border-accent/35" : "border-line",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : doc.id)}
                    className="flex w-full items-start gap-3.5 px-4 py-4 text-left"
                  >
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-paper font-mono text-[13px] text-accent-deep">
                      {docGlyph(doc.title)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold text-ink">{doc.title}</span>
                        {doc.starred && (
                          <Icon name="star" className="h-3.5 w-3.5 shrink-0 fill-ember text-ember" />
                        )}
                      </span>
                      <span className="mt-1 block font-mono text-[10.5px] text-muted">
                        rev {doc.revision} · updated {relativeTime(doc.updatedAt)}
                      </span>
                    </span>
                    <Icon
                      name="chevronDown"
                      className={cn(
                        "mt-1.5 h-4 w-4 shrink-0 text-muted transition-transform",
                        open && "rotate-180",
                      )}
                    />
                  </button>

                  {open && (
                    <div className="animate-fade border-t border-line-soft px-4 py-5 sm:px-6">
                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full rounded-xl border border-line bg-paper px-3 py-2 font-display text-lg font-bold text-ink outline-none focus:border-accent"
                          />
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={6}
                            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-[14px] leading-relaxed text-ink outline-none focus:border-accent"
                          />
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" onClick={() => setEditingId(null)}>
                              Cancel
                            </Button>
                            <Button
                              variant="primary"
                              disabled={savingId === doc.id}
                              onClick={() => void saveDoc(doc)}
                            >
                              {savingId === doc.id && <Spinner />}
                              Save changes
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div
                            className="doc-body max-h-[26rem] overflow-y-auto pr-1 text-[14px]"
                            dangerouslySetInnerHTML={{ __html: doc.content }}
                          />
                          {editable && (
                            <div className="mt-4 flex justify-end border-t border-line-soft pt-3">
                              <Button variant="outline" icon="pencil" onClick={() => startEdit(doc)}>
                                Edit document
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-8 border-t border-line pt-5 text-[12.5px] leading-relaxed text-muted">
          Folder links list everything inside the folder. Individual documents have their own links
          and permissions, and the owner can revoke any of them instantly.
        </p>
      </main>
    </div>
  );
}
