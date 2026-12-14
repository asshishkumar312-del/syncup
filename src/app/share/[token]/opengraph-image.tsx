import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import { db } from "@/db";
import { documents, folders, shareLinks } from "@/db/schema";

export const dynamic = "force-dynamic";
export const alt = "SyncSpace shared document or folder";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let heading = "Shared on SyncSpace";
  let badge = "Shared link";
  let subtitle = "Open to view or collaborate in real time.";

  try {
    const rows = await db.select().from(shareLinks).where(eq(shareLinks.token, token)).limit(1);
    const link = rows[0];
    if (link && !link.revokedAt) {
      badge = `${link.resourceType === "folder" ? "Folder" : "Document"} · can ${link.permission}`;
      subtitle = `Shared by ${link.createdByName} · ${link.views} opens`;
      if (link.resourceType === "folder") {
        const folderRows = await db.select().from(folders).where(eq(folders.id, link.resourceId)).limit(1);
        if (folderRows[0]) heading = folderRows[0].name;
      } else {
        const docRows = await db.select().from(documents).where(eq(documents.id, link.resourceId)).limit(1);
        if (docRows[0]) heading = docRows[0].title;
      }
    } else {
      badge = "Link unavailable";
      heading = "This share link was revoked";
    }
  } catch {
    /* keep safe fallback card */
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#f6f4ef",
          color: "#121716",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "14px",
              background: "#101616",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2dd4bf",
              fontSize: "24px",
              fontWeight: 800,
            }}
          >
            S
          </div>
          <span style={{ fontSize: "28px", fontWeight: 700 }}>SyncSpace</span>
          <span
            style={{
              marginLeft: "auto",
              padding: "8px 18px",
              borderRadius: "999px",
              background: "#dcf0ec",
              color: "#0a5852",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            {badge}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            padding: "44px 48px",
            borderRadius: "28px",
            background: "#ffffff",
            border: "2px solid #dedad0",
          }}
        >
          <div style={{ fontSize: "56px", fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.025em" }}>
            {heading.slice(0, 72)}
          </div>
          <div style={{ fontSize: "24px", color: "#706c64" }}>{subtitle}</div>
        </div>

        <div style={{ display: "flex", fontSize: "20px", color: "#706c64" }}>
          Instant collaboration · No account required
        </div>
      </div>
    ),
    { ...size },
  );
}
