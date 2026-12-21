import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

async function isValidSession(token?: string) {
  const secret = process.env.SESSION_SECRET || "dev-only-insecure-secret-change-in-production-32chars";
  if (!token || (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || secret.length < 32))) {
    return false;
  }
  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const token = req.cookies.get("shb_session")?.value;
  const authenticated = await isValidSession(token);
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/dashboard") && !authenticated) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if ((pathname === "/login" || pathname === "/register") && authenticated) {
    const url = req.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
