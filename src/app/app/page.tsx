import { DashboardView } from "@/components/workspace/DashboardView";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "starred" || params.view === "shared" ? params.view : "all";
  return <DashboardView view={view} initialQuery={params.q ?? ""} />;
}
