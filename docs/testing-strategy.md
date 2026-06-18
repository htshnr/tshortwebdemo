# Testing Strategy

Trueshort uses Vitest for fast local and CI testing. The goal is not to chase
coverage vanity metrics; it is to protect the contracts that would hurt a
streaming product if they regressed.

## What We Test

- Recommendation ranking and explanations, including semantic similarity,
  cold-start behavior, explicit positive/negative signals, stale-seed copy, and
  local/persisted feedback hydration.
- Session signing, cookie security, auth redirects, login behavior, cached auth
  race protection, viewer credential checks, and premium-access persistence.
- Catalog data access, including normalized reads, conditional create/update/delete
  expressions, storage-key protection, and empty-update rejection.
- Consumer interactions such as show-card navigation, real link-pending feedback,
  mobile trailer playback, single-trailer coordination, header menus, and the
  viewport-safe premium dialog.
- Genre and trailer normalization, including canonical tags and legacy media aliases.
- AWS runtime credential boundaries and the synthesized CDK resources, indexes,
  IAM permissions, and exported environment values used by the application.
- Feedback persistence reads, including authenticated route access, paginated
  viewer-index queries, and latest-rating deduplication.

## Commands

```bash
bun run test
bun run test:coverage
bun run verify
```

`bun run verify` runs the test suite, production build, and CDK synthesis. That is
the minimum quality gate before sharing the project.

## Why No Browser E2E Yet

This repo currently avoids browser automation because local project instructions
ask not to use Chrome/Safari/Computer Use for testing. The next production step
would be Playwright or a hosted synthetic flow that covers:

- login
- homepage discovery
- watch page playback
- paywall modal
- post-watch feedback
- CMS edit and cache invalidation

For this version, the tests focus on deterministic business logic and backend
contracts that can run quickly in CI.
