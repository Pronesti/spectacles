---
name: delete-comment
description: Audit code comments in the codebase or a given path, move decisions to ADRs, file hacks as issues, delete every comment, and ratchet the lint baselines down.
disable-model-invocation: true
argument-hint: "[path ...]"
---

Run the comment audit that [ADR 0001](../../../docs/adr/0001-no-code-comments.md) defines. Scope is the paths in the arguments, or the whole codebase when none are given. Every comment in scope ends this run in exactly one of two places: deleted, or still in the ratchet baseline with a reason you report.

## 1. Inventory

List every banned comment in scope with the project's own checkers. They are the single definition of "comment": type-only docblocks and tool directives are exempt, and nothing else is.

- Backend: the baseline hides the comments it already allows. Set `backend/phpstan-comments-baseline.neon` to `ignoreErrors: []` for the run, collect the `spectacles.codeComment` errors from `lerd php vendor/bin/phpstan analyse --memory-limit=1G --no-progress -v` in `backend/`, then restore the file. Files outside PHPStan's `paths` (`public/index.php`, `bootstrap/providers.php`, `rector.php`) are not covered, so scan those with `token_get_all` yourself.
- Frontend: `import { listScannedFiles, bannedComments } from './scripts/check-comments.mjs'` from `frontend/`.

Done when you hold a list of file, line and full text for every comment in scope, and its count matches the checkers' total.

## 2. Categorise

Read each comment against the code around it, never the comment alone, and give it exactly one category:

- **Tautology**: the code, a name or a type already says it. Stock framework boilerplate (Laravel config headers, "Run the migrations.") belongs here.
- **Stale**: it describes code that changed or is gone: commented-out code, empty `//` placeholders, "the existing X" written from an old diff.
- **Excuse**: it justifies a workaround you could fix: a library fought rather than used, a lint suppression, a compatibility shim with no end date, the same trick copied to a second site. Test: you can write the concrete fix and a done-when. If the constraint is permanent and external (an upstream API limit, a framework rule), it is a Decision Record instead.
- **Decision Record**: a non-obvious, still-true choice a reader needs and cannot recover from the code: why, not what.

For each `oxlint-disable`/`@phpstan-ignore` directive, delete it and rerun the linter. If nothing fires, the directive is Stale. If it fires, the directive stays (it is exempt) and the hack behind it is an Excuse.

Done when every inventoried comment has one category and, for Excuse and Decision Record, the sentence that justifies it.

## 3. Record

Do this before deleting anything; the comment text is the source.

- **Decision Record**: add it to the ADR in `docs/adr/` that owns that decision, or write the next numbered ADR and add it to the README's table. Group by decision, not by comment: one ADR collects every comment that explains the same choice across files. State the decision as fact, with the context that makes it non-obvious, and a "Recorded from" line naming the files and the base commit SHA.
- **Excuse**: file one GitHub issue per hack (`gh issue create --title … --body-file …`), not one per comment, after checking open issues for a duplicate. The body quotes what the comment said, links each site with a commit-SHA permalink (the SHA must already be on `origin`), states the fix, and ends with a "Done when" line. Link the issue from the ADR whose decision the hack bends. Write the body to a file and pass `--body-file`; pass each flag as a separate argument.

Done when every Decision Record is reflected in an ADR, and every Excuse has an issue number.

## 4. Delete

Delete every comment in scope, Decision Records and Excuses included. In a docblock that also carries tags, delete only the prose and tag descriptions; keep the tags. Remove the blank line a deleted block leaves behind, collapse `{/* … */}` JSX expressions entirely, and write an emptied `catch` as `catch {}`.

Then run, from `backend/`: `lerd php vendor/bin/pint --format agent`. Compare a `php artisan scramble:export` from before and after: docblock prose must not have been feeding the API docs.

Done when the checkers report no comment in scope beyond the ones you deliberately kept.

## 5. Ratchet

Lower both baselines to what remains. They only ever go down.

- Backend: `lerd php vendor/bin/phpstan analyse --memory-limit=1G --no-progress --generate-baseline=phpstan-comments-baseline.neon --allow-empty-baseline`, then delete every entry whose identifier is not `spectacles.codeComment`; unrelated errors never enter this baseline. Write an empty result as `ignoreErrors: []`.
- Frontend: `npm run lint:comments -- --update`.

Done when PHPStan reports no `ignore.unmatched` or `spectacles.codeComment` error, `npm run lint` passes, and the affected tests (`lerd php artisan test --compact`, `npm test`) match their results from before the run.

## Report

Give counts per category, the ADRs added or changed, the issue links, comments kept with their reason, lines removed (`git diff --shortstat`), and any check that was already failing before the run.
