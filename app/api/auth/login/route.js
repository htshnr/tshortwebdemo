import { InvalidCredentialsError, createOrUpdateViewer } from "@/lib/auth/users";
import { setSessionCookie } from "@/lib/auth/session";
import { describeAwsError, isAwsAvailabilityError, logAwsServiceError } from "@/lib/aws-errors";

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!validEmail(email) || password.length < 8) {
      return Response.json(
        { ok: false, error: "Enter a valid email and password." },
        { status: 400 }
      );
    }

    const user = await createOrUpdateViewer({ email, password });
    // The generated credentials become a real server-side user record and signed session.
    await setSessionCookie(user);

    return Response.json({
      ok: true,
      user: {
        email: user.email,
        userId: user.userId,
      },
    });
  } catch (error) {
    if (error instanceof InvalidCredentialsError) {
      return Response.json(
        { ok: false, error: "Enter a valid email and password." },
        { status: 401 }
      );
    }

    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("auth:login", error);
      return Response.json(
        { ok: false, error: "AWS user store unavailable.", detail: describeAwsError(error) },
        { status: 503 }
      );
    }

    console.error("Login failed", error);
    return Response.json({ ok: false, error: "Login failed." }, { status: 500 });
  }
}
