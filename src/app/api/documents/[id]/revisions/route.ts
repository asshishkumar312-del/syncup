import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, revisions } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const url = new URL(request.url);
  const revisionId = url.searchParams.get("revisionId");

  const doc = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc[0] || doc[0].ownerId !== auth.id) return fail("Document not found.", 404);

  if (revisionId) {
    const rows = await db
      .select()
      .from(revisions)
      .where(and(eq(revisions.id, revisionId), eq(revisions.documentId, id)))
      .limit(1);
    if (!rows[0]) return fail("Version not found.", 404);
    return ok({
      revision: {
        id: rows[0].id,
        title: rows[0].title,
        content: rows[0].content,
        authorName: rows[0].authorName,
        label: rows[0].label,
        createdAt: rows[0].createdAt.toISOString(),
      },
    });
  }

  const list = await db
    .select()
    .from(revisions)
    .where(eq(revisions.documentId, id))
    .orderBy(desc(revisions.createdAt))
    .limit(40);

  return ok({
    revisions: list.map((r) => ({
      id: r.id,
      title: r.title,
      authorName: r.authorName,
      label: r.label,
      createdAt: r.createdAt.toISOString(),
      words: r.content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length,
    })),
  });
}

/** Roll the document back to an earlier snapshot (kept as its own version). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as { revisionId?: unknown };
  if (typeof body.revisionId !== "string") return fail("revisionId required.", 422);

  const doc = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc[0] || doc[0].ownerId !== auth.id) return fail("Document not found.", 404);

  const target = await db
    .select()
    .from(revisions)
    .where(and(eq(revisions.id, body.revisionId), eq(revisions.documentId, id)))
    .limit(1);
  if (!target[0]) return fail("Version not found.", 404);

  const snapshot = target[0];

  await db.insert(revisions).values({
    documentId: id,
    title: doc[0].title,
    content: doc[0].content,
    authorId: auth.id,
    authorName: auth.name,
    label: "before-restore",
  });

  const updated = await db
    .update(documents)
    .set({
      title: snapshot.title,
      content: snapshot.content,
      revision: doc[0].revision + 1,
      updatedById: auth.id,
      updatedAt: new Date(),
    })
    .where(eq(documents.id, id))
    .returning();

  await db.insert(revisions).values({
    documentId: id,
    title: snapshot.title,
    content: snapshot.content,
    authorId: auth.id,
    authorName: auth.name,
    label: "restored",
  });

  return ok({
    document: {
      id: updated[0].id,
      title: updated[0].title,
      content: updated[0].content,
      revision: updated[0].revision,
      updatedAt: updated[0].updatedAt.toISOString(),
    },
    restoredFrom: snapshot.createdAt.toISOString(),
  });
}
