import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { documentLikes, documents } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

async function countLikes(documentId: string, actorKey: string) {
  const [countRows, mineRows] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(documentLikes)
      .where(eq(documentLikes.documentId, documentId)),
    db
      .select({ id: documentLikes.id })
      .from(documentLikes)
      .where(and(eq(documentLikes.documentId, documentId), eq(documentLikes.actorKey, actorKey)))
      .limit(1),
  ]);
  return {
    likeCount: Number(countRows[0]?.count ?? 0),
    liked: Boolean(mineRows[0]),
  };
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc[0] || doc[0].ownerId !== auth.id) return fail("Document not found.", 404);

  return ok(await countLikes(id, `user:${auth.id}`));
}

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const doc = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc[0] || doc[0].ownerId !== auth.id) return fail("Document not found.", 404);

  const actorKey = `user:${auth.id}`;
  const existing = await db
    .select({ id: documentLikes.id })
    .from(documentLikes)
    .where(and(eq(documentLikes.documentId, id), eq(documentLikes.actorKey, actorKey)))
    .limit(1);

  if (existing[0]) {
    await db.delete(documentLikes).where(eq(documentLikes.id, existing[0].id));
  } else {
    await db.insert(documentLikes).values({
      documentId: id,
      actorKey,
      actorName: auth.name,
    });
  }

  return ok(await countLikes(id, actorKey));
}
