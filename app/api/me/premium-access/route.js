import { describeAwsError, isAwsAvailabilityError, logAwsServiceError } from "@/lib/aws-errors";
import { getSession } from "@/lib/auth/session";
import { grantPremiumAccess } from "@/lib/auth/users";

export async function POST(request) {
  const session = await getSession();

  if (!session) {
    return Response.json({ ok: false, error: "Sign in to unlock premium access." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const access = await grantPremiumAccess({
      episode: body.episode,
      plan: body.plan,
      showSlug: body.showSlug,
      showTitle: body.showTitle,
      userId: session.userId,
    });

    return Response.json({ ok: true, access });
  } catch (error) {
    if (error?.name === "ConditionalCheckFailedException") {
      return Response.json(
        { ok: false, error: "Your session is stale. Sign in again to unlock premium access." },
        { status: 401 }
      );
    }

    if (isAwsAvailabilityError(error)) {
      logAwsServiceError("premium-access", error);
      return Response.json(
        { ok: false, error: "AWS premium access store unavailable.", detail: describeAwsError(error) },
        { status: 503 }
      );
    }

    console.error("Premium access failed", error);
    return Response.json({ ok: false, error: "Premium access failed." }, { status: 500 });
  }
}
