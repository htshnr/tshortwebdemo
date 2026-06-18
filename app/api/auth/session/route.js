import { getSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return Response.json({ ok: true, user: null });
  }

  return Response.json({
    ok: true,
    user: {
      email: session.email,
      userId: session.userId,
    },
  });
}
