import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, folders, revisions } from "@/db/schema";
import { fail, isResponse, ok, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

const BLANK = "<p></p>";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = (await request.json().catch(() => ({}))) as {
    title?: unknown;
    folderId?: unknown;
    content?: unknown;
    cover?: unknown;
    icon?: unknown;
    tags?: unknown;
  };

  const folderId =
    typeof body.folderId === "string" && body.folderId ? body.folderId : null;

  if (folderId) {
    const folder = await db
      .select()
      .from(folders)
      .where(and(eq(folders.id, folderId), eq(folders.ownerId, auth.id)))
      .limit(1);
    if (!folder[0]) return fail("Folder not found.", 404);
  }

  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 160)
      : "Untitled document";
  const content = typeof body.content === "string" ? body.content : BLANK;
  const cover = typeof body.cover === "string" && body.cover.trim() ? body.cover.trim().slice(0, 48) : null;
  const icon = typeof body.icon === "string" && body.icon.trim() ? body.icon.trim().slice(0, 16) : null;
  const tags = typeof body.tags === "string" ? body.tags.trim().slice(0, 200) : "";

  const inserted = await db
    .insert(documents)
    .values({
      title,
      content,
      folderId,
      cover,
      icon,
      tags,
      ownerId: auth.id,
      updatedById: auth.id,
      updatedAt: new Date(),
    })
    .returning();

  const doc = inserted[0];

  await db.insert(revisions).values({
    documentId: doc.id,
    title: doc.title,
    content: doc.content,
    authorId: auth.id,
    authorName: auth.name,
    label: "created",
  });

  return ok(
    {
      document: {
        id: doc.id,
        title: doc.title,
        folderId: doc.folderId,
        cover: doc.cover,
        icon: doc.icon,
        tags: doc.tags,
        revision: doc.revision,
        updatedAt: doc.updatedAt.toISOString(),
      },
    },
    201,
  );
}
