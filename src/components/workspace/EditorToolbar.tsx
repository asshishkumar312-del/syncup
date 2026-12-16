"use client";

import type { IconName } from "@/components/icons";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/util";

type Tool = {
  icon: IconName;
  label: string;
  command: string;
  value?: string;
  key?: string;
};

const GROUPS: Tool[][] = [
  [
    { icon: "undo", label: "Undo", command: "undo", key: "Z" },
    { icon: "redo", label: "Redo", command: "redo", key: "Y" },
  ],
  [
    { icon: "h1", label: "Heading 1", command: "formatBlock", value: "<h1>" },
    { icon: "h2", label: "Heading 2", command: "formatBlock", value: "<h2>" },
    { icon: "h3", label: "Heading 3", command: "formatBlock", value: "<h3>" },
    { icon: "text", label: "Paragraph", command: "formatBlock", value: "<p>" },
  ],
  [
    { icon: "bold", label: "Bold", command: "bold", key: "B" },
    { icon: "italic", label: "Italic", command: "italic", key: "I" },
    { icon: "underline", label: "Underline", command: "underline", key: "U" },
    { icon: "strike", label: "Strikethrough", command: "strikeThrough" },
  ],
  [
    { icon: "list", label: "Bulleted list", command: "insertUnorderedList" },
    { icon: "orderedList", label: "Numbered list", command: "insertOrderedList" },
    { icon: "checklist", label: "Task list", command: "task" },
    { icon: "quote", label: "Quote", command: "formatBlock", value: "<blockquote>" },
    { icon: "info", label: "Callout card", command: "callout" },
    { icon: "chevronRight", label: "Toggle block", command: "toggle" },
    { icon: "grid", label: "Table (3×3)", command: "table" },
    { icon: "code", label: "Code block", command: "formatBlock", value: "<pre>" },
  ],
  [
    { icon: "inlineLink", label: "Insert link", command: "createLink" },
    { icon: "divider", label: "Divider", command: "insertHorizontalRule" },
    { icon: "close", label: "Clear formatting", command: "removeFormat" },
  ],
];

export function EditorToolbar({
  onCommand,
  onLink,
  disabled = false,
}: {
  onCommand: (command: string, value?: string) => void;
  onLink: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="hide-scrollbar flex items-center gap-1 overflow-x-auto border-t border-line-soft bg-surface/85 px-3 py-1.5 backdrop-blur-md sm:px-5">
      {GROUPS.map((group, groupIndex) => (
        <div key={groupIndex} className="flex items-center gap-0.5">
          {groupIndex > 0 && <span className="mx-1.5 h-4 w-px shrink-0 bg-line" />}
          {group.map((tool) => (
            <button
              key={`${tool.command}-${tool.icon}`}
              type="button"
              disabled={disabled}
              title={`${tool.label}${tool.key ? ` (⌘${tool.key})` : ""}`}
              aria-label={tool.label}
              onMouseDown={(event) => {
                // keep the editor selection alive
                event.preventDefault();
              }}
              onClick={() => {
                if (tool.command === "createLink") onLink();
                else onCommand(tool.command, tool.value);
              }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-soft transition-all hover:bg-accent-soft/70 hover:text-accent-deep active:scale-95 disabled:opacity-40"
            >
              <Icon name={tool.icon} className="h-[17px] w-[17px]" />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ToolHint({ className }: { className?: string }) {
  return (
    <p className={cn("font-mono text-[10.5px] text-muted", className)}>
      ⌘B bold · ⌘I italic · / block menu · ⌘S checkpoint save
    </p>
  );
}
