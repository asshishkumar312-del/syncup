import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { comments, documentLikes, documents, folders, revisions, shareLinks } from "@/db/schema";

export type FolderRow = typeof folders.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;

export type FolderNode = FolderSummary & { children: FolderNode[] };

export type DocSummary = {
  id: string;
  title: string;
  folderId: string | null;
  cover: string | null;
  icon: string | null;
  tags: string | null;
  starred: boolean;
  revision: number;
  updatedAt: string;
  createdAt: string;
  ownerId: string;
  updatedById: string | null;
  preview: string;
  words: number;
  likeCount: number;
};

export type FolderSummary = {
  id: string;
  name: string;
  parentId: string | null;
  starred: boolean;
  updatedAt: string;
  createdAt: string;
  ownerId: string;
  docCount: number;
  childCount: number;
};

function serializeDoc(row: DocumentRow, likeCount = 0): DocSummary {
  const text = row.content ?? "";
  const plain = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return {
    id: row.id,
    title: row.title,
    folderId: row.folderId,
    cover: row.cover,
    icon: row.icon,
    tags: row.tags,
    starred: row.starred,
    revision: row.revision,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    ownerId: row.ownerId,
    updatedById: row.updatedById,
    preview: plain.length > 150 ? `${plain.slice(0, 150)}…` : plain || "Empty document — start writing.",
    words: plain ? plain.split(/\s+/).length : 0,
    likeCount,
  };
}

export async function listFolders(ownerId: string): Promise<FolderSummary[]> {
  const rows = await db
    .select()
    .from(folders)
    .where(eq(folders.ownerId, ownerId))
    .orderBy(asc(folders.name));

  const counts = await db
    .select({ folderId: documents.folderId, count: sql<number>`count(*)::int` })
    .from(documents)
    .where(eq(documents.ownerId, ownerId))
    .groupBy(documents.folderId);

  const countMap = new Map(counts.map((c) => [c.folderId, Number(c.count)]));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    starred: row.starred,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    ownerId: row.ownerId,
    docCount: countMap.get(row.id) ?? 0,
    childCount: rows.filter((f) => f.parentId === row.id).length,
  }));
}

export function buildTree(list: FolderSummary[]): FolderNode[] {
  const map = new Map<string, FolderNode>();
  list.forEach((folder) => map.set(folder.id, { ...folder, children: [] }));
  const roots: FolderNode[] = [];
  list.forEach((folder) => {
    const node = map.get(folder.id)!;
    if (folder.parentId && map.has(folder.parentId)) {
      map.get(folder.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

export async function listDocuments(ownerId: string): Promise<DocSummary[]> {
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.ownerId, ownerId))
    .orderBy(desc(documents.updatedAt));
  if (rows.length === 0) return [];
  const docIds = rows.map((r) => r.id);
  const likeRows = await db
    .select({ documentId: documentLikes.documentId, count: sql<number>`count(*)::int` })
    .from(documentLikes)
    .where(inArray(documentLikes.documentId, docIds))
    .groupBy(documentLikes.documentId);
  const likeMap = new Map(likeRows.map((l) => [l.documentId, Number(l.count)]));
  return rows.map((r) => serializeDoc(r, likeMap.get(r.id) ?? 0));
}

export async function getLikeSummary(documentId: string, actorKey?: string | null) {
  const [countRows, mineRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(documentLikes)
      .where(eq(documentLikes.documentId, documentId)),
    actorKey
      ? db
          .select({ id: documentLikes.id })
          .from(documentLikes)
          .where(and(eq(documentLikes.documentId, documentId), eq(documentLikes.actorKey, actorKey)))
          .limit(1)
      : Promise.resolve([]),
  ]);
  return {
    likeCount: Number(countRows[0]?.count ?? 0),
    liked: Boolean(mineRows[0]),
  };
}

export async function getFolder(folderId: string, ownerId: string) {
  const rows = await db
    .select()
    .from(folders)
    .where(and(eq(folders.id, folderId), eq(folders.ownerId, ownerId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getDocument(documentId: string) {
  const rows = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1);
  return rows[0] ?? null;
}

/** Chain of ancestor folders, root first. */
export async function folderPath(folderId: string | null, ownerId: string) {
  const chain: { id: string; name: string }[] = [];
  let cursor = folderId;
  const guard = new Set<string>();
  while (cursor && !guard.has(cursor)) {
    guard.add(cursor);
    const folder = await getFolder(cursor, ownerId);
    if (!folder) break;
    chain.unshift({ id: folder.id, name: folder.name });
    cursor = folder.parentId;
  }
  return chain;
}

export async function listComments(documentId: string) {
  return db
    .select()
    .from(comments)
    .where(eq(comments.documentId, documentId))
    .orderBy(asc(comments.createdAt));
}

export async function listRevisions(documentId: string, limit = 24) {
  return db
    .select({
      id: revisions.id,
      title: revisions.title,
      authorName: revisions.authorName,
      label: revisions.label,
      createdAt: revisions.createdAt,
    })
    .from(revisions)
    .where(eq(revisions.documentId, documentId))
    .orderBy(desc(revisions.createdAt))
    .limit(limit);
}

export async function listShareLinks(resourceId: string) {
  return db
    .select()
    .from(shareLinks)
    .where(and(eq(shareLinks.resourceId, resourceId), isNull(shareLinks.revokedAt)))
    .orderBy(desc(shareLinks.createdAt));
}

export async function recentRevisions(ownerId: string, limit = 8) {
  const rows = await db
    .select({
      id: revisions.id,
      documentId: revisions.documentId,
      authorName: revisions.authorName,
      title: revisions.title,
      createdAt: revisions.createdAt,
    })
    .from(revisions)
    .innerJoin(documents, eq(documents.id, revisions.documentId))
    .where(eq(documents.ownerId, ownerId))
    .orderBy(desc(revisions.createdAt))
    .limit(limit);
  return rows;
}
