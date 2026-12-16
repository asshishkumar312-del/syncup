import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { comments, documents, folders, shareLinks } from "@/db/schema";
import { SharedDocView } from "@/components/share/SharedDocView";
import { SharedFolderView } from "@/components/share/SharedFolderView";
import { getLikeSummary } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const rows = await db.select().from(shareLinks).where(eq(shareLinks.token, token)).limit(1);
  const link = rows[0];

  if (!link || link.revokedAt) {
    return <LinkDead reason={!link ? "This link does not exist." : "This link was revoked."} />;
  }

  await db
    .update(shareLinks)
    .set({ views: link.views + 1 })
    .where(eq(shareLinks.id, link.id));

  if (link.resourceType === "folder") {
    const folderRows = await db.select().from(folders).where(eq(folders.id, link.resourceId)).limit(1);
    const folder = folderRows[0];
    if (!folder) return <LinkDead reason="The folder behind this link was deleted." />;

    const docs = await db
      .select({
        id: documents.id,
        title: documents.title,
        content: documents.content,
        revision: documents.revision,
        updatedAt: documents.updatedAt,
        starred: documents.starred,
      })
      .from(documents)
      .where(eq(documents.folderId, folder.id))
      .orderBy(desc(documents.updatedAt));

    return (
      <SharedFolderView
        token={token}
        folderName={folder.name}
        permission={link.permission === "edit" ? "edit" : "view"}
        sharedBy={link.createdByName}
        views={link.views + 1}
        documents={docs.map((doc) => ({
          id: doc.id,
          title: doc.title,
          content: doc.content,
          revision: doc.revision,
          updatedAt: doc.updatedAt.toISOString(),
          starred: doc.starred,
        }))}
      />
    );
  }

  const docRows = await db
    .select()
    .from(documents)
    .where(eq(documents.id, link.resourceId))
    .limit(1);
  const doc = docRows[0];
  if (!doc) return <LinkDead reason="The document behind this link was deleted." />;

  const [folderRows, activeShares, thread, likes] = await Promise.all([
    doc.folderId
      ? db.select().from(folders).where(eq(folders.id, doc.folderId)).limit(1)
      : Promise.resolve([]),
    db
      .select({ id: shareLinks.id })
      .from(shareLinks)
      .where(and(eq(shareLinks.createdById, link.createdById), isNull(shareLinks.revokedAt))),
    db.select().from(comments).where(eq(comments.documentId, doc.id)).orderBy(asc(comments.createdAt)),
    getLikeSummary(doc.id, null),
  ]);

  return (
    <SharedDocView
      key={doc.id}
      token={token}
      permission={link.permission === "edit" ? "edit" : "view"}
      sharedBy={link.createdByName}
      views={link.views + 1}
      folderName={folderRows[0]?.name ?? null}
      document={{
        id: doc.id,
        title: doc.title,
        content: doc.content,
        cover: doc.cover,
        icon: doc.icon,
        tags: doc.tags,
        revision: doc.revision,
        updatedAt: doc.updatedAt.toISOString(),
        createdAt: doc.createdAt.toISOString(),
      }}
      initialComments={thread.map((c) => ({
        id: c.id,
        authorName: c.authorName,
        authorColor: c.authorColor,
        body: c.body,
        quote: c.quote,
        resolved: c.resolved,
        createdAt: c.createdAt.toISOString(),
      }))}
      initialLikeCount={likes.likeCount}
      linkCount={activeShares.length}
    />
  );
}

function LinkDead({ reason }: { reason: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-paper px-6">
      <div className="max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-danger/10 text-danger">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="4.8" y="10.4" width="14.4" height="9.4" rx="2" />
            <path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" strokeLinecap="round" />
          </svg>
        </span>
        <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-ink">Link unavailable</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{reason}</p>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          The owner can mint a fresh token from the document&apos;s Share panel — revoked tokens never
          resolve again.
        </p>
      </div>
    </main>
  );
}
