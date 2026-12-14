"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarStack, Button, Spinner, Toaster } from "@/components/ui";
import { EditorToolbar } from "@/components/workspace/EditorToolbar";
import { AVATAR_COLORS, cn, colorForName, initials, relativeTime, wordCount } from "@/lib/util";
import { getSelectionToolbarRect, handleChecklistClick, tryMarkdownShortcut } from "@/lib/editorHelpers";
import { toast } from "@/lib/toast";

const GUEST_KEY = "syncspace_guest";

type Guest = { id: string; name: string; color: string };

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
    /* fall through */
  }
  const guest: Guest = {
    id: crypto.randomUUID(),
    name: "Guest editor",
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
  };
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(guest));
  } catch {
    /* storage blocked — in-memory identity still works */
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
  linkCount,
}: {
  token: string;
  permission: "view" | "edit";
  sharedBy: string;
  views: number;
  folderName: string | null;
  document: { id: string; title: string; content: string; revision: number; updatedAt: string; createdAt: string };
  linkCount: number;
}) {
  const editable = permission === "edit";
  const bodyRef = useRef<HTMLDivElement>(null);
  const pendingHtml = useRef<string | null>(null);
  const [htmlTick, setHtmlTick] = useState(0);

  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  const [revision, setRevision] = useState(doc.revision);
  const [savedAt, setSavedAt] = useState(doc.updatedAt);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [editors, setEditors] = useState<Array<{ id: string; name: string; color: string; isTyping: boolean }>>([]);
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
    if (!typing || !editable) return;
    void fetch(`/api/public/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guestId: guest?.id,
        guestName: guest?.name,
        guestColor: guest?.color,
        isTyping: true,
      }),
    }).catch(() => {});
  }, [typing, editable, token, guest?.id, guest?.name, guest?.color]);

  /* presence + remote changes */
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const response = await fetch(`/api/public/${token}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            guestId: guest?.id,
            guestName: guest?.name,
            guestColor: guest?.color,
            isTyping: state.current.typing,
          }),
        });
        if (!response.ok || !alive) return;
        const payload = (await response.json()) as {
          editors: Array<{ id: string; name: string; color: string; isTyping: boolean }>;
          document: { revision: number };
        };
        setEditors(payload.editors);
        if (payload.document.revision > state.current.revision) {
          if (!state.current.dirty) {
            const full = await fetch(`/api/public/${token}`);
            if (full.ok) {
              const data = (await full.json()) as {
                document: { content: string; title: string; revision: number; updatedAt: string };
              };
              applyHtml(data.document.content);
              setTitle(data.document.title);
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
  }, [token, guest?.id, guest?.name, guest?.color, applyHtml]);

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
  const syncFromDom = useCallback(() => {
    if (!bodyRef.current) return;
    setContent(bodyRef.current.innerHTML);
    setDirty(true);
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 1300);
  }, []);

  function exec(command: string, value?: string) {
    if (!editable) return;
    bodyRef.current?.focus();
    if (command === "task") {
      document.execCommand("insertHTML", false, '<p class="task">☐&nbsp;&nbsp;</p>');
      syncFromDom();
      return;
    }
    document.execCommand("styleWithCSS", false, "false");
    document.execCommand(command, false, value);
    syncFromDom();
  }

  function commitName() {
    const trimmed = nameDraft.trim().slice(0, 40) || "Guest editor";
    const next: Guest = { id: guest?.id ?? crypto.randomUUID(), name: trimmed, color: guest?.color ?? colorForName(trimmed) };
    setGuest(next);
    setNameDraft(trimmed);
    try {
      window.localStorage.setItem(GUEST_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    toast.success(`You are now editing as ${trimmed}.`);
  }

  const words = wordCount(content);
  const others = editors.filter((editor) => editor.id !== guest?.id);

  return (
    <div className="bg-dot-paper min-h-screen bg-paper">
      <Toaster />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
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

        {editable && <EditorToolbar onCommand={exec} onLink={() => toast.show("Links can be inserted with ⌘K in a future release.")} />}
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

        {editable ? (
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setDirty(true);
            }}
            className="mt-2 w-full bg-transparent font-display text-[clamp(1.7rem,4vw,2.6rem)] font-bold leading-tight tracking-tight text-ink outline-none"
            aria-label="Document title"
          />
        ) : (
          <h1 className="mt-2 font-display text-[clamp(1.7rem,4vw,2.6rem)] font-bold leading-tight tracking-tight text-ink">
            {title}
          </h1>
        )}

        <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-surface shadow-lift ring-1 ring-black/[0.025]">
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
                    if (el) setSelectionMenu(getSelectionToolbarRect(el));
                  }
                : undefined
            }
            onKeyUp={
              editable
                ? () => {
                    const el = bodyRef.current;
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-[12.5px] leading-relaxed text-muted">
            {editable
              ? "Your cursor is tracked anonymously — the owner sees your name in the version history whenever a snapshot is written."
              : "This link is view-only. Ask the owner for a can-edit link if you need to change it."}
          </p>
          <span className="font-mono text-[10.5px] text-muted">
            {initials(guest?.name ?? "G")} · {linkCount} active link{linkCount === 1 ? "" : "s"} in this
            workspace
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
        </div>
      )}
    </div>
  );
}
