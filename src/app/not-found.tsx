import Link from "next/link";
import { Icon } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-accent-soft text-accent-deep">
          <Icon name="search" className="h-6 w-6" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
          Nothing filed here
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          This folder or document does not exist in your workspace — it may have been deleted, or it
          belongs to someone else.
        </p>
        <Link
          href="/app"
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-shell-line bg-shell px-4 py-2.5 text-sm font-semibold text-shell-ink transition-colors hover:bg-accent hover:text-white"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Back to the dashboard
        </Link>
      </div>
    </main>
  );
}
