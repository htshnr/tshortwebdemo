import { NextResponse } from "next/server";

import { loginRedirectPath } from "@/lib/auth/redirects";

const SESSION_COOKIE = "trueshort_session";

function base64url(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function sign(payload) {
  const secret = process.env.TRUESHORT_AUTH_SECRET ?? "";

  if (!secret) {
    // A missing secret means the proxy cannot prove the cookie is legitimate, so
    // treat the visitor as signed out instead of letting a stale cookie through.
    return null;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));

  return base64url(new Uint8Array(signature));
}

function constantTimeEqual(left, right) {
  if (!left || !right || left.length !== right.length) {
    return false;
  }

  let diff = 0;

  for (let index = 0; index < left.length; index += 1) {
    diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return diff === 0;
}

function decodePayload(payload) {
  const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");

  return JSON.parse(atob(padded));
}

async function hasValidSessionCookie(token) {
  if (!token?.includes(".")) {
    return false;
  }

  // The page-level session guard was removed from cacheable routes, so proxy
  // verifies the same HMAC shape without importing the server-only auth module.
  const [payload, signature] = token.split(".");
  const expected = await sign(payload);

  if (!constantTimeEqual(signature, expected)) {
    return false;
  }

  try {
    const session = decodePayload(payload);

    return Boolean(
      session?.userId &&
      session?.email &&
      Number(session.exp) >= Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const isPublicWalkthrough =
    pathname === "/walkthrough" || pathname.startsWith("/walkthrough/");

  if (isPublicWalkthrough) {
    return NextResponse.next();
  }

  const hasSession = await hasValidSessionCookie(request.cookies.get(SESSION_COOKIE)?.value);

  if (hasSession && pathname === "/login") {
    const url = request.nextUrl.clone();

    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!hasSession && pathname !== "/login") {
    const url = request.nextUrl.clone();
    const loginPath = loginRedirectPath(`${pathname}${search}`);

    url.pathname = loginPath.split("?")[0];
    url.search = loginPath.includes("?") ? loginPath.slice(loginPath.indexOf("?")) : "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
