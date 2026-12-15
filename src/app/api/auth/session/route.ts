import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { verifyAppwriteJwt } from "@/lib/server/verify-appwrite-session";

export const runtime = "nodejs";

function sessionCookie(value: string, maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function POST(request: Request) {
  let body: { jwt?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const jwt = typeof body.jwt === "string" ? body.jwt.trim() : "";
  if (!jwt || jwt.length > 8000) {
    return NextResponse.json({ error: "Missing session token" }, { status: 400 });
  }

  const check = await verifyAppwriteJwt(jwt);
  if (check.status !== "ok") {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true, userId: check.user.id });
  response.cookies.set(SESSION_COOKIE, jwt, sessionCookie(jwt, SESSION_MAX_AGE_SECONDS));
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", sessionCookie("", 0));
  return response;
}
