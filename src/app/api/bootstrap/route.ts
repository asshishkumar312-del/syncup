import { db } from "@/db";
import { documents, folders, shareLinks } from "@/db/schema";
import { buildTree, listDocuments, listFolders, recentRevisions } from "@/lib/queries";
import { fail, ok, requireUser, isResponse } from "@/lib/api";
import { and, eq, isNull, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const user = auth;

  const [folderList, docList, activity] = await Promise.all([
    listFolders(user.id),
    listDocuments(user.id),
    recentRevisions(user.id, 6),
  ]);

  const shared = await db
    .select({
      id: shareLinks.id,
      token: shareLinks.token,
      resourceId: shareLinks.resourceId,
      resourceType: shareLinks.resourceType,
      permission: shareLinks.permission,
      views: shareLinks.views,
      createdAt: shareLinks.createdAt,
    })
    .from(shareLinks)
    .where(and(eq(shareLinks.createdById, user.id), isNull(shareLinks.revokedAt)));

  const totals = await db
    .select({
      docs: sql<number>`count(*)::int`,
    })
    .from(documents)
    .where(eq(documents.ownerId, user.id));

  const folderTotals = await db
    .select({ folders: sql<number>`count(*)::int` })
    .from(folders)
    .where(eq(folders.ownerId, user.id));

  const sharedLinks = shared.map((link) => ({
    id: link.id,
    token: link.token,
    resourceId: link.resourceId,
    resourceType: link.resourceType,
    permission: link.permission,
    views: link.views,
    createdAt: link.createdAt.toISOString(),
  }));

  return ok({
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
      documents: Number(totals[0]?.docs ?? 0),
      folders: Number(folderTotals[0]?.folders ?? 0),
      sharedLinks: sharedLinks.length,
    },
  });
}

/** Keeps the tree endpoint honest: counts documents living directly in a folder. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const body = (await request.json().catch(() => ({}))) as { folderId?: string };
  if (typeof body.folderId !== "string") return fail("folderId required", 422);
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(documents)
    .where(and(eq(documents.folderId, body.folderId), eq(documents.ownerId, auth.id)));
  return ok({ count: Number(rows[0]?.count ?? 0) });
}
