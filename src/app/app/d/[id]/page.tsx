import { notFound, redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { comments, documents, revisions, shareLinks } from "@/db/schema";
import { EditorView, type EditorBundle } from "@/components/workspace/EditorView";
import { folderPath, getLikeSummary } from "@/lib/queries";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await readSession();
  if (!user) redirect("/");

  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  const doc = rows[0];
  if (!doc || doc.ownerId !== user.id) notFound();

  const [path, links, thread, history, likes] = await Promise.all([
    folderPath(doc.folderId, user.id),
    db
      .select()
      .from(shareLinks)
      .where(and(eq(shareLinks.resourceId, id), isNull(shareLinks.revokedAt)))
      .orderBy(desc(shareLinks.createdAt)),
    db.select().from(comments).where(eq(comments.documentId, id)).orderBy(comments.createdAt),
    db
      .select()
      .from(revisions)
      .where(eq(revisions.documentId, id))
      .orderBy(desc(revisions.createdAt))
      .limit(30),
    getLikeSummary(id, `user:${user.id}`),
  ]);

  const bundle: EditorBundle = {
    document: {
      id: doc.id,
      title: doc.title,
      content: doc.content,
      folderId: doc.folderId,
      cover: doc.cover,
      icon: doc.icon,
      tags: doc.tags,
      starred: doc.starred,
      revision: doc.revision,
      updatedAt: doc.updatedAt.toISOString(),
      createdAt: doc.createdAt.toISOString(),
      ownerId: doc.ownerId,
      updatedById: doc.updatedById,
      likeCount: likes.likeCount,
      liked: likes.liked,
    },
    path,
    shareLinks: links.map((link) => ({
      id: link.id,
      token: link.token,
      permission: link.permission,
      views: link.views,
      createdAt: link.createdAt.toISOString(),
    })),
    comments: thread.map((comment) => ({
      id: comment.id,
      authorName: comment.authorName,
      authorColor: comment.authorColor,
      body: comment.body,
      quote: comment.quote,
      resolved: comment.resolved,
      createdAt: comment.createdAt.toISOString(),
    })),
    revisions: history.map((revision) => ({
      id: revision.id,
      title: revision.title,
      authorName: revision.authorName,
      label: revision.label,
      createdAt: revision.createdAt.toISOString(),
    })),
  };

  return <EditorView key={doc.id} bundle={bundle} />;
}
