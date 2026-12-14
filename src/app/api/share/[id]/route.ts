import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { shareLinks } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as { permission?: unknown };
  if (body.permission !== "view" && body.permission !== "edit") {
    return fail("Permission must be 'view' or 'edit'.", 422);
  }

  const updated = await db
    .update(shareLinks)
    .set({ permission: body.permission })
    .where(and(eq(shareLinks.id, id), eq(shareLinks.createdById, auth.id)))
    .returning();

  const link = updated[0];
  if (!link) return fail("Link not found.", 404);
  return ok({ link });
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const updated = await db
    .update(shareLinks)
    .set({ revokedAt: new Date() })
    .where(and(eq(shareLinks.id, id), eq(shareLinks.createdById, auth.id)))
    .returning();

  const link = updated[0];
  if (!link) return fail("Link not found.", 404);
  return ok({ revoked: true, id });
}
