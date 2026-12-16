import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { comments, documentLikes, documents, presence, revisions, shareLinks } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";
import { folderPath, getDocument, getLikeSummary } from "@/lib/queries";

export const dynamic = "force-dynamic";

const REVISION_WINDOW_MS = 20_000;

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await getDocument(id);
  if (!doc || doc.ownerId !== auth.id) return fail("Document not found.", 404);

  const [path, links, thread, history, likes] = await Promise.all([
    folderPath(doc.folderId, auth.id),
    db
      .select()
      .from(shareLinks)
      .where(and(eq(shareLinks.resourceId, id), isNull(shareLinks.revokedAt)))
      .orderBy(desc(shareLinks.createdAt)),
    db.select().from(comments).where(eq(comments.documentId, id)).orderBy(comments.createdAt),
    db
      .select({
        id: revisions.id,
        title: revisions.title,
        authorName: revisions.authorName,
        label: revisions.label,
        createdAt: revisions.createdAt,
      })
      .from(revisions)
      .where(eq(revisions.documentId, id))
      .orderBy(desc(revisions.createdAt))
      .limit(30),
    getLikeSummary(id, `user:${auth.id}`),
  ]);

  return ok({
    document: {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      folderId: doc.folderId,
      cover: doc.cover,
      icon: doc.icon,
      tags: doc.tags,
      starred: doc.starred,
      revision: doc.revision,
      updatedAt: doc.updatedAt.toISOString(),
      createdAt: doc.createdAt.toISOString(),
      ownerId: doc.ownerId,
      updatedById: doc.updatedById,
      likeCount: likes.likeCount,
      liked: likes.liked,
    },
    path,
    shareLinks: links.map((link) => ({
      id: link.id,
      token: link.token,
      permission: link.permission,
      views: link.views,
      createdAt: link.createdAt.toISOString(),
    })),
    comments: thread.map((c) => ({
      id: c.id,
      authorName: c.authorName,
      authorColor: c.authorColor,
      body: c.body,
      quote: c.quote,
      resolved: c.resolved,
      createdAt: c.createdAt.toISOString(),
    })),
    revisions: history.map((r) => ({
      id: r.id,
      title: r.title,
      authorName: r.authorName,
      label: r.label,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await getDocument(id);
  if (!doc || doc.ownerId !== auth.id) return fail("Document not found.", 404);

  const body = (await request.json().catch(() => ({}))) as {
    title?: unknown;
    content?: unknown;
    starred?: unknown;
    folderId?: unknown;
    cover?: unknown;
    icon?: unknown;
    tags?: unknown;
    baseRevision?: unknown;
    snapshot?: unknown;
  };

  const patch: Partial<typeof documents.$inferInsert> = { updatedAt: new Date() };
  let contentChanged = false;
  let titleChanged = false;
  let metaChanged = false;

  if (typeof body.title === "string") {
    const title = body.title.trim().slice(0, 160) || "Untitled document";
    titleChanged = title !== doc.title;
    patch.title = title;
  }

  if (typeof body.content === "string" && body.content !== doc.content) {
    patch.content = body.content;
    contentChanged = true;
  }

  if (typeof body.starred === "boolean") patch.starred = body.starred;

  if (body.folderId !== undefined) {
    patch.folderId =
      typeof body.folderId === "string" && body.folderId ? body.folderId : null;
  }

  if (body.cover !== undefined) {
    const nextCover =
      typeof body.cover === "string" && body.cover.trim()
        ? body.cover.trim().slice(0, 48)
        : null;
    if (nextCover !== doc.cover) metaChanged = true;
    patch.cover = nextCover;
  }

  if (body.icon !== undefined) {
    const nextIcon =
      typeof body.icon === "string" && body.icon.trim()
        ? body.icon.trim().slice(0, 16)
        : null;
    if (nextIcon !== doc.icon) metaChanged = true;
    patch.icon = nextIcon;
  }

  if (body.tags !== undefined) {
    const nextTags =
      typeof body.tags === "string"
        ? body.tags.trim().slice(0, 200)
        : "";
    if (nextTags !== doc.tags) metaChanged = true;
    patch.tags = nextTags;
  }

  const baseRevision = typeof body.baseRevision === "number" ? body.baseRevision : null;
  const conflict = baseRevision !== null && baseRevision !== doc.revision;

  if (contentChanged || titleChanged || metaChanged) {
    patch.revision = doc.revision + 1;
    patch.updatedById = auth.id;
  }

  const updated = await db.update(documents).set(patch).where(eq(documents.id, id)).returning();
  const next = updated[0];

  if (contentChanged || titleChanged) {
    const recent = await db
      .select({ createdAt: revisions.createdAt })
      .from(revisions)
      .where(eq(revisions.documentId, id))
      .orderBy(desc(revisions.createdAt))
      .limit(1);

    const lastAt = recent[0]?.createdAt?.getTime() ?? 0;
    const forceSnapshot = body.snapshot === true || titleChanged;
    if (forceSnapshot || Date.now() - lastAt > REVISION_WINDOW_MS) {
      await db.insert(revisions).values({
        documentId: id,
        title: next.title,
        content: next.content,
        authorId: auth.id,
        authorName: auth.name,
        label: forceSnapshot ? (body.snapshot ? "checkpoint" : "rename") : "autosave",
      });
    }
  }

  return ok({
    document: {
      id: next.id,
      title: next.title,
      revision: next.revision,
      updatedAt: next.updatedAt.toISOString(),
      starred: next.starred,
      folderId: next.folderId,
      cover: next.cover,
      icon: next.icon,
      tags: next.tags,
    },
    conflict,
    savedAt: next.updatedAt.toISOString(),
  });
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await getDocument(id);
  if (!doc || doc.ownerId !== auth.id) return fail("Document not found.", 404);

  await db.delete(comments).where(eq(comments.documentId, id));
  await db.delete(documentLikes).where(eq(documentLikes.documentId, id));
  await db.delete(presence).where(eq(presence.documentId, id));
  await db.delete(revisions).where(eq(revisions.documentId, id));
  await db
    .update(shareLinks)
    .set({ revokedAt: new Date() })
    .where(and(eq(shareLinks.resourceId, id), isNull(shareLinks.revokedAt)));
  await db.delete(documents).where(eq(documents.id, id));

  return ok({ deleted: true });
}

/** Used by the editor to check whether another tab saved newer content. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as { revision?: unknown; folderId?: unknown };
  const doc = await getDocument(id);
  if (!doc || doc.ownerId !== auth.id) return fail("Document not found.", 404);

  const rows = await db
    .select({ id: revisions.id, createdAt: revisions.createdAt })
    .from(revisions)
    .where(and(eq(revisions.documentId, id), gt(revisions.createdAt, new Date(Date.now() - 60_000))));

  return ok({
    revision: doc.revision,
    updatedAt: doc.updatedAt.toISOString(),
    title: doc.title,
    newerThan: typeof body.revision === "number" ? doc.revision > body.revision : false,
    recentSnapshots: rows.length,
  });
}
