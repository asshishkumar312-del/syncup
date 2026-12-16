"use client";

import { useEffect, useState, type RefObject } from "react";
import { Icon } from "@/components/icons";

export type LiveEditor = {
  id: string;
  name: string;
  color: string;
  isTyping: boolean;
  cursorOffset?: number | null;
};

type CaretCoord = {
  id: string;
  label: string;
  color: string;
  isTyping: boolean;
  top: number;
  left: number;
};

/**
 * Floating colored cursor bars + `"Name is typing"` flags rendered inside the paper card,
 * matching SyncSpace's live hero preview.
 */
export function LiveCaretsOverlay({
  containerRef,
  bodyRef,
  editors,
  content,
  measure,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  editors: LiveEditor[];
  content: string;
  measure: (
    container: HTMLElement,
    textEl: HTMLElement,
    offset: number | null | undefined,
    fallbackIndex: number,
  ) => { top: number; left: number };
}) {
  const [carets, setCarets] = useState<CaretCoord[]>([]);

  useEffect(() => {
    const compute = () => {
      const container = containerRef.current;
      const body = bodyRef.current;
      if (!container || !body || editors.length === 0) {
        setCarets([]);
        return;
      }
      let nullIndex = 0;
      const next = editors.map((editor) => {
        const idx = typeof editor.cursorOffset === "number" ? 0 : nullIndex++;
        const pos = measure(container, body, editor.cursorOffset, idx);
        const firstName = editor.name.trim().split(/\s+/)[0] || "Editor";
        return {
          id: editor.id,
          label: editor.isTyping ? `${firstName} is typing` : firstName,
          color: editor.color || "#b4531f",
          isTyping: editor.isTyping,
          top: pos.top,
          left: pos.left,
        };
      });
      setCarets(next);
    };

    const raf = window.requestAnimationFrame(compute);
    window.addEventListener("resize", compute);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", compute);
    };
  }, [containerRef, bodyRef, editors, content, measure]);

  if (carets.length === 0) return null;

  return (
    <div aria-hidden="true" className="no-print pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {carets.map((caret) => (
        <div
          key={caret.id}
          className="absolute transition-all duration-200 ease-out"
          style={{ top: caret.top, left: caret.left }}
        >
          <span
            className="block h-5 w-[2px] rounded-full"
            style={{ background: caret.color }}
          />
          <span
            className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm"
            style={{ background: caret.color }}
          >
            <span>{caret.label}</span>
            {caret.isTyping && (
              <span className="inline-flex items-center gap-0.5">
                <span className="typing-dot h-1 w-1 rounded-full bg-white/95" />
                <span
                  className="typing-dot h-1 w-1 rounded-full bg-white/95"
                  style={{ animationDelay: "0.18s" }}
                />
                <span
                  className="typing-dot h-1 w-1 rounded-full bg-white/95"
                  style={{ animationDelay: "0.36s" }}
                />
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Compact `IN THIS DOCUMENT` collaborator card showing everyone active in the doc and who is typing.
 */
export function InThisDocumentCard({
  editors,
  selfName,
  selfColor,
}: {
  editors: LiveEditor[];
  selfName: string;
  selfColor: string;
}) {
  if (editors.length === 0) return null;

  return (
    <div className="no-print mb-3 rounded-2xl border border-line bg-surface p-3.5 shadow-card">
      <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
        <Icon name="users" className="h-3 w-3 text-accent" />
        In this document
      </p>
      <ul className="mt-2.5 space-y-2">
        {editors.map((editor) => (
          <li key={editor.id} className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: editor.color || "#b4531f" }}
            />
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">
              {editor.name}
            </span>
            {editor.isTyping ? (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-ember">
                typing
                <span className="inline-flex items-center gap-0.5">
                  <span className="typing-dot h-1 w-1 rounded-full bg-ember" />
                  <span
                    className="typing-dot h-1 w-1 rounded-full bg-ember"
                    style={{ animationDelay: "0.18s" }}
                  />
                  <span
                    className="typing-dot h-1 w-1 rounded-full bg-ember"
                    style={{ animationDelay: "0.36s" }}
                  />
                </span>
              </span>
            ) : (
              <span className="font-mono text-[10px] text-muted">viewing</span>
            )}
          </li>
        ))}
        <li className="flex items-center gap-2 border-t border-line-soft pt-2 opacity-80">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: selfColor || "#0f766e" }}
          />
          <span className="min-w-0 flex-1 truncate text-[12px] text-ink-soft">
            {selfName} <span className="text-muted">(you)</span>
          </span>
        </li>
      </ul>
    </div>
  );
}
