import "server-only";

import { redirect } from "next/navigation";

import { loginRedirectPath } from "@/lib/auth/redirects";
import { getSession } from "@/lib/auth/session";

export async function requireSession(nextPath = "/") {
  const session = await getSession();

  if (!session) {
    redirect(loginRedirectPath(nextPath));
  }

  return session;
}
