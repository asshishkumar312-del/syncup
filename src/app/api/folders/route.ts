import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { folders } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as { name?: unknown; parentId?: unknown };
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!name) return fail("A folder needs a name.", 422);

  const parentId = typeof body.parentId === "string" && body.parentId ? body.parentId : null;
  if (parentId) {
    const parent = await db
      .select()
      .from(folders)
      .where(and(eq(folders.id, parentId), eq(folders.ownerId, auth.id)))
      .limit(1);
    if (!parent[0]) return fail("Parent folder not found.", 404);
  }

  const inserted = await db
    .insert(folders)
    .values({ name, parentId, ownerId: auth.id, updatedAt: new Date() })
    .returning();

  const folder = inserted[0];
  return ok(
    {
      folder: {
        id: folder.id,
        name: folder.name,
        parentId: folder.parentId,
        starred: folder.starred,
        createdAt: folder.createdAt.toISOString(),
        updatedAt: folder.updatedAt.toISOString(),
        ownerId: folder.ownerId,
        docCount: 0,
        childCount: 0,
      },
    },
    201,
  );
}
