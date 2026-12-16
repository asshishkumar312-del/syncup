import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { comments, documentLikes, documents, folders, presence, revisions, shareLinks } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

async function loadFolder(id: string, ownerId: string) {
  const rows = await db
    .select()
    .from(folders)
    .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId)))
    .limit(1);
  return rows[0] ?? null;
}

/** Walk down from a folder and collect every descendant id (cycle-safe). */
async function collectDescendants(rootId: string, ownerId: string): Promise<string[]> {
  const all = await db.select().from(folders).where(eq(folders.ownerId, ownerId));
  const byParent = new Map<string, string[]>();
  for (const folder of all) {
    if (!folder.parentId) continue;
    const bucket = byParent.get(folder.parentId) ?? [];
    bucket.push(folder.id);
    byParent.set(folder.parentId, bucket);
  }
  const out: string[] = [];
  const queue = [rootId];
  const seen = new Set<string>([rootId]);
  while (queue.length) {
    const current = queue.shift()!;
    for (const child of byParent.get(current) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      out.push(child);
      queue.push(child);
    }
  }
  return out;
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const folder = await loadFolder(id, auth.id);
  if (!folder) return fail("Folder not found.", 404);

  const body = (await request.json().catch(() => ({}))) as {
    name?: unknown;
    starred?: unknown;
    parentId?: unknown;
  };

  const patch: Partial<typeof folders.$inferInsert> = { updatedAt: new Date() };

  if (typeof body.name === "string") {
    const name = body.name.trim().slice(0, 80);
    if (!name) return fail("A folder needs a name.", 422);
    patch.name = name;
  }

  if (typeof body.starred === "boolean") patch.starred = body.starred;

  if (body.parentId !== undefined) {
    if (body.parentId === null || body.parentId === "") {
      patch.parentId = null;
    } else if (typeof body.parentId === "string") {
      if (body.parentId === id) return fail("A folder cannot contain itself.", 422);
      const descendants = await collectDescendants(id, auth.id);
      if (descendants.includes(body.parentId)) {
        return fail("You cannot move a folder inside one of its own subfolders.", 422);
      }
      const target = await loadFolder(body.parentId, auth.id);
      if (!target) return fail("Target folder not found.", 404);
      patch.parentId = body.parentId;
    }
  }

  const updated = await db.update(folders).set(patch).where(eq(folders.id, id)).returning();
  return ok({ folder: updated[0] });
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const folder = await loadFolder(id, auth.id);
  if (!folder) return fail("Folder not found.", 404);

  const descendants = await collectDescendants(id, auth.id);
  const allIds = [id, ...descendants];

  const docsInTree = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.ownerId, auth.id), inArray(documents.folderId, allIds)));
  const docIds = docsInTree.map((d) => d.id);

  if (docIds.length > 0) {
    await db.delete(comments).where(inArray(comments.documentId, docIds));
    await db.delete(documentLikes).where(inArray(documentLikes.documentId, docIds));
    await db.delete(revisions).where(inArray(revisions.documentId, docIds));
    await db.delete(presence).where(inArray(presence.documentId, docIds));
  }
  await db
    .update(shareLinks)
    .set({ revokedAt: new Date() })
    .where(and(inArray(shareLinks.resourceId, [...allIds, ...docIds]), isNull(shareLinks.revokedAt)));
  await db.delete(documents).where(inArray(documents.folderId, allIds));
  await db.delete(folders).where(inArray(folders.id, allIds));

  return ok({ deleted: allIds.length });
}
