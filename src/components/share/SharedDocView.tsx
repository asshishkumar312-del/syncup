"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarStack, Button, Spinner, Toaster } from "@/components/ui";
import { EditorToolbar } from "@/components/workspace/EditorToolbar";
import {
  InThisDocumentCard,
  LiveCaretsOverlay,
  type LiveEditor,
} from "@/components/workspace/LivePresence";
import { getCoverPreset, parseTags } from "@/lib/covers";
import { AVATAR_COLORS, cn, colorForName, initials, relativeTime, wordCount } from "@/lib/util";
import {
  getCaretTextOffset,
  getSelectionToolbarRect,
  handleChecklistClick,
  measureCaretPosition,
  tryMarkdownShortcut,
} from "@/lib/editorHelpers";
import { toast } from "@/lib/toast";

const GUEST_KEY = "syncspace_guest";

type Guest = { id: string; name: string; color: string };
export type SharedComment = {
  id: string;
  authorName: string;
  authorColor: string;
  body: string;
  quote?: string | null;
  resolved: boolean;
  createdAt: string;
};

function safeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function loadGuest(): Guest {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Guest>;
      if (parsed.id && parsed.name) {
        return { id: parsed.id, name: parsed.name, color: parsed.color ?? colorForName(parsed.name) };
      }
    }
  } catch {
    /* storage unavailable in strict private mode — fall back to per-tab in-memory guest */
  }
  const guest: Guest = {
    id: safeUuid(),
    name: "Guest editor",
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
  };
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(guest));
  } catch {
    /* ignore */
  }
  return guest;
}

