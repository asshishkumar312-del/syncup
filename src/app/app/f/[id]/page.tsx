import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { folders } from "@/db/schema";
import { FolderView } from "@/components/workspace/FolderView";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function FolderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await readSession();
  if (!user) redirect("/");

  const rows = await db
    .select()
    .from(folders)
    .where(and(eq(folders.id, id), eq(folders.ownerId, user.id)))
    .limit(1);

  const folder = rows[0];
  if (!folder) notFound();

  return <FolderView folderId={folder.id} />;
}
