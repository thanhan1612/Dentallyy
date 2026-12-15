import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { safeNextPath, SESSION_COOKIE } from "@/lib/auth/session";
import { verifyAppwriteJwt } from "@/lib/server/verify-appwrite-session";

const publicRoutes = ["/login", "/forgot-password", "/change-password"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (publicRoutes.includes(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return redirectToLogin(request);
  }

  const session = await verifyAppwriteJwt(token);
  if (session.status === "ok") {
    return NextResponse.next();
  }
  // Appwrite itself being unreachable should not lock the clinic out of pages
  // the browser can still load. Data calls fail on their own in that case.
  // An invalid or expired JWT is rejected.
  if (session.status === "unreachable") {
    return NextResponse.next();
  }

  const response = redirectToLogin(request);
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}

function redirectToLogin(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", safeNextPath(request.nextUrl.pathname));
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|woff2?)$).*)",
  ],
};
