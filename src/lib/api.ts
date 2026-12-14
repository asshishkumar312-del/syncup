import { NextResponse } from "next/server";
import { readSession, type SessionUser } from "@/lib/session";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function currentUser(): Promise<SessionUser | null> {
  return readSession();
}

export async function requireUser(): Promise<SessionUser | Response> {
  const user = await readSession();
  if (!user) return fail("No active session. Pick a display name first.", 401);
  return user;
}

export function isResponse(value: unknown): value is Response {
  return value instanceof Response;
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}
