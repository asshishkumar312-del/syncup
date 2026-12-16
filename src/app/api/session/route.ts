import { db } from "@/db";
import { users } from "@/db/schema";
import { seedWorkspaceForUser } from "@/lib/seed";
import { clearSessionCookie, readSession, writeSessionCookie } from "@/lib/session";
import { colorForName } from "@/lib/util";
import { fail, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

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

    const inserted = await db
      .insert(users)
      .values({ name, color, isGuest: true })
      .returning();
    const user = inserted[0];

    await seedWorkspaceForUser({ id: user.id, name: user.name });
    await writeSessionCookie({
      id: user.id,
      name: user.name,
      color: user.color,
      username: null,
      isGuest: true,
    });
    return ok({ user: { id: user.id, name: user.name, color: user.color, isGuest: true } }, 201);
  } catch (error) {
    console.error("POST /api/session failed:", error);
    return fail("Could not connect to the database. Check DATABASE_URL configuration.", 500);
  }
}

export async function GET() {
  try {
    const [existing, user] = await Promise.all([
      db.select({ id: users.id }).from(users).limit(1),
      readSession(),
    ]);
    return ok({ seeded: existing.length > 0, user });
  } catch (error) {
    console.error("GET /api/session failed:", error);
    return fail("Could not check session.", 500);
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return ok({ ok: true });
}
