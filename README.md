# Trueshort

Production-oriented short-form streaming app built with Next.js App Router,
React 19, DynamoDB, and CDK.

## Architecture

- Next.js Server Components read catalog data through a server-only data access layer.
- Client Components handle interaction, playback, and optimistic UI only.
- CMS writes use Server Actions and revalidate cached catalog data.
- Post-watch ratings are submitted through a Route Handler and stored directly in DynamoDB.
- DynamoDB is the catalog, user, and feedback source of truth.

## Local Setup

Install dependencies:

```bash
bun install
```

Create `.env.local` from `.env.example`, then set private AWS app credentials:

```bash
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
```

Verify AWS access:

```bash
bun run aws:check
```

Run the app:

```bash
bun dev
```

## Production Notes

For AWS-hosted runtimes, prefer an IAM runtime role over static access keys.
For non-AWS hosting, store the app-specific IAM access key in deployment secrets.
Never expose AWS credentials through `NEXT_PUBLIC_*` variables or Client Components.

## Quality Gates

```bash
bun run verify
```
