# 0001. Code comments are banned

- Status: Accepted
- Date: 2026-11-20

## Context

Comments in this codebase fell into four groups: tautologies that repeated the code, stale notes about code that had since changed, excuses that justified a workaround and let it spread, and a smaller set of real decision records. Only the last group was worth keeping, and a comment was a poor home for it: it sat next to one call site while the decision spanned several files, and nothing checked that it stayed true.

## Decision

- Code carries no comments. Names, types and tests carry what the code does.
- A non-obvious decision is recorded as an ADR in `docs/adr/`.
- A known workaround is filed as a GitHub issue that describes the fix, not justified in place.
- Exempt, because tools read them: type-only docblocks (`@var`, `@param`, `@return`, `@template`, `@property`, `@extends`, `@mixin` and similar, with no prose, no tag descriptions, and no free-text tags such as `@todo` or `@see`) and tool directives (`@phpstan-*`, `phpcs:`, `oxlint-*`, `eslint-*`, `@ts-*`, `/// <reference`, `#__PURE__`, `@vite-ignore`).

## Enforcement

- Backend: `Tests\PHPStan\NoCodeCommentsRule` (identifier `spectacles.codeComment`) runs with `composer test:types`. It covers the PHPStan paths in `backend/phpstan.neon`, which list every first-party PHP file.
- Frontend: `frontend/scripts/check-comments.mjs` runs with `npm run lint`. It covers `src/`, `tests/`, `scripts/`, `server.mjs`, `vite.config.ts` and the `tsconfig` files, including CSS.
- Both ratchet against a per-file baseline (`backend/phpstan-comments-baseline.neon`, `frontend/comment-baseline.json`). A file may not gain comments. When a file loses comments, the check fails until the baseline is lowered: `lerd php vendor/bin/phpstan analyse --generate-baseline=phpstan-comments-baseline.neon` (then drop any non-comment entries) or `npm run lint:comments -- --update`. The frontend update refuses to raise a count.
- The `/delete-comment` skill repeats the audit: categorise, record, file, delete, ratchet.

## Consequences

- Deleting the existing 315 comments shed 1,359 lines of code (about 5% of the 26,700 scanned).
- Reviewers see any new comment as a baseline change, which needs a reason.
- Decision history now lives in one place and can be superseded explicitly.
