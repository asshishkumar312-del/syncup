export type CoverPreset = {
  id: string;
  label: string;
  gradient: string;
  swatch: string;
};

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: "emerald",
    label: "Atelier Teal",
    gradient: "linear-gradient(135deg, #0b5c56 0%, #0f766e 48%, #2dd4bf 100%)",
    swatch: "#0f766e",
  },
  {
    id: "ember",
    label: "Warm Amber",
    gradient: "linear-gradient(135deg, #7c2d12 0%, #c45d19 52%, #f59e0b 100%)",
    swatch: "#c45d19",
  },
  {
    id: "obsidian",
    label: "Midnight Ink",
    gradient: "linear-gradient(135deg, #0a0e0e 0%, #1a2626 55%, #0f766e 100%)",
    swatch: "#1a2626",
  },
  {
    id: "indigo",
    label: "Nordic Slate",
    gradient: "linear-gradient(135deg, #1e293b 0%, #3d5a80 55%, #60a5fa 100%)",
    swatch: "#3d5a80",
  },
  {
    id: "plum",
    label: "Studio Plum",
    gradient: "linear-gradient(135deg, #4a1d48 0%, #6d3b6b 55%, #d946ef 100%)",
    swatch: "#6d3b6b",
  },
  {
    id: "forest",
    label: "Moss Paper",
    gradient: "linear-gradient(135deg, #1a2e05 0%, #3f6212 55%, #84cc16 100%)",
    swatch: "#3f6212",
  },
];

export const DOC_ICONS = ["📄", "🚀", "🧭", "💡", "📌", "⚡", "🎨", "📚", "✅", "🛠️", "🌱", "✨"];

export function getCoverPreset(id: string | null | undefined): CoverPreset | null {
  if (!id) return null;
  return COVER_PRESETS.find((c) => c.id === id) ?? null;
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9-_ ]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
}

export function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => normalizeTag(t))
        .filter(Boolean),
    ),
  ).slice(0, 6);
}

export function serializeTags(list: string[]): string {
  return Array.from(
    new Set(
      list
        .map((t) => normalizeTag(t))
        .filter(Boolean),
    ),
  )
    .slice(0, 6)
    .join(",");
}

export type DiffLine = {
  type: "same" | "added" | "removed";
  text: string;
};

/** Compute a clean line-level diff between an older HTML snapshot and the current HTML document. */
export function diffHtmlLines(oldHtml: string, newHtml: string): DiffLine[] {
  const toLines = (html: string) =>
    html
      .replace(/<\/(p|h1|h2|h3|li|blockquote|pre|div|tr)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean);

  const a = toLines(oldHtml);
  const b = toLines(newHtml);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "removed", text: a[i] });
      i += 1;
    } else {
      out.push({ type: "added", text: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    out.push({ type: "removed", text: a[i] });
    i += 1;
  }
  while (j < n) {
    out.push({ type: "added", text: b[j] });
    j += 1;
  }
  return out;
}
