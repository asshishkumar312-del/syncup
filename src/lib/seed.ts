import { db } from "@/db";
import { documents, folders, revisions } from "@/db/schema";

const WELCOME_DOC = `<!-- {"type":"callout"} -->
<h1>Welcome to SyncSpace</h1>
<p>This document is live. Type anywhere in it and your changes save automatically — no button to press. Open the same link in a second browser tab or incognito window and you will see the other cursor appear in the presence rail within a second.</p>
<blockquote>SyncSpace is built on one idea: a folder, a document and a link should be enough to get a team moving.</blockquote>
<h2>What you can do right now</h2>
<ul>
<li>Create <strong>folders</strong> from the sidebar — they nest as deep as you like.</li>
<li>Type <code>/</code> for blocks or <code># </code> for headings, or press <code>⌘/Ctrl + B</code> for bold.</li>
<li>Hit <strong>Share</strong> to mint a link. Choose <em>can view</em> or <em>can edit</em>, then revoke it any time.</li>
<li>Open <strong>Version history</strong> to roll back to any autosave snapshot.</li>
<li>Leave a <strong>comment</strong> or tap <strong>Like</strong> — works for both teammates and incognito guests.</li>
</ul>
<h2>A short checklist</h2>
<p class="task">☐ Rename this document from the header</p>
<p class="task">☐ Create a folder called &quot;Team space&quot;</p>
<p class="task">☐ Copy the share link into an incognito window and edit from there</p>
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
<li><strong>Week 7+</strong> — Persistent accounts, reactions and guest comments.</li>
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

/** Seed a clean starter workspace (folders + docs + initial revisions) for a new user. */
export async function seedWorkspaceForUser(user: { id: string; name: string }): Promise<void> {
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
}
