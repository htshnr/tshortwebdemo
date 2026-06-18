# AWS Catalog and CMS

Trueshort uses DynamoDB as the catalog source of truth. The Next.js server is the
only web tier that talks to AWS; browser code calls Server Components, Server
Actions, or Route Handlers.

## Resources

- Catalog table: `trueshort-catalog`
- Users table: `trueshort-users`
- Feedback table: `trueshort-feedback`
- Region: `us-east-1`

## Runtime Flow

- Homepage, watch pages, recommendations, and CMS read catalog data through the server-side data access layer.
- CMS edits write directly to DynamoDB and revalidate the affected cached catalog paths.
- The CMS editor validates local cover/trailer assets, normalizes tags, protects unsaved changes, and exposes operational fields such as distribution status, production stage, readiness, release window, and ownership.
- Post-watch feedback writes directly to DynamoDB through a Route Handler, and
  signed viewers read it back to hydrate homepage recommendations.
- Premium activation updates the authenticated viewer record in the users table.
- DynamoDB is the single source of truth for catalog data. There is no local fallback catalog.

## CMS Agent

The authenticated CMS also includes a CopilotKit agent. Its model can only
operate on catalog data through server-side tools:

- list shows with optional distribution-status filtering
- read one complete show record
- create a conditionally protected show record
- patch editable fields on an existing show
- delete a show only after explicit confirmation

Tool schemas validate field ranges and distribution states. Cover and trailer
paths must match files approved by the server-side asset helpers. Successful
mutations revalidate the homepage, CMS, affected watch route, and shared catalog
cache tag. Frontend tools can focus a known show in the editor, read the already
loaded dashboard snapshot, and refresh CMS data after agent activity.

The agent route requires a signed Trueshort session and keeps both the AI
provider key and AWS credentials on the server.

## Credentials

The app uses the standard AWS SDK credential chain.

For local development and non-AWS hosting, use an app-specific IAM access key in private environment variables:

```bash
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
```

The CDK stack creates `trueshort-webapp-runtime-policy` and attaches it to the
`trueshort-webapp-runtime` IAM user used by local/non-AWS hosting credentials.
For AWS-hosted deployments, omit access keys and attach the same policy to the
web runtime role instead. Role-based hosting is the preferred AWS-native setup
because credentials are short-lived and rotated by AWS.

In both setups, AWS credentials stay server-side only. Do not prefix them with
`NEXT_PUBLIC_`, do not pass them to Client Components, and do not commit `.env*`
files.

## Required Environment

```bash
AWS_REGION=us-east-1
TRUESHORT_CATALOG_TABLE=trueshort-catalog
TRUESHORT_USERS_TABLE=trueshort-users
TRUESHORT_FEEDBACK_TABLE=trueshort-feedback
TRUESHORT_AUTH_SECRET=<long-random-secret>
```

## Verification

```bash
bun run aws:check
```

This checks the same AWS credential path used by the Next.js server, then verifies
STS and required DynamoDB tables.

## Normalize existing genre tags

CMS writes and catalog reads canonicalize genre tags automatically. To persist the
same title casing and case-insensitive deduplication to legacy DynamoDB records,
preview the migration first:

```bash
bun run tags:migrate
```

Apply the reported changes with:

```bash
bun run tags:migrate --apply
```

The migration is idempotent and uses conditional updates so it will not overwrite
a genre list changed by another editor during the run.

## Why DynamoDB

DynamoDB fits the current access patterns: list the catalog by partition key,
load one show by slug, update CMS metadata, authenticate users, and store
post-watch feedback. On-demand billing keeps operations simple while the schema
can later expand to episodes, collections, assets, moderation states, and
generated content metadata.
