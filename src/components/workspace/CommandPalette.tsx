"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { toggleTheme } from "@/components/ThemeToggle";
import { useWorkspace } from "@/components/workspace/context";
import { cn, docGlyph, folderIcon, relativeTime } from "@/lib/util";

type PaletteItem = {
  id: string;
  group: "Actions" | "Documents" | "Folders";
  title: string;
  subtitle?: string;
  icon: IconName;
  glyph?: string;
  run: () => void;
};

export function CommandPalette({
  open,
  onClose,
  onNewDocument,
  onNewFolder,
}: {
  open: boolean;
  onClose: () => void;
  onNewDocument: () => void;
  onNewFolder: () => void;
}) {
  const { data } = useWorkspace();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: "act-new-doc",
        group: "Actions",
        title: "New document",
        subtitle: "Blank or from a starter template",
        icon: "docPlus",
        run: () => {
          onClose();
          onNewDocument();
        },
      },
      {
        id: "act-new-folder",
        group: "Actions",
        title: "New folder",
        subtitle: "Organize documents in a nested tree",
        icon: "folderPlus",
        run: () => {
          onClose();
          onNewFolder();
        },
      },
      {
        id: "act-theme",
        group: "Actions",
        title: "Toggle Paper / Midnight theme",
        subtitle: "Switch light & dark workspace colors",
        icon: "moon",
        run: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: "act-starred",
        group: "Actions",
        title: "View starred documents",
        subtitle: "Filter dashboard to starred items",
        icon: "star",
        run: () => {
          onClose();
          router.push("/app?view=starred");
        },
      },
      {
        id: "act-shared",
        group: "Actions",
        title: "View shared links",
        subtitle: "See all active public links",
        icon: "link",
        run: () => {
          onClose();
          router.push("/app?view=shared");
        },
      },
    ];

    const docs: PaletteItem[] = data.documents.map((doc) => ({
      id: `doc-${doc.id}`,
      group: "Documents",
      title: doc.title,
      subtitle: `${doc.words} words · edited ${relativeTime(doc.updatedAt)}`,
      icon: "doc",
      glyph: docGlyph(doc.title),
      run: () => {
        onClose();
        router.push(`/app/d/${doc.id}`);
      },
    }));

    const folders: PaletteItem[] = data.flatFolders.map((folder) => ({
      id: `folder-${folder.id}`,
      group: "Folders",
      title: folder.name,
      subtitle: `${folder.docCount} docs · ${folder.childCount} nested`,
      icon: "folder",
      glyph: folderIcon(folder.name),
      run: () => {
        onClose();
        router.push(`/app/f/${folder.id}`);
      },
    }));

    const needle = query.trim().toLowerCase();
    const all = [...docs, ...folders, ...actions];
    if (!needle) return [...actions.slice(0, 3), ...docs.slice(0, 5), ...folders.slice(0, 4)];
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          (item.subtitle?.toLowerCase().includes(needle) ?? false),
      )
      .slice(0, 12);
  }, [data.documents, data.flatFolders, query, onClose, onNewDocument, onNewFolder, router]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (event.key === "Enter" && items[selectedIndex]) {
        event.preventDefault();
        items[selectedIndex].run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, selectedIndex, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-center px-4 pt-[12vh]">
      <button
        type="button"
        aria-label="Close command palette"
        onClick={onClose}
        className="animate-fade absolute inset-0 bg-shell/55 backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="animate-rise relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift"
      >
        <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3">
          <Icon name="search" className="h-4 w-4 shrink-0 text-accent" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to a document, folder, or command…"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
          />
          <kbd className="rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-[22rem] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-muted">
              No matching documents, folders, or actions.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={item.run}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                        active ? "bg-accent-soft text-accent-deep" : "text-ink hover:bg-paper",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-8 w-8 shrink-0 place-items-center rounded-lg border font-mono text-[12px]",
                          active
                            ? "border-accent/35 bg-surface text-accent-deep"
                            : "border-line bg-paper text-muted",
                        )}
                      >
                        {item.glyph ? item.glyph : <Icon name={item.icon} className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">
                          {item.title}
                        </span>
                        {item.subtitle && (
                          <span className="block truncate font-mono text-[10.5px] text-muted">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 rounded-md bg-paper-deep px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-muted">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line-soft bg-paper/70 px-4 py-2 font-mono text-[10px] text-muted">
          <span>↑↓ navigate · ↵ open</span>
          <span>⌘K anywhere</span>
        </div>
      </div>
    </div>
  );
}
