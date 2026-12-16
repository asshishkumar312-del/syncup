import { and, asc, desc, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { comments, documentLikes, documents, folders, presence, revisions, shareLinks, users } from "@/db/schema";
import { fail, ok } from "@/lib/api";
import { getLikeSummary } from "@/lib/queries";
import { readSession, writeSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

const STALE_MS = 12_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadLink(token: string) {
  const rows = await db.select().from(shareLinks).where(eq(shareLinks.token, token)).limit(1);
  const link = rows[0];
  if (!link || link.revokedAt) return null;
  return link;
}

async function editorsFor(documentId: string) {
  const cutoff = new Date(Date.now() - STALE_MS);
  await db.delete(presence).where(lt(presence.lastSeenAt, cutoff));
  const rows = await db
    .select()
    .from(presence)
    .where(and(eq(presence.documentId, documentId), gt(presence.lastSeenAt, cutoff)));
  return rows.map((row) => ({
    id: row.userId,
    name: row.name,
    color: row.color,
    isTyping: row.isTyping,
    cursorOffset: row.cursorOffset,
  }));
}

async function commentsFor(documentId: string) {
  const rows = await db
    .select()
    .from(comments)
    .where(eq(comments.documentId, documentId))
    .orderBy(asc(comments.createdAt));
  return rows.map((c) => ({
    id: c.id,
    authorName: c.authorName,
    authorColor: c.authorColor,
    body: c.body,
    quote: c.quote,
    resolved: c.resolved,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function GET(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);

  const url = new URL(request.url);
  const isSync = url.searchParams.get("sync") === "1";
  const visitorId = url.searchParams.get("visitorId");
  const actorKey = visitorId && UUID_RE.test(visitorId) ? `guest:${visitorId}` : null;

  if (!isSync) {
    await db
      .update(shareLinks)
      .set({ views: sql`${shareLinks.views} + 1` })
      .where(eq(shareLinks.id, link.id));
  }

  if (link.resourceType === "folder") {
    const folderRows = await db.select().from(folders).where(eq(folders.id, link.resourceId)).limit(1);
    const folder = folderRows[0];
    if (!folder) return fail("Folder no longer exists.", 404);
    const docs = await db
      .select({
        id: documents.id,
        title: documents.title,
        content: documents.content,
        updatedAt: documents.updatedAt,
        revision: documents.revision,
      })
      .from(documents)
      .where(eq(documents.folderId, folder.id))
      .orderBy(desc(documents.updatedAt));

    return ok({
      link: {
        permission: link.permission,
        resourceType: "folder",
        views: isSync ? link.views : link.views + 1,
        sharedBy: link.createdByName,
      },
      folder: { id: folder.id, name: folder.name },
      documents: docs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        content: doc.content,
        revision: doc.revision,
        updatedAt: doc.updatedAt.toISOString(),
        preview: doc.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160),
      })),
    });
  }

  const docRows = await db.select().from(documents).where(eq(documents.id, link.resourceId)).limit(1);
  const doc = docRows[0];
  if (!doc) return fail("Document no longer exists.", 404);

  const [folderRows, editors, thread, likes] = await Promise.all([
    doc.folderId
      ? db.select().from(folders).where(eq(folders.id, doc.folderId)).limit(1)
      : Promise.resolve([]),
    editorsFor(doc.id),
    commentsFor(doc.id),
    getLikeSummary(doc.id, actorKey),
  ]);

  return ok({
    link: {
      permission: link.permission,
      resourceType: "document",
      views: isSync ? link.views : link.views + 1,
      sharedBy: link.createdByName,
    },
    document: {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      cover: doc.cover,
      icon: doc.icon,
      tags: doc.tags,
      revision: doc.revision,
      updatedAt: doc.updatedAt.toISOString(),
      createdAt: doc.createdAt.toISOString(),
    },
    folderName: folderRows[0]?.name ?? null,
    editors,
    comments: thread,
    likeCount: likes.likeCount,
    liked: likes.liked,
  });
}

/** Edit through a share link that grants "can edit" (supports document links and docs inside editable folder links). */
export async function PATCH(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);
  if (link.permission !== "edit") return fail("This link is view-only.", 403);

  const body = (await request.json().catch(() => ({}))) as {
    documentId?: unknown;
    title?: unknown;
    content?: unknown;
    guestId?: unknown;
    guestName?: unknown;
    baseRevision?: unknown;
  };

  let targetDocId = link.resourceId;
  if (link.resourceType === "folder") {
    if (typeof body.documentId !== "string" || !UUID_RE.test(body.documentId)) {
      return fail("documentId is required to edit inside a shared folder.", 400);
    }
    targetDocId = body.documentId;
  }

  const docRows = await db.select().from(documents).where(eq(documents.id, targetDocId)).limit(1);
  const doc = docRows[0];
  if (!doc) return fail("Document no longer exists.", 404);
  if (link.resourceType === "folder" && doc.folderId !== link.resourceId) {
    return fail("Document is not in this shared folder.", 403);
  }

  const guestId =
    typeof body.guestId === "string" && UUID_RE.test(body.guestId) ? body.guestId : null;

  const patch: Partial<typeof documents.$inferInsert> = { updatedAt: new Date() };
  let changed = false;

  if (typeof body.title === "string") {
    const title = body.title.trim().slice(0, 160) || "Untitled document";
    if (title !== doc.title) {
      patch.title = title;
      changed = true;
    }
  }
  if (typeof body.content === "string" && body.content !== doc.content) {
    patch.content = body.content;
    changed = true;
  }

  const conflict =
    typeof body.baseRevision === "number" && body.baseRevision !== doc.revision;

  if (changed) {
    patch.revision = doc.revision + 1;
    patch.updatedById = guestId ?? doc.ownerId;
  }

  const updated = await db.update(documents).set(patch).where(eq(documents.id, doc.id)).returning();
  const next = updated[0];

  if (changed) {
    const guestName =
      typeof body.guestName === "string" && body.guestName.trim()
        ? body.guestName.trim().slice(0, 40)
        : "Shared-link visitor";
    const last = await db
      .select({ createdAt: revisions.createdAt })
      .from(revisions)
      .where(eq(revisions.documentId, doc.id))
      .orderBy(desc(revisions.createdAt))
      .limit(1);
    const lastAt = last[0]?.createdAt?.getTime() ?? 0;
    if (Date.now() - lastAt > 20_000) {
      await db.insert(revisions).values({
        documentId: doc.id,
        title: next.title,
        content: next.content,
        authorId: guestId ?? doc.ownerId,
        authorName: `${guestName} (via link)`,
        label: "link-edit",
      });
    }
  }

  return ok({
    document: {
      id: next.id,
      title: next.title,
      content: next.content,
      revision: next.revision,
      updatedAt: next.updatedAt.toISOString(),
    },
    conflict,
  });
}

