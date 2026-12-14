import { ImageResponse } from "next/og";

export const alt = "SyncSpace — Shared folders, documents and real-time collaboration";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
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
          background: "linear-gradient(135deg, #101616 0%, #0d1d1c 55%, #161412 100%)",
          color: "#f6f4ef",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "#0f766e",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
              color: "#ffffff",
            }}
          >
            S
          </div>
          <span style={{ fontSize: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            SyncSpace
          </span>
          <span
            style={{
              marginLeft: "auto",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid #283836",
              background: "#172322",
              fontSize: "18px",
              color: "#2dd4bf",
            }}
          >
            Live collaborative workspace
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "68px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
            }}
          >
            A folder, a document, and a link that works.
          </div>
          <div style={{ fontSize: "26px", color: "#b8c2bf", lineHeight: 1.4 }}>
            Nested folders, live presence cursors, version history, and instant revocable links — backed by PostgreSQL.
          </div>
        </div>

        <div style={{ display: "flex", gap: "28px", fontSize: "20px", color: "#7f8b88" }}>
          <span>Zero-signup guest links</span>
          <span>·</span>
          <span>Cmd+K command palette</span>
          <span>·</span>
          <span>Slash blocks &amp; Markdown export</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
