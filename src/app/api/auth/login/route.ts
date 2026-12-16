import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, ok } from "@/lib/api";
import { normalizeUsername, verifyPassword } from "@/lib/auth";
import { writeSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      username?: unknown;
      password?: unknown;
    };

    const username = normalizeUsername(body.username);
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !password) {
      return fail("Enter your username and password.", 422);
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    const user = rows[0];

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return fail("Invalid username or password.", 401);
    }

    await writeSessionCookie({
      id: user.id,
      name: user.name,
      color: user.color,
      username: user.username,
      isGuest: false,
    });

    return ok({
      user: {
        id: user.id,
        name: user.name,
        color: user.color,
        username: user.username,
        isGuest: false,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);
    return fail("Could not sign in. Please try again.", 500);
  }
}