export function SharedDocView({
  token,
  permission,
  sharedBy,
  views,
  folderName,
  document: doc,
  initialComments = [],
  initialLikeCount = 0,
  linkCount,
}: {
  token: string;
  permission: "view" | "edit";
  sharedBy: string;
  views: number;
  folderName: string | null;
  document: {
    id: string;
    title: string;
    content: string;
    cover?: string | null;
    icon?: string | null;
    tags?: string | null;
    revision: number;
    updatedAt: string;
    createdAt: string;
  };
  initialComments?: SharedComment[];
  initialLikeCount?: number;
  linkCount: number;
}) {
  const router = useRouter();
  const editable = permission === "edit";
  const bodyRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const cursorOffsetRef = useRef<number | null>(null);
  const commentsRef = useRef<HTMLElement>(null);
  const pendingHtml = useRef<string | null>(null);
  const [htmlTick, setHtmlTick] = useState(0);

  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  const [cover, setCover] = useState<string | null>(doc.cover ?? null);
  const [icon, setIcon] = useState<string | null>(doc.icon ?? null);
  const [tags, setTags] = useState<string | null>(doc.tags ?? null);
  const [revision, setRevision] = useState(doc.revision);
  const [savedAt, setSavedAt] = useState(doc.updatedAt);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [editors, setEditors] = useState<LiveEditor[]>([]);
  const [comments, setComments] = useState<SharedComment[]>(initialComments);
  const [commentBody, setCommentBody] = useState("");
  const [quoteDraft, setQuoteDraft] = useState<string | null>(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [liked, setLiked] = useState(false);
  const [typing, setTyping] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<{ top: number; left: number } | null>(null);

  const [initialHtml] = useState(doc.content);
  const initialMarkup = useMemo(() => ({ __html: initialHtml }), [initialHtml]);

  const state = useRef({ title, content, revision, dirty, typing });
  useEffect(() => {
    state.current = { title, content, revision, dirty, typing };
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const loaded = loadGuest();
      setGuest(loaded);
      setNameDraft(loaded.name);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (pendingHtml.current === null) return;
    if (bodyRef.current) bodyRef.current.innerHTML = pendingHtml.current;
    pendingHtml.current = null;
  }, [htmlTick]);

  const applyHtml = useCallback((html: string) => {
    pendingHtml.current = html;
    setContent(html);
    setHtmlTick((tick) => tick + 1);
  }, []);

  const save = useCallback(
    async (force: boolean) => {
      if (!editable) return;
      const snapshot = state.current;
      setSaving(true);
      try {
        const response = await fetch(`/api/public/${token}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: snapshot.title,
            content: snapshot.content,
            baseRevision: snapshot.revision,
            guestId: guest?.id,
            guestName: guest?.name ?? "Guest editor",
            snapshot: force,
          }),
        });
        if (!response.ok) {
          toast.danger("Save failed — check the link still has edit rights.");
          return;
        }
        const payload = (await response.json()) as {
          document: { revision: number; updatedAt: string };
          conflict: boolean;
        };
        setRevision(payload.document.revision);
        setSavedAt(payload.document.updatedAt);
        if (
          state.current.content === snapshot.content &&
          state.current.title === snapshot.title
        ) {
          setDirty(false);
        }
        if (payload.conflict) setConflict(true);
      } catch {
        toast.danger("Network error — text kept locally.");
      } finally {
        setSaving(false);
      }
    },
    [token, editable, guest],
  );

  useEffect(() => {
    if (!dirty || !editable) return;
    const timer = setTimeout(() => void save(false), 450);
    return () => clearTimeout(timer);
  }, [dirty, content, title, save, editable]);

  useEffect(() => {
    if (!typing || !editable || !guest) return;
    void fetch(`/api/public/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guestId: guest.id,
        guestName: guest.name,
        guestColor: guest.color,
        isTyping: true,
        cursorOffset: cursorOffsetRef.current ?? undefined,
      }),
    }).catch(() => {});
  }, [typing, editable, token, guest]);

  /* presence + remote changes (waits for guest identity so incognito never spawns a duplicate Ghost row) */
  useEffect(() => {
    if (!guest) return;
    let alive = true;
    const tick = async () => {
      try {
        const response = await fetch(`/api/public/${token}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            guestId: guest.id,
            guestName: guest.name,
            guestColor: guest.color,
            isTyping: state.current.typing,
            cursorOffset: cursorOffsetRef.current ?? undefined,
          }),
        });
        if (!response.ok || !alive) return;
        const payload = (await response.json()) as {
          editors: LiveEditor[];
          comments?: SharedComment[];
          likeCount?: number;
          liked?: boolean;
          document: { revision: number };
        };
        setEditors(payload.editors);
        if (Array.isArray(payload.comments)) setComments(payload.comments);
        if (typeof payload.likeCount === "number") setLikeCount(payload.likeCount);
        if (typeof payload.liked === "boolean") setLiked(payload.liked);

        if (payload.document.revision > state.current.revision) {
          if (!state.current.dirty) {
            const full = await fetch(`/api/public/${token}?sync=1&visitorId=${guest.id}`);
            if (full.ok) {
              const data = (await full.json()) as {
                document: {
                  content: string;
                  title: string;
                  cover?: string | null;
                  icon?: string | null;
                  tags?: string | null;
                  revision: number;
                  updatedAt: string;
                };
              };
              applyHtml(data.document.content);
              setTitle(data.document.title);
              setCover(data.document.cover ?? null);
              setIcon(data.document.icon ?? null);
              setTags(data.document.tags ?? null);
              setRevision(data.document.revision);
              setSavedAt(data.document.updatedAt);
              setDirty(false);
            }
          } else {
            setConflict(true);
          }
        }
      } catch {
        /* retry next tick */
      }
    };
    void tick();
    const interval = setInterval(() => void tick(), 1000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [token, guest, applyHtml]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateLocalCaret = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    const offset = getCaretTextOffset(el);
    if (offset !== null) cursorOffsetRef.current = offset;
  }, []);

  const syncFromDom = useCallback(() => {
    if (!bodyRef.current) return;
    updateLocalCaret();
    setContent(bodyRef.current.innerHTML);
    setDirty(true);
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 1300);
  }, [updateLocalCaret]);

  function exec(command: string, value?: string) {
    if (!editable) return;
    bodyRef.current?.focus();
    if (command === "task") {
      document.execCommand("insertHTML", false, '<p class="task">☐&nbsp;&nbsp;</p>');
      syncFromDom();
      return;
    }
    if (command === "callout") {
      document.execCommand(
        "insertHTML",
        false,
        '<div class="callout"><p><strong>Note:</strong> Highlight key context, decisions, or next steps here.</p></div><p><br></p>',
      );
      syncFromDom();
      return;
    }
    if (command === "toggle") {
      document.execCommand(
        "insertHTML",
        false,
        "<details open><summary>Toggle section</summary><p>Write collapsible details inside this block…</p></details><p><br></p>",
      );
      syncFromDom();
      return;
    }
    if (command === "table") {
      document.execCommand(
        "insertHTML",
        false,
        "<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Item</td><td>Owner</td><td>Status</td></tr><tr><td>Launch brief</td><td>Team</td><td>Ready</td></tr></tbody></table><p><br></p>",
      );
      syncFromDom();
      return;
    }
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    syncFromDom();
  }

  function commitName() {
    const trimmed = nameDraft.trim().slice(0, 40) || "Guest editor";
    const next: Guest = { id: guest?.id ?? safeUuid(), name: trimmed, color: guest?.color ?? colorForName(trimmed) };
    setGuest(next);
    setNameDraft(trimmed);
    try {
      window.localStorage.setItem(GUEST_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    toast.success(`You are now editing as ${trimmed}.`);
  }

  async function toggleLike() {
    const currentGuest = guest ?? loadGuest();
    const response = await fetch(`/api/public/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "like",
        guestId: currentGuest.id,
        guestName: currentGuest.name,
      }),
    });
    if (!response.ok) return;
    const payload = (await response.json()) as { likeCount: number; liked: boolean };
    setLikeCount(payload.likeCount);
    setLiked(payload.liked);
  }

  async function addComment() {
    const text = commentBody.trim();
    if (!text || !editable) return;
    const currentGuest = guest ?? loadGuest();
    setCommentBusy(true);
    try {
      const response = await fetch(`/api/public/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "comment",
          body: text,
          quote: quoteDraft ? quoteDraft.trim().slice(0, 240) : undefined,
          guestId: currentGuest.id,
          guestName: currentGuest.name,
          guestColor: currentGuest.color,
        }),
      });
      if (!response.ok) {
        toast.danger("Could not post comment.");
        return;
      }
      const payload = (await response.json()) as { comments?: SharedComment[] };
      if (Array.isArray(payload.comments)) setComments(payload.comments);
      setCommentBody("");
      setQuoteDraft(null);
      toast.success("Comment posted.");
    } finally {
      setCommentBusy(false);
    }
  }

  async function cloneToWorkspace() {
    const currentGuest = guest ?? loadGuest();
    setCloning(true);
    try {
      const response = await fetch(`/api/public/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "clone",
          guestId: currentGuest.id,
          guestName: currentGuest.name,
          guestColor: currentGuest.color,
        }),
      });
      if (!response.ok) {
        toast.danger("Could not save a copy right now.");
        return;
      }
      const payload = (await response.json()) as { documentId: string };
      toast.success("Saved a copy to your workspace.");
      router.push(`/app/d/${payload.documentId}`);
    } finally {
      setCloning(false);
    }
  }

  const words = wordCount(content);
  const others = editors.filter((editor) => editor.id !== guest?.id);

  return (
    <div className="bg-dot-paper min-h-screen bg-paper">
      <Toaster />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2.5 px-4 py-3 sm:px-6">
          <span className="flex items-center gap-2">
            <BrandMark size={32} />
            <span className="font-display text-[15px] font-bold tracking-tight text-ink">SyncSpace</span>
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px]",
              editable
                ? "border-accent/30 bg-accent-soft text-accent-deep"
                : "border-line bg-surface text-muted",
            )}
          >
            <Icon name={editable ? "pencil" : "eye"} className="h-3 w-3" />
            shared by {sharedBy} · can {permission}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ThemeToggle />

            <button
              type="button"
              onClick={() => void toggleLike()}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[12px] font-semibold transition-colors",
                liked
                  ? "border-danger/35 bg-danger/10 text-danger"
                  : "border-line bg-surface text-ink-soft hover:text-ink",
              )}
              aria-label={liked ? "Unlike" : "Like"}
            >
              <Icon name="heart" className={cn("h-3.5 w-3.5", liked && "fill-current")} />
              <span className="font-mono text-[10.5px]">{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              title="Print / Save PDF"
              aria-label="Print document"
              className="grid h-8 w-8 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
            >
              <Icon name="printer" className="h-4 w-4" />
            </button>

            <Button
              variant="dark"
              icon="docPlus"
              disabled={cloning}
              onClick={() => void cloneToWorkspace()}
              className="h-8 rounded-xl px-2.5 py-0 text-[12px]"
            >
              {cloning ? <Spinner className="h-3 w-3" /> : null}
              {cloning ? "Copying…" : "Save a copy"}
            </Button>

            {others.length > 0 && (
              <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1">
                <AvatarStack people={others} size={20} max={3} />
                {others.some((editor) => editor.isTyping) ? (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-ember">
                    <span>{others.find((editor) => editor.isTyping)?.name.split(" ")[0]}</span>
                    <span className="inline-flex items-center gap-0.5">
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" />
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" style={{ animationDelay: "0.18s" }} />
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" style={{ animationDelay: "0.36s" }} />
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-muted">{others.length} here</span>
                )}
              </span>
            )}
            {editable && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[10.5px]",
                  saving || dirty
                    ? "border-ember/30 bg-ember-soft text-ember"
                    : "border-accent/25 bg-accent-soft text-accent-deep",
                )}
              >
                {saving || dirty ? <Spinner className="h-2.5 w-2.5" /> : <Icon name="check" className="h-2.5 w-2.5" />}
                {saving || dirty ? "saving" : `saved ${relativeTime(savedAt)}`}
              </span>
            )}
            {guest && editable && (
              <span className="flex items-center gap-1.5">
                <Avatar name={guest.name} color={guest.color} size={24} />
                <input
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  onBlur={commitName}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commitName();
                  }}
                  aria-label="Your display name"
                  className="w-28 rounded-lg border border-line bg-surface px-2 py-1 text-[12px] text-ink outline-none focus:border-accent"
                />
              </span>
            )}
          </div>
        </div>

        {editable && <EditorToolbar onCommand={exec} onLink={() => toast.show("Paste a URL or edit links in the main workspace.")} />}
      </header>

      {conflict && (
        <div className="border-b border-ember/25 bg-ember-soft">
          <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-2.5 sm:px-6">
            <Icon name="bolt" className="h-4 w-4 shrink-0 text-ember" />
            <p className="flex-1 text-[13px] text-ink">
              Someone saved while you were typing. Your text is intact — press ⌘S to keep it, or
              reload for theirs.
            </p>
            <Button variant="outline" className="px-3 py-1.5 text-[12.5px]" onClick={() => setConflict(false)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
          {folderName ? `${folderName} / ` : ""}
          shared document · {views} opens · rev {revision}
        </p>

        <div className="mt-2 flex items-center gap-3">
          {icon && <span className="text-[2rem] leading-none">{icon}</span>}
          {editable ? (
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setDirty(true);
              }}
              className="min-w-0 flex-1 bg-transparent font-display text-[clamp(1.7rem,4vw,2.6rem)] font-bold leading-tight tracking-tight text-ink outline-none"
              aria-label="Document title"
            />
          ) : (
            <h1 className="font-display text-[clamp(1.7rem,4vw,2.6rem)] font-bold leading-tight tracking-tight text-ink">
              {title}
            </h1>
          )}
        </div>

        {parseTags(tags).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {parseTags(tags).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10.5px] text-ink-soft"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div
          ref={paperRef}
          className="relative mt-6 overflow-hidden rounded-3xl border border-line bg-surface shadow-lift ring-1 ring-black/[0.025]"
        >
          <LiveCaretsOverlay
            containerRef={paperRef}
            bodyRef={bodyRef}
            editors={others}
            content={content}
            measure={measureCaretPosition}
          />
          {(() => {
            const preset = getCoverPreset(cover);
            if (!preset) return null;
            return (
              <div
                className="h-28 w-full border-b border-line/40 sm:h-36"
                style={{ background: preset.gradient }}
              />
            );
          })()}
          <div className={cn("h-0.5 w-full transition-opacity", editable && (saving || dirty) ? "sync-bar opacity-100" : "bg-transparent opacity-0")} />
          <div
            ref={bodyRef}
            className={cn("doc-body px-5 py-7 sm:px-12 sm:py-11", !editable && "cursor-default")}
            contentEditable={editable}
            suppressContentEditableWarning
            role={editable ? "textbox" : undefined}
            aria-multiline={editable || undefined}
            onInput={
              editable
                ? () => {
                    const el = bodyRef.current;
                    if (el && tryMarkdownShortcut(el, exec)) return;
                    syncFromDom();
                  }
                : undefined
            }
            onClick={editable ? (event) => handleChecklistClick(event, syncFromDom) : undefined}
            onMouseUp={
              editable
                ? () => {
                    const el = bodyRef.current;
                    updateLocalCaret();
                    if (el) setSelectionMenu(getSelectionToolbarRect(el));
                  }
                : undefined
            }
            onKeyUp={
              editable
                ? () => {
                    const el = bodyRef.current;
                    updateLocalCaret();
                    if (el) setSelectionMenu(getSelectionToolbarRect(el));
                  }
                : undefined
            }
            onKeyDown={
              editable
                ? (event) => {
                    if (event.key === "Tab") {
                      event.preventDefault();
                      const sel = window.getSelection();
                      const inList = sel?.anchorNode?.parentElement?.closest("li");
                      if (inList) {
                        exec(event.shiftKey ? "outdent" : "indent");
                      } else if (!event.shiftKey) {
                        document.execCommand("insertText", false, "  ");
                        syncFromDom();
                      }
                    }
                  }
                : undefined
            }
            onBlur={
              editable
                ? () => {
                    setTimeout(() => setSelectionMenu(null), 150);
                    if (dirty) void save(false);
                  }
                : undefined
            }
            dangerouslySetInnerHTML={initialMarkup}
          />
          <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft bg-paper/50 px-6 py-3 font-mono text-[10.5px] text-muted sm:px-10">
            <span>{words} words</span>
            <span>last saved {relativeTime(savedAt)}</span>
            <span className="ml-auto">
              {editable ? "autosave on · ⌘S checkpoint" : "read-only share link"}
            </span>
          </footer>
        </div>

        {others.length > 0 && (
          <div className="mt-5">
            <InThisDocumentCard
              editors={others}
              selfName={guest?.name ?? "Guest"}
              selfColor={guest?.color ?? "#0f766e"}
            />
          </div>
        )}

        {/* Comments & discussion */}
        <section ref={commentsRef} className="no-print mt-8 rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
              <Icon name="comment" className="h-4 w-4 text-accent" />
              Comments
              <span className="rounded-full bg-paper-deep px-2 py-0.5 font-mono text-[10.5px] text-muted">
                {comments.length}
              </span>
            </h2>
            {!editable && (
              <span className="font-mono text-[10.5px] text-muted">view-only thread</span>
            )}
          </div>

          {editable && (
            <div className="mt-4 flex items-start gap-2.5">
              <Avatar name={guest?.name ?? "Guest"} color={guest?.color ?? "#0f766e"} size={28} />
              <div className="min-w-0 flex-1">
                {quoteDraft && (
                  <div className="mb-2 flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent/10 px-2.5 py-1.5 text-[11.5px] text-ink-soft">
                    <span className="line-clamp-2 flex-1 italic">“{quoteDraft}”</span>
                    <button
                      type="button"
                      onClick={() => setQuoteDraft(null)}
                      title="Clear quoted text"
                      className="shrink-0 rounded p-0.5 text-muted hover:bg-surface hover:text-ink"
                    >
                      <Icon name="close" className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  rows={2}
                  maxLength={1200}
                  placeholder="Leave a comment as a collaborator…"
                  className="w-full resize-none rounded-xl border border-line bg-paper/70 px-3 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    variant="primary"
                    icon="comment"
                    disabled={commentBusy || !commentBody.trim()}
                    onClick={() => void addComment()}
                  >
                    {commentBusy && <Spinner />}
                    Post comment
                  </Button>
                </div>
              </div>
            </div>
          )}

          {comments.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-line bg-paper/50 px-4 py-5 text-center text-[13px] text-muted">
              No comments yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className={cn(
                    "rounded-xl border bg-paper/50 p-3",
                    comment.resolved ? "border-line-soft opacity-65" : "border-line",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Avatar name={comment.authorName} color={comment.authorColor} size={22} />
                    <span className="truncate text-[12.5px] font-semibold text-ink">
                      {comment.authorName}
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-muted">
                      {relativeTime(comment.createdAt)}
                    </span>
                  </div>
                  {comment.quote && (
                    <blockquote className="mt-2 rounded-r-lg border-l-2 border-accent/60 bg-surface px-2.5 py-1.5 text-[11.5px] italic text-muted">
                      “{comment.quote}”
                    </blockquote>
                  )}
                  <p className={cn("mt-1.5 text-[13px] text-ink-soft", comment.resolved && "line-through")}>
                    {comment.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-[12.5px] leading-relaxed text-muted">
            {editable
              ? "Your cursor is tracked anonymously — works in incognito windows too."
              : "This link is view-only. Ask the owner for a can-edit link if you need to change it."}
          </p>
          <span className="font-mono text-[10.5px] text-muted">
            {initials(guest?.name ?? "G")} · {linkCount} active link{linkCount === 1 ? "" : "s"}
          </span>
        </div>
      </main>

      {editable && selectionMenu && (
        <div
          className="animate-rise fixed z-[75] flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-shell-line bg-shell p-1 text-shell-ink shadow-lift"
          style={{ top: selectionMenu.top, left: selectionMenu.left }}
        >
          {(
            [
              { icon: "bold" as const, cmd: "bold", label: "Bold" },
              { icon: "italic" as const, cmd: "italic", label: "Italic" },
              { icon: "underline" as const, cmd: "underline", label: "Underline" },
              { icon: "strike" as const, cmd: "strikeThrough", label: "Strikethrough" },
            ]
          ).map((btn) => (
            <button
              key={btn.cmd}
              type="button"
              aria-label={btn.label}
              title={btn.label}
              onMouseDown={(event) => {
                event.preventDefault();
                exec(btn.cmd);
              }}
              className="grid h-7 w-7 place-items-center rounded-lg text-shell-ink/80 transition-colors hover:bg-shell-soft hover:text-shell-ink"
            >
              <Icon name={btn.icon} className="h-3.5 w-3.5" />
            </button>
          ))}
          <span className="mx-0.5 h-4 w-px bg-shell-line" />
          <button
            type="button"
            aria-label="Comment on selection"
            title="Quote & comment"
            onMouseDown={(event) => {
              event.preventDefault();
              const selectedText = window.getSelection()?.toString().trim().slice(0, 240) ?? "";
              setSelectionMenu(null);
              if (selectedText) setQuoteDraft(selectedText);
              commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="grid h-7 w-7 place-items-center rounded-lg text-shell-ink/90 transition-colors hover:bg-shell-soft hover:text-accent"
          >
            <Icon name="comment" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
