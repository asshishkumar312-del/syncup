"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { Avatar, AvatarStack, Button, Dropdown, MenuItem, Modal, Spinner } from "@/components/ui";
import { EditorToolbar, ToolHint } from "@/components/workspace/EditorToolbar";
import {
  CommentsPanel,
  HistoryPanel,
  SharePanel,
  type CommentItem,
  type RevisionItem,
  type ShareLinkItem,
} from "@/components/workspace/EditorPanels";
import {
  InThisDocumentCard,
  LiveCaretsOverlay,
  type LiveEditor,
} from "@/components/workspace/LivePresence";
import { useWorkspace } from "@/components/workspace/context";
import {
  COVER_PRESETS,
  DOC_ICONS,
  getCoverPreset,
  normalizeTag,
  parseTags,
  serializeTags,
} from "@/lib/covers";
import { cn, htmlToMarkdown, relativeTime, wordCount } from "@/lib/util";
import {
  getCaretTextOffset,
  getSelectionToolbarRect,
  handleChecklistClick,
  measureCaretPosition,
  tryMarkdownShortcut,
} from "@/lib/editorHelpers";
import { toast } from "@/lib/toast";

export type EditorBundle = {
  document: {
    id: string;
    title: string;
    content: string;
    folderId: string | null;
    cover?: string | null;
    icon?: string | null;
    tags?: string | null;
    starred: boolean;
    revision: number;
    updatedAt: string;
    createdAt: string;
    ownerId: string;
    updatedById: string | null;
    likeCount?: number;
    liked?: boolean;
  };
  path: Array<{ id: string; name: string }>;
  shareLinks: ShareLinkItem[];
  comments: CommentItem[];
  revisions: RevisionItem[];
};

type Editor = LiveEditor;
type Panel = "share" | "history" | "comments" | null;

type SlashCmd = {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  command: string;
  value?: string;
};

const SLASH_COMMANDS: SlashCmd[] = [
  { id: "h1", label: "Heading 1", hint: "Big section title", icon: "h1", command: "formatBlock", value: "<h1>" },
  { id: "h2", label: "Heading 2", hint: "Medium heading", icon: "h2", command: "formatBlock", value: "<h2>" },
  { id: "h3", label: "Heading 3", hint: "Sub-section", icon: "h3", command: "formatBlock", value: "<h3>" },
  { id: "task", label: "Checklist", hint: "Trackable task item", icon: "checklist", command: "task" },
  { id: "ul", label: "Bullet list", hint: "Unordered list", icon: "list", command: "insertUnorderedList" },
  { id: "ol", label: "Numbered list", hint: "Ordered steps", icon: "orderedList", command: "insertOrderedList" },
  { id: "quote", label: "Quote", hint: "Callout blockquote", icon: "quote", command: "formatBlock", value: "<blockquote>" },
  { id: "callout", label: "Callout card", hint: "Highlighted Craft-style note", icon: "info", command: "callout" },
  { id: "toggle", label: "Toggle block", hint: "Collapsible details section", icon: "chevronRight", command: "toggle" },
  { id: "table", label: "Table (3×3)", hint: "Structured grid", icon: "grid", command: "table" },
  { id: "code", label: "Code block", hint: "Monospace snippet", icon: "code", command: "formatBlock", value: "<pre>" },
  { id: "hr", label: "Divider", hint: "Horizontal rule", icon: "divider", command: "insertHorizontalRule" },
];

