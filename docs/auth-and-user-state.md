# Authentication and User State

Trueshort uses a lightweight first-party authentication flow backed by AWS.

## Resources

- User table: `trueshort-users`
- Region: `us-east-1`
- Primary key: `userId`
- GSI: `EmailIndex`
- Session cookie: `trueshort_session`

## Flow

- `/login` generates a preview profile in the browser with a random display name, avatar treatment, email, and password.
- Selecting the profile or pressing `Start Watching` submits those generated credentials to the login route.
- The login route creates a DynamoDB viewer record or reuses an existing viewer when the generated credentials match.
- The login route sets a signed HTTP-only session cookie.
- `proxy.js` redirects unauthenticated page requests to `/login`.
- `/api/auth/session` exposes the current user to client components without exposing the cookie.
- Post-watch feedback writes include the verified session user when available.
- Selecting a premium plan writes the active plan and the triggering show/episode context to the current DynamoDB user record.

The generated profile keeps the review flow to one action while still exercising
the same persisted user and signed-session path used by the rest of the app.

## Premium Access State

`POST /api/me/premium-access` requires a valid signed session. It updates the
current viewer record with:

- `premiumAccess`, including the plan, show, episode, grant time, and active status
- `premiumPlan`
- `premiumStatus`
- `premiumStartedAt`
- `premiumUpdatedAt`

The user update uses a conditional expression so a stale session cannot create
premium state for a missing viewer.

## Environment

```bash
TRUESHORT_USERS_TABLE=trueshort-users
TRUESHORT_AUTH_SECRET=replace-with-a-long-random-secret
TRUESHORT_COOKIE_SECURE=true # use for HTTPS deployments
```

For local `next start` over HTTP, omit `TRUESHORT_COOKIE_SECURE` so browsers accept the session cookie.
