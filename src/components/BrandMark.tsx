import { useId } from "react";
import { cn } from "@/lib/util";

export function BrandMark({
  className,
  size = 34,
}: {
  className?: string;
  size?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const bgId = `ss-bg-${uid}`;
  const accentId = `ss-accent-${uid}`;

  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="h-full w-full drop-shadow-[0_2px_6px_rgba(16,22,22,0.22)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#172322" />
            <stop offset="100%" stopColor="#0b1111" />
          </linearGradient>
          <linearGradient id={accentId} x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
        <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="#283836" strokeWidth="1.5" />
        <path
          d="M22 17h15l9 9v18a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4Z"
          fill={`url(#${accentId})`}
          fillOpacity="0.24"
          stroke={`url(#${accentId})`}
          strokeWidth="2.75"
          strokeLinejoin="round"
        />
        <path
          d="M16 24h14l8 8v15a3.5 3.5 0 0 1-3.5 3.5h-18.5A3.5 3.5 0 0 1 12.5 47V27.5A3.5 3.5 0 0 1 16 24Z"
          fill="#f6f4ef"
        />
        <path d="M30 24v8h8" stroke="#0f766e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M18.5 37.5h13M18.5 43.5h8.5" stroke="#101616" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="47.5" cy="17" r="4.5" fill="#e06d22" />
        <circle cx="47.5" cy="17" r="4.5" stroke="#101616" strokeWidth="2" />
      </svg>
    </span>
  );
}
