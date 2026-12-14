import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documents, folders, shareLinks } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";
import { randomToken } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const resourceId = new URL(request.url).searchParams.get("resourceId");
  if (!resourceId) return fail("resourceId required.", 422);

  const rows = await db
    .select()
    .from(shareLinks)
    .where(and(eq(shareLinks.resourceId, resourceId), isNull(shareLinks.revokedAt)))
    .orderBy(desc(shareLinks.createdAt));

  return ok({
    links: rows.map((row) => ({
      id: row.id,
      token: row.token,
      permission: row.permission,
      views: row.views,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

/** Mint (or update) the single active link for a resource. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as {
    resourceId?: unknown;
    resourceType?: unknown;
    permission?: unknown;
  };

  const resourceId = typeof body.resourceId === "string" ? body.resourceId : "";
  const resourceType = body.resourceType === "folder" ? "folder" : "document";
  const permission = body.permission === "edit" ? "edit" : "view";

  if (!resourceId) return fail("resourceId required.", 422);

  if (resourceType === "document") {
    const doc = await db.select().from(documents).where(eq(documents.id, resourceId)).limit(1);
    if (!doc[0] || doc[0].ownerId !== auth.id) return fail("Document not found.", 404);
  } else {
    const folder = await db.select().from(folders).where(eq(folders.id, resourceId)).limit(1);
    if (!folder[0] || folder[0].ownerId !== auth.id) return fail("Folder not found.", 404);
  }

  const existing = await db
    .select()
    .from(shareLinks)
    .where(
      and(
        eq(shareLinks.resourceId, resourceId),
        eq(shareLinks.resourceType, resourceType),
        isNull(shareLinks.revokedAt),
      ),
    )
    .orderBy(desc(shareLinks.createdAt))
    .limit(1);

  if (existing[0]) {
    const updated = await db
      .update(shareLinks)
      .set({ permission })
      .where(eq(shareLinks.id, existing[0].id))
      .returning();
    return ok({ link: updated[0], created: false });
  }

  let token = randomToken(14);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const clash = await db.select().from(shareLinks).where(eq(shareLinks.token, token)).limit(1);
    if (!clash[0]) break;
    token = randomToken(14);
  }

  const inserted = await db
    .insert(shareLinks)
    .values({
      token,
      resourceType,
      resourceId,
      permission,
      createdById: auth.id,
      createdByName: auth.name,
    })
    .returning();

  return ok({ link: inserted[0], created: true }, 201);
}
