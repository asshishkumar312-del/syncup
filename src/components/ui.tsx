"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { cn, initials } from "@/lib/util";
import { subscribe, type Toast } from "@/lib/toast";

/* ------------------------------------------------------------------ Toaster */

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => subscribe(setItems), []);

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col items-stretch gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            "animate-rise pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm shadow-lift backdrop-blur-md",
            item.tone === "success" && "border-accent/35 bg-accent-soft/95 text-accent-deep",
            item.tone === "danger" && "border-danger/35 bg-surface/95 text-danger",
            item.tone === "default" && "border-line bg-surface/95 text-ink",
          )}
        >
          <span
            className={cn(
              "grid h-5 w-5 shrink-0 place-items-center rounded-full",
              item.tone === "danger" ? "bg-danger/12 text-danger" : "bg-accent/12 text-accent-deep",
            )}
          >
            <Icon
              name={item.tone === "danger" ? "info" : "check"}
              className="h-3.5 w-3.5"
              strokeWidth={2.2}
            />
          </span>
          <span className="font-medium">{item.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------- Avatar */

export function Avatar({
  name,
  color,
  size = 28,
  ring = false,
  title,
}: {
  name: string;
  color: string;
  size?: number;
  ring?: boolean;
  title?: string;
}) {
  return (
    <span
      title={title ?? name}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-semibold text-white",
        ring && "ring-2 ring-surface",
      )}
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.max(9, Math.round(size * 0.38)),
        letterSpacing: "0.02em",
      }}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({
  people,
  size = 28,
  max = 4,
}: {
  people: Array<{ id: string; name: string; color: string; isTyping?: boolean }>;
  size?: number;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-2">
      {shown.map((person) => (
        <span key={person.id} className="relative">
          <Avatar name={person.name} color={person.color} size={size} ring title={person.name} />
          {person.isTyping && (
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-ember" />
          )}
        </span>
      ))}
      {rest > 0 && (
        <span
          className="grid place-items-center rounded-full bg-paper-deep text-[10px] font-semibold text-ink-soft ring-2 ring-surface"
          style={{ width: size, height: size }}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------- Modal */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        aria-label="Close dialog"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-shell/45 backdrop-blur-[3px]"
      />
      <div
        className={cn(
          "animate-rise relative w-full rounded-t-2xl border border-line bg-surface shadow-lift sm:rounded-2xl",
          width,
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          <IconButton label="Close" onClick={onClose} name="close" />
        </header>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- IconButton */

export function IconButton({
  name,
  label,
  onClick,
  active = false,
  className,
  size = "md",
  disabled = false,
}: {
  name: IconName;
  label: string;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  active?: boolean;
  className?: string;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid place-items-center rounded-lg text-ink-soft transition-colors",
        size === "md" ? "h-8 w-8" : "h-7 w-7",
        active ? "bg-accent-soft text-accent-deep" : "hover:bg-paper-deep hover:text-ink",
        disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
        className,
      )}
    >
      <Icon name={name} className={size === "md" ? "h-[17px] w-[17px]" : "h-4 w-4"} />
    </button>
  );
}

/* ------------------------------------------------------------------- Button */

export function Button({
  children,
  onClick,
  variant = "primary",
  icon,
  className,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "outline" | "dark" | "danger";
  icon?: IconName;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" &&
          "bg-accent text-white shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,0_10px_22px_-10px_rgba(15,118,110,0.85)] hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:scale-[0.985]",
        variant === "dark" &&
          "border border-shell-line bg-shell text-shell-ink shadow-[0_1px_0_rgba(255,255,255,0.1)_inset,0_8px_18px_-10px_rgba(16,22,22,0.75)] hover:-translate-y-px hover:bg-shell-soft active:translate-y-0 active:scale-[0.985]",
        variant === "outline" &&
          "border border-line bg-surface text-ink shadow-[0_1px_2px_rgba(18,23,22,0.04)] hover:-translate-y-px hover:border-ink/25 hover:bg-paper active:translate-y-0 active:scale-[0.985]",
        variant === "ghost" && "text-ink-soft hover:bg-paper-deep hover:text-ink",
        variant === "danger" && "border border-danger/25 bg-danger/10 text-danger hover:bg-danger/15",
        className,
      )}
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------- Dropdown */

export function Dropdown({
  trigger,
  children,
  align = "right",
  direction = "down",
  width = "w-60",
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  direction?: "down" | "up";
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const [autoUp, setAutoUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const raf =
      direction === "down"
        ? window.requestAnimationFrame(() => {
            const rect = ref.current?.getBoundingClientRect();
            setAutoUp(Boolean(rect && rect.bottom + 240 > window.innerHeight && rect.top > 200));
          })
        : null;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      if (raf !== null) window.cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, direction]);

  const openUp = direction === "up" || autoUp;

  return (
    <div className="relative" ref={ref}>
      {trigger({ open, toggle: () => setOpen((value) => !value) })}
      {open && (
        <div
          className={cn(
            "animate-rise absolute z-50 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lift",
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            width,
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  tone = "default",
  hint,
}: {
  icon?: IconName;
  children: ReactNode;
  onClick?: () => void;
  tone?: "default" | "danger";
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors",
        tone === "danger"
          ? "text-danger hover:bg-danger/10"
          : "text-ink-soft hover:bg-paper hover:text-ink",
      )}
    >
      {icon && <Icon name={icon} className="h-4 w-4 shrink-0" />}
      <span className="flex-1 truncate">{children}</span>
      {hint && <span className="font-mono text-[10px] text-muted">{hint}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------- Fields */

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  autoFocus = false,
  onSubmit,
  maxLength = 120,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  onSubmit?: () => void;
  maxLength?: number;
}) {
  return (
    <label className="block">
      {label && (
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
          {label}
        </span>
      )}
      <input
        type="text"
        value={value}
        autoFocus={autoFocus}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && onSubmit) {
            event.preventDefault();
            onSubmit();
          }
        }}
        className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/18"
      />
    </label>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent",
        className,
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/80 px-6 py-12 text-center shadow-card">
      <span className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent-deep shadow-sm">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <h3 className="mt-4 font-display text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
