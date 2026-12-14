import { db } from "@/db";
import { documents, folders, revisions, users } from "@/db/schema";
import { clearSessionCookie, writeSessionCookie } from "@/lib/session";
import { colorForName } from "@/lib/util";
import { fail, ok } from "@/lib/api";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

const WELCOME_DOC = `<!-- {"type":"callout"} -->
<h1>Welcome to SyncSpace</h1>
<p>This document is live. Type anywhere in it and your changes save automatically — no button to press. Open the same link in a second browser tab and you will see the other cursor appear in the presence rail within a second.</p>
<blockquote>SyncSpace is built on one idea: a folder, a document and a link should be enough to get a team moving.</blockquote>
<h2>What you can do right now</h2>
<ul>
<li>Create <strong>folders</strong> from the sidebar — they nest as deep as you like.</li>
<li>Write documents with the toolbar above, or press <code>⌘/Ctrl + B</code> for bold.</li>
<li>Hit <strong>Share</strong> to mint a link. Choose <em>can view</em> or <em>can edit</em>, then revoke it any time.</li>
<li>Open <strong>Version history</strong> to roll back to any autosave snapshot.</li>
<li>Leave a <strong>comment</strong> for whoever opens this next.</li>
</ul>
<h2>A short checklist</h2>
<p class="task">☐ Rename this document from the header</p>
<p class="task">☐ Create a folder called &quot;Team space&quot;</p>
<p class="task">☐ Copy the share link into a new tab and edit from there</p>
<h2>Try a code block</h2>
<pre><code>const doc = await syncspace.documents.get(id);
doc.on("change", (patch) =&gt; render(patch));</code></pre>
<hr />
<p>Everything you see here lives in PostgreSQL. Nothing is a mock.</p>`;

const LAUNCH_DOC = `<h1>Q3 Launch Plan</h1>
<p>Owner: Growth · Status: <strong>in review</strong></p>
<h2>1. The one sentence</h2>
<p>SyncSpace gives small teams a shared folder, a real document and a link that actually works — without a six-week rollout.</p>
<h2>2. Milestones</h2>
<ol>
<li><strong>Week 1–2</strong> — Share-link permissions, revoke flow, view counter.</li>
<li><strong>Week 3–4</strong> — Presence cursors and typing indicators.</li>
<li><strong>Week 5–6</strong> — Version history with one-click restore.</li>
<li><strong>Week 7+</strong> — Folder-level links and guest workspaces.</li>
</ol>
<h2>3. Risks</h2>
<blockquote>Two people editing the same paragraph will fight over the last keystroke. Mitigation: revision snapshots every 20 seconds plus a visible conflict banner.</blockquote>
<h2>4. Measures</h2>
<ul>
<li>Time to first shared link &lt; 90 seconds</li>
<li>Weekly documents created per workspace ≥ 6</li>
<li>Share-link revoke rate as a proxy for trust</li>
</ul>`;

const ENG_DOC = `<h1>Engineering onboarding</h1>
<h2>Day one</h2>
<ul>
<li>Get added to the <strong>Engineering</strong> folder.</li>
<li>Read the architecture note, then leave one comment with a question.</li>
<li>Ship a one-line change to any document — docs are code here too.</li>
</ul>
<h2>Conventions</h2>
<pre><code>src/
  app/          routes &amp; server components
  components/   client components
  db/           drizzle schema + client
  lib/          shared helpers</code></pre>
<h2>House rules</h2>
<ol>
<li>Every document has exactly one owner.</li>
<li>Share links are revocable and expire on demand.</li>
<li>No document leaves the workspace without a link someone can audit.</li>
</ol>`;

export async function POST(request: Request) {
  try {
    let payload: { name?: unknown; color?: unknown } = {};
    try {
      payload = (await request.json()) as { name?: unknown; color?: unknown };
    } catch {
      payload = {};
    }

    const rawName = typeof payload.name === "string" ? payload.name.trim() : "";
    if (rawName.length < 2) {
      return fail("Pick a display name with at least 2 characters.", 422);
    }

    const name = rawName.slice(0, 40);
    const color =
      typeof payload.color === "string" && /^#[0-9a-fA-F]{6}$/.test(payload.color)
        ? payload.color
        : colorForName(name);

    const inserted = await db.insert(users).values({ name, color }).returning();
    const user = inserted[0];

    const seededFolders = await db
      .insert(folders)
      .values([
        { name: "Product", ownerId: user.id, parentId: null },
        { name: "Engineering", ownerId: user.id, parentId: null },
        { name: "Go-to-market", ownerId: user.id, parentId: null },
      ])
      .returning();

    const product = seededFolders.find((f) => f.name === "Product")!;
    const engineering = seededFolders.find((f) => f.name === "Engineering")!;

    await db.insert(folders).values([
      { name: "Specs", ownerId: user.id, parentId: product.id },
      { name: "Research", ownerId: user.id, parentId: product.id },
      { name: "Runbooks", ownerId: user.id, parentId: engineering.id },
    ]);

    const created = await db
      .insert(documents)
      .values([
        {
          title: "Welcome to SyncSpace",
          content: WELCOME_DOC,
          folderId: product.id,
          ownerId: user.id,
          starred: true,
          updatedById: user.id,
        },
        {
          title: "Q3 Launch Plan",
          content: LAUNCH_DOC,
          folderId: seededFolders.find((f) => f.name === "Go-to-market")!.id,
          ownerId: user.id,
          updatedById: user.id,
        },
        {
          title: "Engineering onboarding",
          content: ENG_DOC,
          folderId: engineering.id,
          ownerId: user.id,
          updatedById: user.id,
        },
        {
          title: "Scratchpad",
          content: "<p>Drop loose thoughts here before they become a document.</p>",
          folderId: null,
          ownerId: user.id,
          updatedById: user.id,
        },
      ])
      .returning();

    await db.insert(revisions).values(
      created.map((doc) => ({
        documentId: doc.id,
        title: doc.title,
        content: doc.content,
        authorId: user.id,
        authorName: user.name,
        label: "created",
      })),
    );

    await writeSessionCookie({ id: user.id, name: user.name, color: user.color });
    return ok({ user: { id: user.id, name: user.name, color: user.color } }, 201);
  } catch (error) {
    console.error("POST /api/session failed:", error);
    return fail("Could not connect to the database. Check DATABASE_URL configuration.", 500);
  }
}

export async function GET() {
  const existing = await db.select().from(users).limit(1);
  return ok({ seeded: existing.length > 0 });
}

export async function DELETE() {
  await clearSessionCookie();
  return ok({ ok: true });
}

export async function PATCH(request: Request) {
  let payload: { id?: unknown } = {};
  try {
    payload = (await request.json()) as { id?: unknown };
  } catch {
    return fail("Invalid body.", 422);
  }
  if (typeof payload.id !== "string") return fail("A user id is required.", 422);
  const rows = await db.select().from(users).where(eq(users.id, payload.id)).limit(1);
  const found = rows[0];
  if (!found) return fail("User not found.", 404);
  await writeSessionCookie({ id: found.id, name: found.name, color: found.color });
  return ok({ user: found });
}