/** Presence heartbeat, like toggle, and guest comments for share-link visitors (works in incognito). */
export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);
  if (link.resourceType !== "document") return fail("Nothing to track here.", 400);

  const body = (await request.json().catch(() => ({}))) as {
    action?: unknown;
    body?: unknown;
    quote?: unknown;
    guestId?: unknown;
    guestName?: unknown;
    guestColor?: unknown;
    isTyping?: unknown;
    cursorOffset?: unknown;
  };

  const docRows = await db.select().from(documents).where(eq(documents.id, link.resourceId)).limit(1);
  const doc = docRows[0];
  if (!doc) return fail("Document no longer exists.", 404);

  const guestId =
    typeof body.guestId === "string" && UUID_RE.test(body.guestId)
      ? body.guestId
      : crypto.randomUUID();
  const guestName =
    typeof body.guestName === "string" && body.guestName.trim()
      ? body.guestName.trim().slice(0, 40)
      : "Guest";
  const guestColor =
    typeof body.guestColor === "string" && /^#[0-9a-fA-F]{6}$/.test(body.guestColor)
      ? body.guestColor
      : "#b4531f";

  if (body.action === "like") {
    const actorKey = `guest:${guestId}`;
    const existing = await db
      .select({ id: documentLikes.id })
      .from(documentLikes)
      .where(and(eq(documentLikes.documentId, doc.id), eq(documentLikes.actorKey, actorKey)))
      .limit(1);
    if (existing[0]) {
      await db.delete(documentLikes).where(eq(documentLikes.id, existing[0].id));
    } else {
      await db.insert(documentLikes).values({
        documentId: doc.id,
        actorKey,
        actorName: guestName,
      });
    }
    const likes = await getLikeSummary(doc.id, actorKey);
    return ok({ guestId, ...likes });
  }

  if (body.action === "clone") {
    const existingSession = await readSession();
    const existingUser = existingSession
      ? await db.select().from(users).where(eq(users.id, existingSession.id)).limit(1)
      : [];

    let owner = existingUser[0] ?? null;
    let createdUser = false;

    if (!owner) {
      const insertedUser = await db
        .insert(users)
        .values({ name: guestName, color: guestColor, isGuest: true })
        .returning();
      owner = insertedUser[0];
      createdUser = true;
      await writeSessionCookie({
        id: owner.id,
        name: owner.name,
        color: owner.color,
        username: null,
        isGuest: true,
      });
    }

    const clonedTitle = `${doc.title} (copy)`.slice(0, 160);
    const insertedDoc = await db
      .insert(documents)
      .values({
        title: clonedTitle,
        content: doc.content,
        cover: doc.cover,
        icon: doc.icon,
        tags: doc.tags,
        folderId: null,
        ownerId: owner.id,
        updatedById: owner.id,
        updatedAt: new Date(),
      })
      .returning();

    const cloned = insertedDoc[0];
    await db.insert(revisions).values({
      documentId: cloned.id,
      title: cloned.title,
      content: cloned.content,
      authorId: owner.id,
      authorName: owner.name,
      label: "cloned",
    });

    return ok({ documentId: cloned.id, title: cloned.title, createdUser }, 201);
  }

  if (body.action === "comment") {
    if (link.permission !== "edit") {
      return fail("Comments are disabled on view-only links.", 403);
    }
    const text = typeof body.body === "string" ? body.body.trim().slice(0, 1200) : "";
    if (!text) return fail("Write something first.", 422);
    const quote =
      typeof body.quote === "string" && body.quote.trim()
        ? body.quote.trim().slice(0, 240)
        : null;

    const inserted = await db
      .insert(comments)
      .values({
        documentId: doc.id,
        authorId: guestId,
        authorName: `${guestName} (guest)`,
        authorColor: guestColor,
        body: text,
        quote,
      })
      .returning();

    return ok(
      {
        guestId,
        comment: {
          id: inserted[0].id,
          authorName: inserted[0].authorName,
          authorColor: inserted[0].authorColor,
          body: inserted[0].body,
          quote: inserted[0].quote,
          resolved: inserted[0].resolved,
          createdAt: inserted[0].createdAt.toISOString(),
        },
        comments: await commentsFor(doc.id),
      },
      201,
    );
  }

  const hasOffset = typeof body.cursorOffset === "number" && Number.isFinite(body.cursorOffset);
  const cursorOffset = hasOffset
    ? Math.max(0, Math.min(200_000, Math.round(body.cursorOffset as number)))
    : undefined;

  await db
    .insert(presence)
    .values({
      documentId: doc.id,
      userId: guestId,
      name: guestName,
      color: guestColor,
      isTyping: body.isTyping === true,
      cursorOffset: cursorOffset ?? null,
      lastSeenAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [presence.documentId, presence.userId],
      set: {
        isTyping: body.isTyping === true,
        ...(cursorOffset !== undefined ? { cursorOffset } : {}),
        lastSeenAt: new Date(),
        name: guestName,
      },
    });

  const [editors, thread, likes] = await Promise.all([
    editorsFor(doc.id),
    commentsFor(doc.id),
    getLikeSummary(doc.id, `guest:${guestId}`),
  ]);

  return ok({
    guestId,
    editors,
    comments: thread,
    likeCount: likes.likeCount,
    liked: likes.liked,
    document: { revision: doc.revision, title: doc.title, updatedAt: doc.updatedAt.toISOString() },
  });
}
