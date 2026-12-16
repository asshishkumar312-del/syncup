import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { documents, presence } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

const STALE_MS = 12_000;

async function loadOwnedDocument(id: string, ownerId: string) {
  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  const doc = rows[0];
  if (!doc || doc.ownerId !== ownerId) return null;
  return doc;
}

async function activeEditors(documentId: string) {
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
    lastSeenAt: row.lastSeenAt.toISOString(),
  }));
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const editors = await activeEditors(id);
  return ok({
    editors,
    document: {
      revision: doc.revision,
      title: doc.title,
      updatedAt: doc.updatedAt.toISOString(),
      updatedById: doc.updatedById,
    },
  });
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const body = (await request.json().catch(() => ({}))) as {
    isTyping?: unknown;
    cursorOffset?: unknown;
  };
  const isTyping = body.isTyping === true;
  const hasOffset = typeof body.cursorOffset === "number" && Number.isFinite(body.cursorOffset);
  const cursorOffset = hasOffset
    ? Math.max(0, Math.min(200_000, Math.round(body.cursorOffset as number)))
    : undefined;

  await db
    .insert(presence)
    .values({
      documentId: id,
      userId: auth.id,
      name: auth.name,
      color: auth.color,
      isTyping,
      cursorOffset: cursorOffset ?? null,
      lastSeenAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [presence.documentId, presence.userId],
      set: {
        isTyping,
        ...(cursorOffset !== undefined ? { cursorOffset } : {}),
        lastSeenAt: new Date(),
        name: auth.name,
        color: auth.color,
      },
    });

  const editors = await activeEditors(id);
  return ok({
    editors,
    document: {
      revision: doc.revision,
      title: doc.title,
      updatedAt: doc.updatedAt.toISOString(),
      updatedById: doc.updatedById,
    },
  });
}
