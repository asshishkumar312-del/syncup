import type { ReactNode } from "react";

export type IconName =
  | "logo"
  | "folder"
  | "folderPlus"
  | "doc"
  | "docPlus"
  | "plus"
  | "search"
  | "star"
  | "link"
  | "history"
  | "comment"
  | "users"
  | "trash"
  | "pencil"
  | "chevronRight"
  | "chevronDown"
  | "close"
  | "check"
  | "copy"
  | "more"
  | "arrowLeft"
  | "lock"
  | "globe"
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "list"
  | "orderedList"
  | "quote"
  | "code"
  | "inlineLink"
  | "divider"
  | "undo"
  | "redo"
  | "checklist"
  | "eye"
  | "eyeOff"
  | "external"
  | "logout"
  | "sparkle"
  | "grid"
  | "rows"
  | "cursor"
  | "bolt"
  | "restore"
  | "h1"
  | "h2"
  | "h3"
  | "text"
  | "info"
  | "play"
  | "pause"
  | "sun"
  | "moon"
  | "maximize"
  | "minimize"
  | "download";

const PATHS: Record<IconName, ReactNode> = {
  logo: (
    <>
      <path d="M9.5 4.2h6.8l3.5 3.5v8.8a1.5 1.5 0 0 1-1.5 1.5H9.5" />
      <path d="M5.5 7.8h6.2l3.3 3.3v8.4a1.2 1.2 0 0 1-1.2 1.2H5.5a1.2 1.2 0 0 1-1.2-1.2V9a1.2 1.2 0 0 1 1.2-1.2z" />
      <path d="M7.6 13.8h4.4M7.6 16.8h3" />
    </>
  ),
  folder: <path d="M3.5 7.2c0-1 .8-1.7 1.7-1.7h3.4l1.8 2.2h8.4c1 0 1.7.8 1.7 1.7v7.9c0 1-.8 1.7-1.7 1.7H5.2c-1 0-1.7-.8-1.7-1.7z" />,
  folderPlus: (
    <>
      <path d="M3.5 7.2c0-1 .8-1.7 1.7-1.7h3.4l1.8 2.2h8.4c1 0 1.7.8 1.7 1.7v7.9c0 1-.8 1.7-1.7 1.7H5.2c-1 0-1.7-.8-1.7-1.7z" />
      <path d="M12 10.6v5.1M9.5 13.1h5" />
    </>
  ),
  doc: (
    <>
      <path d="M6.3 3.8h7.1l4.3 4.3v12.1c0 .6-.5 1-1 1H6.3c-.6 0-1-.4-1-1V4.8c0-.6.4-1 1-1z" />
      <path d="M13.2 3.9v4.4h4.4" />
    </>
  ),
  docPlus: (
    <>
      <path d="M6.3 3.8h7.1l4.3 4.3v12.1c0 .6-.5 1-1 1H6.3c-.6 0-1-.4-1-1V4.8c0-.6.4-1 1-1z" />
      <path d="M13.2 3.9v4.4h4.4M12 12.4v5M9.5 14.9h5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.2" />
      <path d="m15.6 15.6 4 4" />
    </>
  ),
  star: <path d="m12 4.4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10l5.4-.8z" />,
  link: (
    <>
      <path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 0 0-5.1-5.1l-1.2 1.2" />
      <path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.6 2.6a3.6 3.6 0 0 0 5.1 5.1l1.2-1.2" />
    </>
  ),
  history: (
    <>
      <path d="M3.9 12a8.1 8.1 0 1 0 2.6-5.9" />
      <path d="M3.7 4.6v3.9h3.9" />
      <path d="M12 7.9V12l2.9 1.8" />
    </>
  ),
  comment: (
    <>
      <path d="M20.2 12.2c0 3.9-3.7 7-8.2 7-1 0-2-.2-2.9-.5l-4.3 1.5 1.3-3.6A6.5 6.5 0 0 1 3.8 12.2c0-3.9 3.7-7 8.2-7s8.2 3.1 8.2 7z" />
    </>
  ),
  users: (
    <>
      <circle cx="9.4" cy="8.6" r="3.3" />
      <path d="M3.6 19.4c.6-3 3-4.9 5.8-4.9s5.2 1.9 5.8 4.9" />
      <path d="M16.2 6.1a3.1 3.1 0 0 1 0 6M17.8 14.9c2 .5 3.4 2.1 3.8 4.5" />
    </>
  ),
  trash: (
    <>
      <path d="M4.8 6.8h14.4M9.4 6.8V4.9h5.2v1.9" />
      <path d="M6.6 6.8 7.5 19c0 .7.6 1.2 1.2 1.2h6.6c.6 0 1.2-.5 1.2-1.2l.9-12.2" />
      <path d="M10.4 10.4v6.4M13.6 10.4v6.4" />
    </>
  ),
  pencil: (
    <>
      <path d="M4.5 19.5h3.2L18 9.2a2.2 2.2 0 0 0 0-3.1l-.6-.6a2.2 2.2 0 0 0-3.1 0L4.5 16.3z" />
      <path d="m13.4 6.9 3.7 3.7" />
    </>
  ),
  chevronRight: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  chevronDown: <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.8 4.6 4.6L19 7" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 6.2V5.6c0-1-.8-1.8-1.8-1.8H5.8C4.8 3.8 4 4.6 4 5.6v7.4c0 1 .8 1.8 1.8 1.8h.6" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </>
  ),
  arrowLeft: <path d="M19.5 12h-15m6-6-6 6 6 6" />,
  lock: (
    <>
      <rect x="4.8" y="10.4" width="14.4" height="9.4" rx="2" />
      <path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M3.9 12h16.2M12 3.8c2.3 2.3 3.4 5.1 3.4 8.2s-1.1 5.9-3.4 8.2c-2.3-2.3-3.4-5.1-3.4-8.2S9.7 6.1 12 3.8z" />
    </>
  ),
  bold: <path d="M7.5 4.8h5.3a3.4 3.4 0 0 1 0 6.8H7.5zm0 6.8h6a3.7 3.7 0 0 1 0 7.4h-6z" />,
  italic: <path d="M10.2 4.8h7.4M6.4 19.2h7.4M14.4 4.8 9.6 19.2" />,
  underline: <path d="M7 4.8v7.4a5 5 0 0 0 10 0V4.8M6 20h12" />,
  strike: <path d="M5.4 12h13.2M8.6 8.2c0-1.9 1.5-3.2 3.6-3.2 1.7 0 3 .8 3.4 2.2M15.6 15.6c0 2-1.6 3.4-3.8 3.4-1.9 0-3.3-.9-3.7-2.4" />,
  list: <path d="M9 6.6h11M9 12h11M9 17.4h11M4.4 6.6h.01M4.4 12h.01M4.4 17.4h.01" />,
  orderedList: <path d="M10 6.6h10M10 12h10M10 17.4h10M4.2 5.4h1v3.4M3.8 12.2c0-.7.6-1.2 1.3-1.2s1.3.5 1.3 1.2c0 1.3-2.6 1.9-2.6 3.4h2.8" />,
  quote: <path d="M9.4 6.6C6.9 7.6 5.4 9.6 5.4 12.4c0 2.6 1.4 4.2 3.4 4.2 1.7 0 2.9-1.2 2.9-2.8 0-1.5-1.1-2.6-2.5-2.6-.3 0-.6 0-.8.1.3-1.4 1.3-2.5 2.7-3.1zm8.2 0c-2.5 1-4 3-4 5.8 0 2.6 1.4 4.2 3.4 4.2 1.7 0 2.9-1.2 2.9-2.8 0-1.5-1.1-2.6-2.5-2.6-.3 0-.6 0-.8.1.3-1.4 1.3-2.5 2.7-3.1z" />,
  code: <path d="m8.8 8.2-4 3.8 4 3.8M15.2 8.2l4 3.8-4 3.8M13.4 5.6l-2.8 12.8" />,
  inlineLink: (
    <>
      <path d="M10.4 13.6a3.3 3.3 0 0 0 4.7 0l2.4-2.4a3.3 3.3 0 0 0-4.7-4.7l-1.1 1.1" />
      <path d="M13.6 10.4a3.3 3.3 0 0 0-4.7 0l-2.4 2.4a3.3 3.3 0 0 0 4.7 4.7l1.1-1.1" />
    </>
  ),
  divider: <path d="M4.5 12h15" />,
  undo: <path d="M8.4 8.2H15a4.6 4.6 0 0 1 0 9.2h-6.2M8.4 8.2l3.3-3.3M8.4 8.2l3.3 3.3" />,
  redo: <path d="M15.6 8.2H9a4.6 4.6 0 0 0 0 9.2h6.2M15.6 8.2l-3.3-3.3M15.6 8.2l-3.3 3.3" />,
  checklist: <path d="m3.6 7.2 1.6 1.6 2.8-3M3.6 15.4l1.6 1.6 2.8-3M11.4 7.6h9M11.4 16.4h9" />,
  eye: (
    <>
      <path d="M2.9 12S6.2 6.4 12 6.4 21.1 12 21.1 12 17.8 17.6 12 17.6 2.9 12 2.9 12z" />
      <circle cx="12" cy="12" r="2.7" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M4 4.6 20 19.8" />
      <path d="M9.6 5.2A9.6 9.6 0 0 1 12 4.9c5.8 0 9.1 5.6 9.1 5.6a15 15 0 0 1-2.7 3.4M6.4 7.1A15 15 0 0 0 2.9 10.5S6.2 16.1 12 16.1c1.2 0 2.3-.2 3.3-.6" />
    </>
  ),
  external: <path d="M14 4.6h5.4V10M19.4 4.6 11 13M17 14.4v4.2c0 .8-.6 1.4-1.4 1.4H5.4c-.8 0-1.4-.6-1.4-1.4V8.4c0-.8.6-1.4 1.4-1.4h4.2" />,
  logout: <path d="M15.4 8.2 19.2 12l-3.8 3.8M19.2 12H9.6M11.4 4.8H6.6c-.9 0-1.6.7-1.6 1.6v11.2c0 .9.7 1.6 1.6 1.6h4.8" />,
  sparkle: <path d="M12 3.8 13.8 9l5.2 1.8-5.2 1.8L12 17.8l-1.8-5.2L5 10.8 10.2 9zM18.6 16.4l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />,
  grid: (
    <>
      <rect x="4.2" y="4.2" width="6.4" height="6.4" rx="1.4" />
      <rect x="13.4" y="4.2" width="6.4" height="6.4" rx="1.4" />
      <rect x="4.2" y="13.4" width="6.4" height="6.4" rx="1.4" />
      <rect x="13.4" y="13.4" width="6.4" height="6.4" rx="1.4" />
    </>
  ),
  rows: <path d="M4.4 7h15.2M4.4 12h15.2M4.4 17h15.2" />,
  cursor: <path d="M5.4 4.2 18 11.4l-5.6 1.5-2.2 5.3z" />,
  bolt: <path d="M13.4 3.4 5.8 13.4h5l-1.2 7.2 7.6-10h-5z" />,
  restore: (
    <>
      <path d="M4.2 11.4a7.8 7.8 0 1 1 2.4 6.3" />
      <path d="M4 6.4v5.2h5.2" />
    </>
  ),
  h1: <path d="M4.6 5.4v13.2M13 5.4v13.2M4.6 12h8.4M16.6 9.4l2.2-1.4v10.6M21 18.6h-4.4" />,
  h2: <path d="M4.6 5.4v13.2M13 5.4v13.2M4.6 12h8.4M16.6 9.8a2.8 2.8 0 0 1 5.4 1c0 3.2-5.4 4.6-5.4 7.8h5.6" />,
  h3: <path d="M4.6 5.4v13.2M13 5.4v13.2M4.6 12h8.4M16.8 8.6a2.6 2.6 0 0 1 5 1c0 1.4-1 2.2-2.4 2.3 1.6.1 2.6 1 2.6 2.5a2.7 2.7 0 0 1-5.2 1" />,
  text: <path d="M5.4 6.6V5h13.2v1.6M12 5v14M9 19h6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 11v5.4M12 7.8h.01" />
    </>
  ),
  play: <polygon points="7.5 5.5 18.5 12 7.5 18.5 7.5 5.5" />,
  pause: (
    <>
      <rect x="6.8" y="5.5" width="3.6" height="13" rx="1" />
      <rect x="13.6" y="5.5" width="3.6" height="13" rx="1" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2M12 19.2v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.8 12h2M19.2 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20.2 14.5A8.2 8.2 0 0 1 9.5 3.8a8.4 8.4 0 1 0 10.7 10.7z" />,
  maximize: (
    <>
      <path d="M8.5 3.8H4.8a1 1 0 0 0-1 1v3.7M15.5 3.8h3.7a1 1 0 0 1 1 1v3.7M8.5 20.2H4.8a1 1 0 0 1-1-1v-3.7M15.5 20.2h3.7a1 1 0 0 0 1-1v-3.7" />
    </>
  ),
  minimize: (
    <>
      <path d="M4.2 8.5h3.7a1 1 0 0 0 1-1V3.8M19.8 8.5h-3.7a1 1 0 0 1-1-1V3.8M4.2 15.5h3.7a1 1 0 0 1 1 1v3.7M19.8 15.5h-3.7a1 1 0 0 0-1 1v3.7" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.2v10.6M7.8 10.8 12 15l4.2-4.2" />
      <path d="M4.5 18.5h15" />
    </>
  ),
};

export function Icon({
  name,
  className = "h-4 w-4",
  strokeWidth = 1.7,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
