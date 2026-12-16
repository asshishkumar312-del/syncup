import type React from "react";

type ShortcutRule = {
  pattern: RegExp;
  command: string;
  value?: string;
};

const SHORTCUTS: ShortcutRule[] = [
  { pattern: /^# $/, command: "formatBlock", value: "<h1>" },
  { pattern: /^## $/, command: "formatBlock", value: "<h2>" },
  { pattern: /^### $/, command: "formatBlock", value: "<h3>" },
  { pattern: /^[-*] $/, command: "insertUnorderedList" },
  { pattern: /^1\. $/, command: "insertOrderedList" },
  { pattern: /^> $/, command: "formatBlock", value: "<blockquote>" },
  { pattern: /^\[\s?\] $/, command: "task" },
  { pattern: /^--- $/, command: "insertHorizontalRule" },
];

/** Convert leading markdown syntax (`# `, `- `, `> `, `[] `, `--- `) into rich blocks on Space. */
export function tryMarkdownShortcut(
  el: HTMLElement,
  exec: (command: string, value?: string) => void,
): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.isCollapsed || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
    return false;
  }
  const node = sel.anchorNode;
  if (!node || node.nodeType !== Node.TEXT_NODE) return false;
  const offset = sel.anchorOffset;
  const textBefore = (node.textContent ?? "").slice(0, offset);
  const fullText = node.textContent ?? "";
  // Only trigger if the shortcut is at the start of this text node (or entire line)
  if (fullText.length > offset && textBefore.length !== offset) return false;

  const block = (node.parentElement?.closest("p, div, h1, h2, h3, li, blockquote") as HTMLElement | null) ?? el;
  const blockTextBefore = block.textContent ?? "";
  if (block !== el && !SHORTCUTS.some((r) => r.pattern.test(blockTextBefore))) {
    return false;
  }

  const rule = SHORTCUTS.find((r) => r.pattern.test(textBefore));
  if (!rule) return false;

  const range = document.createRange();
  range.setStart(node, 0);
  range.setEnd(node, offset);
  sel.removeAllRanges();
  sel.addRange(range);
  document.execCommand("delete");
  exec(rule.command, rule.value);
  return true;
}

/** Toggle `☐` / `☑` when the user clicks the checkbox area on a `.task` paragraph. */
export function handleChecklistClick(
  event: React.MouseEvent<HTMLDivElement>,
  sync: () => void,
): void {
  const target = event.target as HTMLElement | null;
  const taskEl = target?.closest(".task") as HTMLElement | null;
  if (!taskEl) return;
  const rect = taskEl.getBoundingClientRect();
  // Checkbox sits in the negative text-indent gutter (~28px from left edge)
  if (event.clientX - rect.left > 34) return;

  const walker = document.createTreeWalker(taskEl, NodeFilter.SHOW_TEXT);
  const firstText = walker.nextNode() as Text | null;
  if (!firstText || !firstText.textContent) return;

  if (firstText.textContent.includes("☐")) {
    firstText.textContent = firstText.textContent.replace("☐", "☑");
    taskEl.classList.add("task-done");
    sync();
  } else if (firstText.textContent.includes("☑")) {
    firstText.textContent = firstText.textContent.replace("☑", "☐");
    taskEl.classList.remove("task-done");
    sync();
  }
}

/** Compute viewport coordinates for a floating selection toolbar above highlighted text. */
export function getSelectionToolbarRect(el: HTMLElement): { top: number; left: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  if (!el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return null;
  if (!sel.toString().trim()) return null;

  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  const top = Math.max(12, rect.top - 48);
  const center = rect.left + rect.width / 2;
  const left = Math.min(Math.max(130, center), window.innerWidth - 130);
  return { top, left };
}

/** Compute the 0-based character offset of the active selection inside `el`. */
export function getCaretTextOffset(el: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.focusNode)) return null;
  try {
    const pre = document.createRange();
    pre.selectNodeContents(el);
    pre.setEnd(sel.focusNode!, sel.focusOffset);
    return pre.toString().length;
  } catch {
    return null;
  }
}

/** Measure viewport-relative coordinates inside `container` for a remote caret offset inside `textEl`. */
export function measureCaretPosition(
  container: HTMLElement,
  textEl: HTMLElement,
  offset: number | null | undefined,
  fallbackIndex = 0,
): { top: number; left: number } {
  const containerRect = container.getBoundingClientRect();
  const textRect = textEl.getBoundingClientRect();
  const style = window.getComputedStyle(textEl);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padTop = parseFloat(style.paddingTop) || 0;

  if (typeof offset === "number" && offset >= 0) {
    const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode() as Text | null;
    let consumed = 0;
    let lastNode: Text | null = null;

    while (node) {
      lastNode = node;
      const len = node.textContent?.length ?? 0;
      if (consumed + len >= offset) {
        const range = document.createRange();
        range.setStart(node, Math.max(0, Math.min(len, offset - consumed)));
        range.collapse(true);
        const rects = range.getClientRects();
        const rect = rects[0] ?? range.getBoundingClientRect();
        if (rect && (rect.height > 0 || rect.top > 0 || rect.left > 0)) {
          return {
            top: Math.max(4, rect.top - containerRect.top),
            left: Math.min(
              Math.max(8, rect.left - containerRect.left),
              Math.max(24, containerRect.width - 120),
            ),
          };
        }
        const parentRect = node.parentElement?.getBoundingClientRect();
        if (parentRect && parentRect.height > 0) {
          return {
            top: Math.max(4, parentRect.top - containerRect.top),
            left: Math.min(
              Math.max(8, parentRect.left - containerRect.left),
              Math.max(24, containerRect.width - 120),
            ),
          };
        }
      }
      consumed += len;
      node = walker.nextNode() as Text | null;
    }

    if (lastNode) {
      const parentRect = lastNode.parentElement?.getBoundingClientRect();
      if (parentRect && parentRect.height > 0) {
        return {
          top: Math.max(4, parentRect.top - containerRect.top),
          left: Math.min(
            Math.max(8, parentRect.right - containerRect.left),
            Math.max(24, containerRect.width - 120),
          ),
        };
      }
    }
  }

  return {
    top: Math.max(8, textRect.top - containerRect.top + padTop),
    left: Math.min(
      Math.max(12, textRect.left - containerRect.left + padLeft + fallbackIndex * 96),
      Math.max(24, containerRect.width - 120),
    ),
  };
}
