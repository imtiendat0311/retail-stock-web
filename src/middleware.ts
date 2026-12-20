import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "ht_session";

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;

  try {
    const secret = process.env.AUTH_SECRET || "ht-dev-local-secret-change-in-production";
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
    const expectedB64 = uint8ArrayToBase64Url(new Uint8Array(sigBuf));
    if (!timingSafeEqualStr(sigB64, expectedB64)) return false;

    const json = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return false;
    }
    return Boolean(parsed.user?.id);
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Always allow static assets & Next.js internals
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/desktop/") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // Always allow public auth, health, and first-time DB config endpoints/page
  if (
    pathname === "/api/auth/session" ||
    pathname === "/api/health" ||
    pathname === "/api/db-config" ||
    pathname === "/db-config"
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authed = await isValidSession(token);

  if (pathname === "/login") {
    if (authed) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  if (!authed) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }
    const loginUrl = new URL("/login", req.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname + search);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
