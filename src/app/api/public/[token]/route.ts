import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { documents, folders, presence, revisions, shareLinks } from "@/db/schema";
import { fail, ok } from "@/lib/api";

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
  }));
}

export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);

  await db
    .update(shareLinks)
    .set({ views: sql`${shareLinks.views} + 1` })
    .where(eq(shareLinks.id, link.id));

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
        views: link.views + 1,
        sharedBy: link.createdByName,
      },
      folder: { id: folder.id, name: folder.name },
      documents: docs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        revision: doc.revision,
        updatedAt: doc.updatedAt.toISOString(),
        preview: doc.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160),
      })),
    });
  }

  const docRows = await db.select().from(documents).where(eq(documents.id, link.resourceId)).limit(1);
  const doc = docRows[0];
  if (!doc) return fail("Document no longer exists.", 404);

  const folderRows = doc.folderId
    ? await db.select().from(folders).where(eq(folders.id, doc.folderId)).limit(1)
    : [];

  const editors = await editorsFor(doc.id);

  return ok({
    link: {
      permission: link.permission,
      resourceType: "document",
      views: link.views + 1,
      sharedBy: link.createdByName,
    },
    document: {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      revision: doc.revision,
      updatedAt: doc.updatedAt.toISOString(),
      createdAt: doc.createdAt.toISOString(),
    },
    folderName: folderRows[0]?.name ?? null,
    editors,
  });
}

/** Edit through a share link that grants "can edit". */
export async function PATCH(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);
  if (link.permission !== "edit") return fail("This link is view-only.", 403);
  if (link.resourceType !== "document") return fail("Folders cannot be edited through a link.", 400);

  const body = (await request.json().catch(() => ({}))) as {
    title?: unknown;
    content?: unknown;
    guestName?: unknown;
    baseRevision?: unknown;
  };

  const docRows = await db.select().from(documents).where(eq(documents.id, link.resourceId)).limit(1);
  const doc = docRows[0];
  if (!doc) return fail("Document no longer exists.", 404);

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
    patch.updatedById = doc.ownerId;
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
        authorId: doc.ownerId,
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

/** Presence heartbeat for people editing through a share link. */
export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const link = await loadLink(token);
  if (!link) return fail("This link was revoked or never existed.", 404);
  if (link.resourceType !== "document") return fail("Nothing to track here.", 400);

  const body = (await request.json().catch(() => ({}))) as {
    guestId?: unknown;
    guestName?: unknown;
    guestColor?: unknown;
    isTyping?: unknown;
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

  await db
    .insert(presence)
    .values({
      documentId: doc.id,
      userId: guestId,
      name: guestName,
      color: guestColor,
      isTyping: body.isTyping === true,
      lastSeenAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [presence.documentId, presence.userId],
      set: { isTyping: body.isTyping === true, lastSeenAt: new Date(), name: guestName },
    });

  return ok({
    guestId,
    editors: await editorsFor(doc.id),
    document: { revision: doc.revision, title: doc.title, updatedAt: doc.updatedAt.toISOString() },
  });
}
