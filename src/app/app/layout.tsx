import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { shareLinks } from "@/db/schema";
import { Shell } from "@/components/workspace/Shell";
import { WorkspaceProvider, type SharedLinkItem, type WorkspaceData } from "@/components/workspace/context";
import { buildTree, listDocuments, listFolders, recentRevisions } from "@/lib/queries";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await readSession();
  if (!user) redirect("/");

  const [folderList, docList, activity, links] = await Promise.all([
    listFolders(user.id),
    listDocuments(user.id),
    recentRevisions(user.id, 7),
    db
      .select()
      .from(shareLinks)
      .where(and(eq(shareLinks.createdById, user.id), isNull(shareLinks.revokedAt))),
  ]);

  const sharedLinks: SharedLinkItem[] = links.map((link) => ({
    id: link.id,
    token: link.token,
    resourceId: link.resourceId,
    resourceType: link.resourceType,
    permission: link.permission,
    views: link.views,
    createdAt: link.createdAt.toISOString(),
  }));

  const initial: WorkspaceData = {
    user,
    folders: buildTree(folderList),
    flatFolders: folderList,
    documents: docList,
    activity: activity.map((item) => ({
      id: item.id,
      documentId: item.documentId,
      authorName: item.authorName,
      title: item.title,
      createdAt: item.createdAt.toISOString(),
    })),
    sharedLinks,
    stats: {
      documents: docList.length,
      folders: folderList.length,
      sharedLinks: sharedLinks.length,
    },
  };

  return (
    <WorkspaceProvider initial={initial}>
      <Shell>{children}</Shell>
    </WorkspaceProvider>
  );
}
