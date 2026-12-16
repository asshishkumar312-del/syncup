import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, documents } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

async function loadOwnedDocument(id: string, ownerId: string) {
  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  const doc = rows[0];
  if (!doc || doc.ownerId !== ownerId) return null;
  return doc;
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const rows = await db
    .select()
    .from(comments)
    .where(eq(comments.documentId, id))
    .orderBy(asc(comments.createdAt));

  return ok({ comments: rows });
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const body = (await request.json().catch(() => ({}))) as {
    body?: unknown;
    quote?: unknown;
  };
  const text = typeof body.body === "string" ? body.body.trim().slice(0, 1200) : "";
  if (!text) return fail("Write something first.", 422);
  const quote =
    typeof body.quote === "string" && body.quote.trim()
      ? body.quote.trim().slice(0, 240)
      : null;

  const inserted = await db
    .insert(comments)
    .values({
      documentId: id,
      authorId: auth.id,
      authorName: auth.name,
      authorColor: auth.color,
      body: text,
      quote,
    })
    .returning();

  return ok({ comment: inserted[0] }, 201);
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const body = (await request.json().catch(() => ({}))) as {
    commentId?: unknown;
    resolved?: unknown;
  };
  if (typeof body.commentId !== "string") return fail("commentId required.", 422);

  const updated = await db
    .update(comments)
    .set({ resolved: body.resolved === true })
    .where(and(eq(comments.id, body.commentId), eq(comments.documentId, id)))
    .returning();

  if (!updated[0]) return fail("Comment not found.", 404);
  return ok({ comment: updated[0] });
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await loadOwnedDocument(id, auth.id);
  if (!doc) return fail("Document not found.", 404);

  const commentId = new URL(request.url).searchParams.get("commentId");
  if (!commentId) return fail("commentId required.", 422);

  await db
    .delete(comments)
    .where(and(eq(comments.id, commentId), eq(comments.documentId, id)));
  return ok({ deleted: true });
}
