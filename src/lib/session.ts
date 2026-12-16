import { cookies } from "next/headers";
import { signPayload, verifySignature } from "@/lib/auth";
import { colorForName } from "@/lib/util";

export const SESSION_COOKIE = "syncspace_session";

export type SessionUser = {
  id: string;
  name: string;
  color: string;
  username?: string | null;
  isGuest?: boolean;
};

function encodeSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  return `${payload}.${signPayload(payload)}`;
}

function decodeSession(raw: string): SessionUser | null {
  try {
    if (!raw || !raw.includes(".")) return null;
    const [payload, sig] = raw.split(".");
    if (!payload || !sig || !verifySignature(payload, sig)) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<SessionUser>;
    if (!parsed?.id || !parsed?.name) return null;
    return {
      id: String(parsed.id),
      name: String(parsed.name).slice(0, 40),
      color:
        typeof parsed.color === "string" && parsed.color
          ? parsed.color
          : colorForName(String(parsed.name)),
      username: typeof parsed.username === "string" ? parsed.username : null,
      isGuest: typeof parsed.isGuest === "boolean" ? parsed.isGuest : true,
    };
  } catch {
    return null;
  }
}

export async function readSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value ?? "");
}

export async function writeSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
