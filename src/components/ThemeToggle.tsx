"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/util";

const THEME_KEY = "syncspace_theme";

function subscribe(callback: () => void) {
  const handler = () => callback();
  window.addEventListener("syncspace-theme-change", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("syncspace-theme-change", handler);
    window.removeEventListener("storage", handler);
  };
}

function getSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot(): boolean {
  return false;
}

export function toggleTheme() {
  const nextDark = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", nextDark);
  try {
    window.localStorage.setItem(THEME_KEY, nextDark ? "dark" : "light");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("syncspace-theme-change"));
}

export function ThemeToggle({ className }: { className?: string }) {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? "Switch to Warm Paper" : "Switch to Midnight Studio"}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-deep",
        className,
      )}
    >
      <Icon name={isDark ? "sun" : "moon"} className="h-4 w-4" />
    </button>
  );
}