export function EditorView({ bundle }: { bundle: EditorBundle }) {
  const router = useRouter();
  const { data, refresh } = useWorkspace();
  const documentId = bundle.document.id;

  const bodyRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const cursorOffsetRef = useRef<number | null>(null);
  const pendingHtml = useRef<string | null>(null);
  const [htmlTick, setHtmlTick] = useState(0);

  const [title, setTitle] = useState(bundle.document.title);
  const [content, setContent] = useState(bundle.document.content);
  const [revision, setRevision] = useState(bundle.document.revision);
  const [savedAt, setSavedAt] = useState(bundle.document.updatedAt);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editors, setEditors] = useState<Editor[]>([]);
  const [typing, setTyping] = useState(false);
  const [conflict, setConflict] = useState<{ at: string; who: string | null } | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [links, setLinks] = useState<ShareLinkItem[]>(bundle.shareLinks);
  const [comments, setComments] = useState<CommentItem[]>(bundle.comments);
  const [revisions, setRevisions] = useState<RevisionItem[]>(bundle.revisions);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("https://");
  const [moveOpen, setMoveOpen] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(bundle.document.folderId);
  const [cover, setCover] = useState<string | null>(bundle.document.cover ?? null);
  const [icon, setIcon] = useState<string | null>(bundle.document.icon ?? null);
  const [tags, setTags] = useState<string[]>(() => parseTags(bundle.document.tags));
  const [tagInput, setTagInput] = useState("");
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState<string | null>(null);
  const [starred, setStarred] = useState(bundle.document.starred);
  const [likeCount, setLikeCount] = useState(bundle.document.likeCount ?? 0);
  const [liked, setLiked] = useState(Boolean(bundle.document.liked));
  const [pulse, setPulse] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [slashMenu, setSlashMenu] = useState<{ top: number; left: number } | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [selectionMenu, setSelectionMenu] = useState<{ top: number; left: number } | null>(null);
  const slashTarget = useRef<{ node: Text; offset: number } | null>(null);
  const railRef = useRef<HTMLElement>(null);

  function togglePanel(id: Exclude<Panel, null>) {
    const next = panel === id ? null : id;
    setPanel(next);
    if (next && window.innerWidth < 1280) {
      setTimeout(() => {
        railRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }

  const [initialHtml] = useState(bundle.document.content);
  const initialMarkup = useMemo(() => ({ __html: initialHtml }), [initialHtml]);
  const savedRange = useRef<Range | null>(null);

  const state = useRef({ title, content, revision, dirty, typing, folderId });
  useEffect(() => {
    state.current = { title, content, revision, dirty, typing, folderId };
  });

  /* ------------------------------------------------ apply remote html */
  useEffect(() => {
    if (pendingHtml.current === null) return;
    const el = bodyRef.current;
    if (!el) return;
    el.innerHTML = pendingHtml.current;
    pendingHtml.current = null;
  }, [htmlTick]);

  const applyHtml = useCallback((html: string) => {
    pendingHtml.current = html;
    setContent(html);
    setHtmlTick((tick) => tick + 1);
  }, []);

  const loadRevisions = useCallback(async () => {
    const response = await fetch(`/api/documents/${documentId}/revisions`);
    if (!response.ok) return;
    const payload = (await response.json()) as { revisions: RevisionItem[] };
    setRevisions(payload.revisions);
  }, [documentId]);

  /* ------------------------------------------------------- save logic */
  const save = useCallback(
    async (force: boolean, baseOverride?: number) => {
      const snapshot = state.current;
      setSaving(true);
      try {
        const response = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: snapshot.title,
            content: snapshot.content,
            baseRevision: baseOverride ?? snapshot.revision,
            snapshot: force,
          }),
        });
        if (!response.ok) {
          toast.danger("Save failed — retrying on your next keystroke.");
          return;
        }
        const payload = (await response.json()) as {
          document: { revision: number; title: string; updatedAt: string };
          conflict: boolean;
        };
        setRevision(payload.document.revision);
        setSavedAt(payload.document.updatedAt);
        // only clear the dirty flag when nothing new was typed mid-flight
        if (
          state.current.content === snapshot.content &&
          state.current.title === snapshot.title
        ) {
          setDirty(false);
        }
        if (payload.conflict) {
          setConflict({ at: payload.document.updatedAt, who: null });
        }
        if (force) {
          setPulse(true);
          setTimeout(() => setPulse(false), 1400);
          await loadRevisions();
        }
      } catch {
        toast.danger("Network hiccup — changes kept locally.");
      } finally {
        setSaving(false);
      }
    },
    [documentId, loadRevisions],
  );

  /* ------------------------------------------------------ autosave */
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => void save(false), 450);
    return () => clearTimeout(timer);
  }, [dirty, content, title, save]);

  /* immediate typing signal when user starts typing */
  useEffect(() => {
    if (!typing) return;
    void fetch(`/api/documents/${documentId}/presence`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        isTyping: true,
        cursorOffset: cursorOffsetRef.current ?? undefined,
      }),
    }).catch(() => {});
  }, [typing, documentId]);

  /* ------------------------------------------------------ presence + remote poll */

  const pullRemote = useCallback(async () => {
    const response = await fetch(`/api/documents/${documentId}`);
    if (!response.ok) return;
    const payload = (await response.json()) as EditorBundle;
    applyHtml(payload.document.content);
    setTitle(payload.document.title);
    setCover(payload.document.cover ?? null);
    setIcon(payload.document.icon ?? null);
    setTags(parseTags(payload.document.tags));
    setRevision(payload.document.revision);
    setSavedAt(payload.document.updatedAt);
    setDirty(false);
    setComments(payload.comments);
    setLinks(payload.shareLinks);
    setRevisions(payload.revisions);
    if (typeof payload.document.likeCount === "number") setLikeCount(payload.document.likeCount);
    if (typeof payload.document.liked === "boolean") setLiked(payload.document.liked);
  }, [documentId, applyHtml]);

  useEffect(() => {
    let alive = true;

    const tick = async () => {
      try {
        const response = await fetch(`/api/documents/${documentId}/presence`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            isTyping: state.current.typing,
            cursorOffset: cursorOffsetRef.current ?? undefined,
          }),
        });
        if (!response.ok || !alive) return;
        const payload = (await response.json()) as {
          editors: Editor[];
          document: { revision: number; title: string; updatedAt: string; updatedById: string | null };
        };
        setEditors(payload.editors);
        if (payload.document.revision > state.current.revision) {
          const who =
            payload.editors.find((editor) => editor.id === payload.document.updatedById)?.name ??
            null;
          if (!state.current.dirty) {
            await pullRemote();
            setPulse(true);
            setTimeout(() => setPulse(false), 1200);
          } else {
            setConflict({ at: payload.document.updatedAt, who });
          }
        }
      } catch {
        /* offline — presence retries on the next tick */
      }
    };

    void tick();
    const interval = setInterval(() => void tick(), 1000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [documentId, pullRemote]);

  /* ------------------------------------------------------ editor plumbing */
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateLocalCaret = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    const offset = getCaretTextOffset(el);
    if (offset !== null) cursorOffsetRef.current = offset;
  }, []);

  const syncFromDom = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    updateLocalCaret();
    setContent(el.innerHTML);
    setDirty(true);
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 1300);

    const sel = window.getSelection();
    if (sel && sel.isCollapsed && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const node = sel.anchorNode;
      const offset = sel.anchorOffset;
      if (node && node.nodeType === Node.TEXT_NODE && offset > 0) {
        const text = node.textContent ?? "";
        const before = text.slice(0, offset);
        if (before === "/" || /\s\/$/.test(before)) {
          const rect = sel.getRangeAt(0).getBoundingClientRect();
          const fallback = el.getBoundingClientRect();
          const top = (rect.height > 0 ? rect.bottom : fallback.top + 32) + 8;
          const left = Math.min(
            Math.max(12, rect.height > 0 ? rect.left : fallback.left),
            window.innerWidth - 260,
          );
          slashTarget.current = { node: node as Text, offset };
          setSlashIndex(0);
          setSlashMenu({ top, left });
          return;
        }
      }
    }
    slashTarget.current = null;
    setSlashMenu(null);
  }, [updateLocalCaret]);

  function exec(command: string, value?: string) {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    if (command === "task") {
      document.execCommand("insertHTML", false, "<p class=\"task\">☐&nbsp;&nbsp;</p>");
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

  async function updateMeta(patch: {
    cover?: string | null;
    icon?: string | null;
    tags?: string | null;
  }) {
    if (patch.cover !== undefined) setCover(patch.cover);
    if (patch.icon !== undefined) setIcon(patch.icon);
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (response.ok) {
      const payload = (await response.json()) as {
        document?: { revision?: number; updatedAt?: string };
      };
      if (typeof payload.document?.revision === "number") {
        setRevision(payload.document.revision);
      }
      if (payload.document?.updatedAt) {
        setSavedAt(payload.document.updatedAt);
      }
      await refresh();
    } else {
      toast.danger("Could not save page styling.");
    }
  }

  function addTag(raw: string) {
    const pieces = raw
      .split(",")
      .map((part) => normalizeTag(part))
      .filter(Boolean);
    if (pieces.length === 0) {
      if (raw.trim()) toast.show("Tags use letters, numbers, spaces, or dashes.");
      setTagInput("");
      return;
    }
    const next = Array.from(new Set([...tags, ...pieces])).slice(0, 6);
    setTags(next);
    setTagInput("");
    void updateMeta({ tags: serializeTags(next) });
  }

  function removeTag(tag: string) {
    const next = tags.filter((t) => t !== tag);
    setTags(next);
    void updateMeta({ tags: serializeTags(next) });
  }

  function applySlashCommand(item: SlashCmd) {
    const target = slashTarget.current;
    if (target && target.node.isConnected) {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        const start = Math.max(0, target.offset - 1);
        range.setStart(target.node, start);
        range.setEnd(target.node, target.offset);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand("delete");
      }
    }
    slashTarget.current = null;
    setSlashMenu(null);
    exec(item.command, item.value);
  }

  function exportMarkdown() {
    const md = htmlToMarkdown(state.current.title, state.current.content);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (state.current.title || "document")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    a.href = url;
    a.download = `${slug || "document"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported as Markdown.");
  }

  function openLinkPrompt() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && bodyRef.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRange.current = null;
    }
    setLinkOpen((value) => !value);
  }

  function submitLink() {
    const url = linkDraft.trim();
    if (!url || url === "https://") {
      setLinkOpen(false);
      return;
    }
    const el = bodyRef.current;
    if (el && savedRange.current) {
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRange.current);
      }
    }
    exec("createLink", url);
    savedRange.current = null;
    setLinkOpen(false);
    setLinkDraft("https://");
  }

  /* ------------------------------------------------------ keyboard */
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

  /* ------------------------------------------------------ doc ops */
  async function toggleLike() {
    const response = await fetch(`/api/documents/${documentId}/like`, { method: "POST" });
    if (!response.ok) return;
    const payload = (await response.json()) as { likeCount: number; liked: boolean };
    setLikeCount(payload.likeCount);
    setLiked(payload.liked);
    await refresh();
  }

  async function patchDoc(body: Record<string, unknown>, message?: string) {
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      toast.danger("Update failed.");
      return false;
    }
    if (message) toast.success(message);
    await refresh();
    return true;
  }

  async function removeDoc() {
    if (!window.confirm(`Delete “${state.current.title}”? This also removes its history and comments.`)) {
      return;
    }
    const response = await fetch(`/api/documents/${documentId}`, { method: "DELETE" });
    if (!response.ok) {
      toast.danger("Delete failed.");
      return;
    }
    toast.success("Document deleted.");
    await refresh();
    router.push("/app");
  }

  const outline = useMemo(() => {
    const matches = Array.from(content.matchAll(/<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi));
    return matches.slice(0, 14).map((match, index) => ({
      id: `h-${index}`,
      level: Number(match[1][1]),
      text: match[2].replace(/<[^>]*>/g, "").trim(),
    }));
  }, [content]);

  function jumpToHeading(id: string) {
    const index = Number(id.replace("h-", ""));
    const el = bodyRef.current?.querySelectorAll("h1,h2,h3")[index];
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const words = wordCount(content);
  const readMins = Math.max(1, Math.ceil(words / 200));
  const folderName = data.flatFolders.find((folder) => folder.id === folderId)?.name;
  const path = useMemo(() => {
    const chain: Array<{ id: string; name: string }> = [];
    let cursor = folderId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const found = data.flatFolders.find((item) => item.id === cursor);
      if (!found) break;
      chain.unshift({ id: found.id, name: found.name });
      cursor = found.parentId;
    }
    return chain.length > 0 || !folderId ? chain : bundle.path;
  }, [folderId, data.flatFolders, bundle.path]);
  const others = editors.filter((editor) => editor.id !== data.user.id);
  const commentCount = comments.filter((comment) => !comment.resolved).length;

  const PANEL_META: Array<{ id: Exclude<Panel, null>; label: string; icon: IconName; badge?: number }> = [
    { id: "share", label: "Share", icon: "link", badge: links.length },
    { id: "history", label: "History", icon: "history", badge: revisions.length },
    { id: "comments", label: "Comments", icon: "comment", badge: commentCount },
  ];

  return (
    <div
      className={cn(
        "flex min-h-[calc(100vh-3.5rem)] flex-col",
        focusMode && "fixed inset-0 z-50 min-h-screen overflow-y-auto bg-paper",
      )}
    >
      {/* ------------------------------------------------ document header */}
      <div
        className={cn(
          "sticky z-30 border-b border-line/80 bg-paper/88 backdrop-blur-xl",
          focusMode ? "top-0" : "top-14",
        )}
      >
        <div className="mx-auto flex max-w-[92rem] flex-wrap items-center gap-2 px-4 pt-3 sm:px-6">
          <Link
            href={folderId ? `/app/f/${folderId}` : "/app"}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft shadow-xs transition-colors hover:border-accent/40 hover:text-accent-deep"
            aria-label="Back"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
          </Link>

          <nav className="order-last flex w-full min-w-0 items-center gap-1 font-mono text-[11px] text-muted sm:order-none sm:w-auto sm:flex-1">
            <Link href="/app" className="shrink-0 transition-colors hover:text-ink">
              workspace
            </Link>
            {path.map((crumb) => (
              <span key={crumb.id} className="flex min-w-0 items-center gap-1">
                <Icon name="chevronRight" className="h-3 w-3 shrink-0" />
                <Link
                  href={`/app/f/${crumb.id}`}
                  className="truncate transition-colors hover:text-ink"
                >
                  {crumb.name}
                </Link>
              </span>
            ))}
            <Icon name="chevronRight" className="h-3 w-3 shrink-0" />
            <span className="truncate text-ink-soft">{title}</span>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:ml-0">
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[10.5px] sm:inline-flex",
                saving || dirty
                  ? "border-ember/30 bg-ember-soft text-ember"
                  : "border-accent/25 bg-accent-soft text-accent-deep",
              )}
            >
              {saving || dirty ? (
                <>
                  <Spinner className="h-2.5 w-2.5" /> saving
                </>
              ) : (
                <>
                  <Icon name={pulse ? "check" : "check"} className="h-2.5 w-2.5" />
                  saved {relativeTime(savedAt)}
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              title={focusMode ? "Exit focus mode" : "Focus mode"}
              aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
              className={cn(
                "grid h-8 w-8 place-items-center rounded-lg border transition-colors",
                focusMode
                  ? "border-accent/40 bg-accent-soft text-accent-deep"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              <Icon name={focusMode ? "minimize" : "maximize"} className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => void toggleLike()}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[12px] font-semibold transition-colors",
                liked
                  ? "border-danger/35 bg-danger/10 text-danger"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
              aria-label={liked ? "Unlike document" : "Like document"}
              title={liked ? "Liked" : "Like document"}
            >
              <Icon name="heart" className={cn("h-3.5 w-3.5", liked && "fill-current")} />
              {likeCount > 0 && <span className="font-mono text-[10.5px]">{likeCount}</span>}
            </button>

            <button
              type="button"
              onClick={async () => {
                const next = !starred;
                if (await patchDoc({ starred: next }, next ? "Starred." : "Star removed.")) {
                  setStarred(next);
                }
              }}
              className={cn(
                "grid h-8 w-8 place-items-center rounded-lg border transition-colors",
                starred
                  ? "border-ember/30 bg-ember-soft text-ember"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
              aria-label={starred ? "Remove star" : "Star document"}
            >
              <Icon name="star" className={cn("h-4 w-4", starred && "fill-current")} />
            </button>

            {others.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1">
                <AvatarStack people={others} size={22} max={3} />
                {others.some((editor) => editor.isTyping) ? (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-ember">
                    <span className="max-w-[5.5rem] truncate">
                      {others.find((editor) => editor.isTyping)?.name.split(" ")[0]}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" />
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" style={{ animationDelay: "0.18s" }} />
                      <span className="typing-dot h-1 w-1 rounded-full bg-ember" style={{ animationDelay: "0.36s" }} />
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-muted">{others.length} here</span>
                )}
              </div>
            )}

            {PANEL_META.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => togglePanel(item.id)}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[12.5px] font-semibold transition-colors sm:px-2.5",
                  panel === item.id
                    ? "border-accent/40 bg-accent-soft text-accent-deep"
                    : "border-line bg-surface text-ink-soft hover:text-ink",
                )}
              >
                <Icon name={item.icon} className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="rounded-full bg-paper-deep px-1.5 font-mono text-[10px] text-muted">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}

            <Dropdown
              width="w-60"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-label="Document options"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink"
                >
                  <Icon name="more" className="h-4 w-4" />
                </button>
              )}
            >
              {(close) => (
                <>
                  <MenuItem
                    icon="folder"
                    onClick={() => {
                      close();
                      setMoveOpen(true);
                    }}
                  >
                    Move to folder…
                  </MenuItem>
                  <MenuItem
                    icon="link"
                    onClick={() => {
                      close();
                      setPanel("share");
                    }}
                  >
                    Share this document
                  </MenuItem>
                  <MenuItem
                    icon="download"
                    onClick={() => {
                      close();
                      exportMarkdown();
                    }}
                  >
                    Export Markdown (.md)
                  </MenuItem>
                  <MenuItem
                    icon="printer"
                    onClick={() => {
                      close();
                      window.print();
                    }}
                  >
                    Print / Save PDF
                  </MenuItem>
                  <MenuItem
                    icon="doc"
                    onClick={async () => {
                      close();
                      const response = await fetch("/api/documents", {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({
                          title: `${state.current.title} (copy)`,
                          folderId,
                          cover,
                          icon,
                          tags: serializeTags(tags),
                          content: state.current.content,
                        }),
                      });
                      if (!response.ok) {
                        toast.danger("Could not duplicate.");
                        return;
                      }
                      const payload = (await response.json()) as { document: { id: string } };
                      toast.success("Duplicated.");
                      router.push(`/app/d/${payload.document.id}`);
                    }}
                  >
                    Duplicate document
                  </MenuItem>
                  <MenuItem
                    icon="trash"
                    tone="danger"
                    onClick={() => {
                      close();
                      void removeDoc();
                    }}
                  >
                    Delete document
                  </MenuItem>
                </>
              )}
            </Dropdown>
          </div>
        </div>

        {/* title + meta */}
        <div className="mx-auto max-w-[92rem] px-4 pb-3 pt-2 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              title="Customize cover, icon & tags"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-[18px] transition-colors hover:border-accent/50"
            >
              {icon ?? <Icon name="sparkle" className="h-4 w-4 text-muted" />}
            </button>
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setDirty(true);
              }}
              onBlur={() => dirty && void save(false)}
              className="min-w-0 flex-1 bg-transparent font-display text-[clamp(1.6rem,3vw,2.3rem)] font-bold leading-tight tracking-tight text-ink outline-none placeholder:text-muted/50"
              placeholder="Untitled document"
              aria-label="Document title"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] text-muted">
            <span className="inline-flex items-center gap-1">
              <Icon name="folder" className="h-3 w-3" />
              {folderName ?? "root"}
            </span>
            <span>{words} words</span>
            <span>rev {revision}</span>
            <span>created {relativeTime(bundle.document.createdAt)}</span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-ink-soft"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="text-muted hover:text-ink"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-line px-2 py-0.5 text-[10px] text-muted transition-colors hover:border-accent/50 hover:text-ink"
            >
              {customizeOpen ? "Done styling" : "+ Cover & tags"}
            </button>
            {others.length > 0 && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  others.some((editor) => editor.isTyping) ? "text-ember" : "text-accent-deep",
                )}
              >
                <span
                  className={cn(
                    "live-dot h-1.5 w-1.5 rounded-full",
                    others.some((editor) => editor.isTyping) ? "bg-ember" : "bg-accent",
                  )}
                />
                {others.some((editor) => editor.isTyping)
                  ? `${others
                      .filter((editor) => editor.isTyping)
                      .map((editor) => editor.name)
                      .join(", ")} typing…`
                  : `${others.map((editor) => editor.name).join(", ")} active`}
              </span>
            )}
          </div>
        </div>

        <EditorToolbar onCommand={exec} onLink={openLinkPrompt} />

        {linkOpen && (
          <div className="animate-fade flex flex-wrap items-center gap-2 border-b border-line bg-accent-soft/40 px-4 py-2 sm:px-6">
            <Icon name="inlineLink" className="h-4 w-4 text-accent-deep" />
            <input
              autoFocus
              value={linkDraft}
              onChange={(event) => setLinkDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  submitLink();
                }
                if (event.key === "Escape") setLinkOpen(false);
              }}
              placeholder="https://…"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[12px] text-ink outline-none focus:border-accent"
            />
            <Button variant="primary" onClick={submitLink} className="px-3 py-1.5 text-[12.5px]">
              Apply
            </Button>
            <Button variant="ghost" onClick={() => setLinkOpen(false)} className="px-2 py-1.5 text-[12.5px]">
              Cancel
            </Button>
          </div>
        )}
      </div>

      {/* ------------------------------------------------ conflict banner */}
      {conflict && (
        <div className="animate-rise border-b border-ember/25 bg-ember-soft">
          <div className="mx-auto flex max-w-[92rem] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
            <Icon name="bolt" className="h-4 w-4 shrink-0 text-ember" />
            <p className="min-w-0 flex-1 text-[13px] text-ink">
              <strong className="font-semibold">
                {conflict.who ?? "Another editor"} saved while you were typing
              </strong>{" "}
              <span className="text-ink-soft">
                ({relativeTime(conflict.at)}). Your unsaved text is still here.
              </span>
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setConflict(null);
                  void pullRemote();
                }}
                className="px-3 py-1.5 text-[12.5px]"
              >
                Load theirs
              </Button>
              <Button
                variant="dark"
                onClick={() => {
                  setConflict(null);
                  void save(true, revision + 1);
                }}
                className="px-3 py-1.5 text-[12.5px]"
              >
                Keep mine
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ body + rail */}
      <div className="bg-dot-paper flex-1">
        <div
          className={cn(
            "mx-auto flex w-full flex-col gap-6 px-4 py-7 sm:px-6 xl:flex-row",
            focusMode ? "max-w-4xl" : "max-w-[92rem]",
          )}
        >
          <main className="min-w-0 flex-1">
            {customizeOpen && (
              <div className="animate-fade mb-4 space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-12 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Cover
                  </span>
                  <button
                    type="button"
                    onClick={() => void updateMeta({ cover: null })}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      !cover ? "border-accent bg-accent-soft text-accent-deep" : "border-line text-muted hover:text-ink",
                    )}
                  >
                    None
                  </button>
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void updateMeta({ cover: preset.id })}
                      title={preset.label}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all",
                        cover === preset.id
                          ? "border-accent ring-2 ring-accent/20 text-ink"
                          : "border-line text-muted hover:text-ink",
                      )}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-black/10"
                        style={{ background: preset.swatch }}
                      />
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="w-12 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Icon
                  </span>
                  <button
                    type="button"
                    onClick={() => void updateMeta({ icon: null })}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-[11px] font-medium",
                      !icon ? "border-accent bg-accent-soft text-accent-deep" : "border-line text-muted hover:text-ink",
                    )}
                  >
                    None
                  </button>
                  {DOC_ICONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => void updateMeta({ icon: emoji })}
                      className={cn(
                        "grid h-7 w-7 place-items-center rounded-lg border text-[15px] transition-transform hover:scale-110",
                        icon === emoji ? "border-accent bg-accent-soft" : "border-line bg-paper/50",
                      )}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    addTag(tagInput);
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <span className="w-12 font-mono text-[10px] uppercase tracking-wider text-muted">
                    Tags
                  </span>
                  <input
                    value={tagInput}
                    onChange={(event) => {
                      const val = event.target.value;
                      if (val.endsWith(",")) {
                        addTag(val.slice(0, -1));
                      } else {
                        setTagInput(val);
                      }
                    }}
                    placeholder="Add tag (letters, numbers, spaces or comma)…"
                    maxLength={24}
                    className="h-7 min-w-[14rem] flex-1 rounded-lg border border-line bg-paper px-2.5 text-[12px] text-ink outline-none focus:border-accent sm:flex-initial"
                  />
                  <Button type="submit" variant="outline" className="h-7 px-2.5 py-0 text-[11.5px]">
                    Add tag
                  </Button>
                </form>
              </div>
            )}

            <div
              ref={paperRef}
              className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-lift ring-1 ring-black/[0.025]"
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
                    className="relative h-28 w-full border-b border-line/40 sm:h-36"
                    style={{ background: preset.gradient }}
                  >
                    {icon && (
                      <div className="absolute -bottom-5 left-6 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-surface text-2xl shadow-card sm:left-14">
                        {icon}
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className={cn("h-0.5 w-full transition-opacity", saving || dirty ? "sync-bar opacity-100" : "bg-transparent opacity-0")} />
              <div className={cn("mx-auto max-w-3xl px-5 py-6 sm:px-14 sm:py-12", cover && icon && "pt-8 sm:pt-12")}>
              <div
                ref={bodyRef}
                className="doc-body"
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label="Document body"
                data-placeholder="Start writing — type / for blocks or # for headings…"
                onInput={() => {
                  const el = bodyRef.current;
                  if (el && tryMarkdownShortcut(el, exec)) return;
                  syncFromDom();
                }}
                onClick={(event) => handleChecklistClick(event, syncFromDom)}
                onMouseUp={() => {
                  const el = bodyRef.current;
                  updateLocalCaret();
                  if (el) setSelectionMenu(getSelectionToolbarRect(el));
                }}
                onKeyUp={() => {
                  const el = bodyRef.current;
                  updateLocalCaret();
                  if (el) setSelectionMenu(getSelectionToolbarRect(el));
                }}
                onKeyDown={(event) => {
                  if (slashMenu) {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setSlashIndex((i) => (i + 1) % SLASH_COMMANDS.length);
                      return;
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setSlashIndex((i) => (i - 1 + SLASH_COMMANDS.length) % SLASH_COMMANDS.length);
                      return;
                    }
                    if (event.key === "Enter") {
                      event.preventDefault();
                      applySlashCommand(SLASH_COMMANDS[slashIndex]);
                      return;
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setSlashMenu(null);
                      return;
                    }
                  }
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
                    return;
                  }
                  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
                    const sel = window.getSelection();
                    if (sel && !sel.isCollapsed && sel.toString().trim()) {
                      event.preventDefault();
                      event.stopPropagation();
                      setSelectionMenu(null);
                      openLinkPrompt();
                    }
                  }
                }}
                onBlur={() => {
                  setTimeout(() => {
                    setSlashMenu(null);
                    setSelectionMenu(null);
                  }, 150);
                  if (dirty) void save(false);
                }}
                onPaste={(event) => {
                  event.preventDefault();
                  const text = event.clipboardData.getData("text/plain");
                  document.execCommand("insertText", false, text);
                }}
                dangerouslySetInnerHTML={initialMarkup}
              />
            </div>
            <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft bg-paper/60 px-5 py-3 font-mono text-[10.5px] text-muted sm:px-14">
              <span>{words} words</span>
              <span>~{readMins} min read</span>
              <span>{content.replace(/<[^>]*>/g, " ").trim().length} characters</span>
              <span className="inline-flex items-center gap-1">
                <Icon name="history" className="h-3 w-3" />
                {revisions.length} versions
              </span>
              <ToolHint className="ml-auto hidden sm:block" />
            </footer>
          </div>

          <p className="mt-3 px-1 text-[12px] leading-relaxed text-muted">
            Saves land in <span className="font-mono text-[11px]">documents</span> immediately; a
            snapshot is written to <span className="font-mono text-[11px]">revisions</span> at most
            once every twenty seconds, plus on rename and ⌘S.
          </p>
        </main>

        {/* ---------------------------------------------- right rail */}
        {!focusMode && (
        <aside
          ref={railRef}
          className={cn(
            "shrink-0 transition-all duration-200",
            panel ? "w-full xl:w-[22rem]" : "w-full xl:w-[16.5rem]",
          )}
        >
          <div className="xl:sticky xl:top-[13.5rem] xl:max-h-[calc(100vh-15rem)] xl:overflow-y-auto">
            <InThisDocumentCard editors={others} selfName={data.user.name} selfColor={data.user.color} />
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[14.5px] font-semibold text-ink">
                  {panel === "share"
                    ? "Share"
                    : panel === "history"
                      ? "Version history"
                      : panel === "comments"
                        ? "Comments"
                        : "Outline"}
                </h2>
                {panel && (
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className="text-muted transition-colors hover:text-ink"
                    aria-label="Close panel"
                  >
                    <Icon name="close" className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-3">
                {panel === "share" && (
                  <SharePanel
                    resourceId={documentId}
                    resourceType="document"
                    links={links}
                    onChanged={async () => {
                      await pullRemote();
                      await refresh();
                    }}
                  />
                )}

                {panel === "history" && (
                  <HistoryPanel
                    documentId={documentId}
                    revisions={revisions}
                    currentContent={content}
                    onRestored={async (payload) => {
                      applyHtml(payload.content);
                      setTitle(payload.title);
                      setRevision(payload.revision);
                      setDirty(false);
                      await loadRevisions();
                      await refresh();
                    }}
                  />
                )}

                {panel === "comments" && (
                  <CommentsPanel
                    documentId={documentId}
                    comments={comments}
                    currentUserName={data.user.name}
                    quoteDraft={quoteDraft}
                    onClearQuote={() => setQuoteDraft(null)}
                    onChanged={async () => {
                      const response = await fetch(`/api/documents/${documentId}/comments`);
                      if (response.ok) {
                        const payload = (await response.json()) as { comments: CommentItem[] };
                        setComments(payload.comments);
                      }
                    }}
                  />
                )}

                {!panel && (
                  <div className="space-y-4">
                    {outline.length === 0 ? (
                      <p className="text-[12.5px] leading-relaxed text-muted">
                        Headings you add appear here as a jump list.
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {outline.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => jumpToHeading(item.id)}
                              className={cn(
                                "block w-full truncate rounded-md py-1 text-left text-[12.5px] transition-colors hover:text-accent-deep",
                                item.level === 1
                                  ? "pl-0 font-semibold text-ink"
                                  : item.level === 2
                                    ? "pl-2.5 text-ink-soft"
                                    : "pl-5 text-muted",
                              )}
                            >
                              {item.text || "Untitled heading"}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="border-t border-line-soft pt-3">
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                        presence
                      </p>
                      <ul className="mt-2 space-y-2">
                        <li className="flex items-center gap-2">
                          <Avatar name={data.user.name} color={data.user.color} size={22} />
                          <span className="truncate text-[12px] font-medium text-ink">
                            {data.user.name} <span className="text-muted">(you)</span>
                          </span>
                        </li>
                        {others.map((editor) => (
                          <li key={editor.id} className="flex items-center gap-2">
                            <Avatar name={editor.name} color={editor.color} size={22} />
                            <span className="truncate text-[12px] text-ink-soft">{editor.name}</span>
                            <span
                              className={cn(
                                "ml-auto font-mono text-[9.5px]",
                                editor.isTyping ? "text-ember" : "text-muted",
                              )}
                            >
                              {editor.isTyping ? "typing" : "here"}
                            </span>
                          </li>
                        ))}
                        {others.length === 0 && (
                          <li className="text-[12px] leading-relaxed text-muted">
                            No one else is here. Open this document in a second tab or hand out a
                            link.
                          </li>
                        )}
                      </ul>
                    </div>

                    <div className="flex flex-col gap-1.5 border-t border-line-soft pt-3">
                      {PANEL_META.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setPanel(item.id)}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
                        >
                          <Icon name={item.icon} className="h-3.5 w-3.5" />
                          {item.label}
                          {typeof item.badge === "number" && item.badge > 0 && (
                            <span className="ml-auto rounded-full bg-paper-deep px-1.5 font-mono text-[10px] text-muted">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>
        )}
      </div>
      </div>

      {selectionMenu && (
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
            aria-label="Insert link"
            title="Insert link (⌘K)"
            onMouseDown={(event) => {
              event.preventDefault();
              setSelectionMenu(null);
              openLinkPrompt();
            }}
            className="grid h-7 w-7 place-items-center rounded-lg text-accent transition-colors hover:bg-shell-soft"
          >
            <Icon name="inlineLink" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Comment on selection"
            title="Quote & comment"
            onMouseDown={(event) => {
              event.preventDefault();
              const selectedText = window.getSelection()?.toString().trim().slice(0, 240) ?? "";
              setSelectionMenu(null);
              if (selectedText) setQuoteDraft(selectedText);
              setPanel("comments");
              if (window.innerWidth < 1280) {
                setTimeout(() => {
                  railRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 60);
              }
            }}
            className="grid h-7 w-7 place-items-center rounded-lg text-shell-ink/90 transition-colors hover:bg-shell-soft hover:text-accent"
          >
            <Icon name="comment" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {slashMenu && (
        <div
          className="animate-rise fixed z-[75] w-64 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-lift"
          style={{ top: slashMenu.top, left: slashMenu.left }}
          role="listbox"
          aria-label="Insert block"
        >
          <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted">
            Insert block
          </p>
          {SLASH_COMMANDS.map((cmd, idx) => (
            <button
              key={cmd.id}
              type="button"
              onMouseDown={(event) => {
                event.preventDefault();
                applySlashCommand(cmd);
              }}
              onMouseEnter={() => setSlashIndex(idx)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                idx === slashIndex
                  ? "bg-accent-soft text-accent-deep"
                  : "text-ink-soft hover:bg-paper hover:text-ink",
              )}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-paper">
                <Icon name={cmd.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold">{cmd.label}</span>
                <span className="block truncate text-[10.5px] text-muted">{cmd.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* ------------------------------------------------ move dialog */}
      <Modal
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Move document"
        subtitle="Pick a destination folder — the document keeps its history and links."
      >
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={async () => {
              if (await patchDoc({ folderId: null }, "Moved to root.")) {
                setFolderId(null);
                setMoveOpen(false);
              }
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-left text-[13.5px] font-medium text-ink transition-colors hover:border-accent/40"
          >
            <Icon name="rows" className="h-4 w-4 text-muted" />
            Root — no folder
          </button>
          {data.flatFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={async () => {
                if (await patchDoc({ folderId: folder.id }, `Moved to ${folder.name}.`)) {
                  setFolderId(folder.id);
                  setMoveOpen(false);
                }
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl border bg-surface px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors",
                folderId === folder.id
                  ? "border-accent/50 text-accent-deep"
                  : "border-line text-ink hover:border-accent/40",
              )}
            >
              <Icon name="folder" className="h-4 w-4 text-accent" />
              {folder.name}
              <span className="ml-auto font-mono text-[10px] text-muted">{folder.docCount} docs</span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}


