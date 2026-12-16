import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, ok } from "@/lib/api";
import { hashPassword, normalizeUsername } from "@/lib/auth";
import { seedWorkspaceForUser } from "@/lib/seed";
import { readSession, writeSessionCookie } from "@/lib/session";
import { colorForName } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      name?: unknown;
      username?: unknown;
      password?: unknown;
      color?: unknown;
      upgradeGuest?: unknown;
    };

    const username = normalizeUsername(body.username);
    if (!username) {
      return fail("Username must be 3–32 characters (letters, numbers, ., _, -).", 422);
    }

    const password = typeof body.password === "string" ? body.password : "";
    if (password.length < 6) {
      return fail("Password must be at least 6 characters.", 422);
    }

    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const name = (rawName.length >= 2 ? rawName : username).slice(0, 40);
    const color =
      typeof body.color === "string" && /^#[0-9a-fA-F]{6}$/.test(body.color)
        ? body.color
        : colorForName(name);

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    if (existing[0]) {
      return fail("That username is already taken — try signing in instead.", 409);
    }

    const passwordHash = hashPassword(password);
    const currentSession = body.upgradeGuest === true ? await readSession() : null;

    if (currentSession?.isGuest) {
      const updated = await db
        .update(users)
        .set({
          name,
          username,
          passwordHash,
          isGuest: false,
          color,
        })
        .where(eq(users.id, currentSession.id))
        .returning();

      if (updated[0]) {
        const u = updated[0];
        await writeSessionCookie({
          id: u.id,
          name: u.name,
          color: u.color,
          username: u.username,
          isGuest: false,
        });
        return ok(
          {
            user: { id: u.id, name: u.name, color: u.color, username: u.username, isGuest: false },
            upgraded: true,
          },
          200,
        );
      }
    }

    const inserted = await db
      .insert(users)
      .values({
        name,
        username,
        passwordHash,
        isGuest: false,
        color,
      })
      .returning();
    const user = inserted[0];

    await seedWorkspaceForUser({ id: user.id, name: user.name });
    await writeSessionCookie({
      id: user.id,
      name: user.name,
      color: user.color,
      username: user.username,
      isGuest: false,
    });

    return ok(
      {
        user: {
          id: user.id,
          name: user.name,
          color: user.color,
          username: user.username,
          isGuest: false,
        },
        upgraded: false,
      },
      201,
    );
  } catch (error) {
    console.error("POST /api/auth/signup failed:", error);
    return fail("Could not create account. Please try again.", 500);
  }
}
