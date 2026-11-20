# Architecture decision records

Each record documents one non-obvious decision: the context, what was decided, and its consequences. Code carries no comments ([ADR 0001](0001-no-code-comments.md)); the reasoning a comment would have held lives here instead.

Add a record as `NNNN-short-title.md` with the next free number. When a decision changes, write a new record that supersedes the old one and set the old one's status to `Superseded by NNNN`.

| # | Decision |
|---|---|
| [0001](0001-no-code-comments.md) | Code comments are banned; decisions live in ADRs and hacks in issues |
| [0002](0002-provider-selection-proofs.md) | Provider selections travel as encrypted proofs and are re-validated as untrusted input |
| [0003](0003-provider-transport-and-rate-limits.md) | Provider transport, rate limiting and how tests fake it |
| [0004](0004-provider-payload-decoding-and-caching.md) | Provider payloads decode leniently and are cached as arrays |
| [0005](0005-setlistfm-tours-and-locators.md) | setlist.fm Tours are manual and performances travel as locators |
| [0006](0006-filter-bound-pagination-cursors.md) | Pagination cursors are bound to the exact filters that issued them |
| [0007](0007-concert-save-pending-catalog.md) | A concert save resolves pending catalog drafts in a fixed, lockable order |
| [0008](0008-api-serialization-conventions.md) | API serialization and client parsing conventions |
| [0009](0009-frontend-focus-and-accessibility.md) | Frontend focus management and accessible naming |
| [0010](0010-concert-draft-recovery.md) | Concert drafts are recovered from validated local snapshots |
| [0011](0011-concert-creation-scope-and-catalog-search.md) | Concert creation scope and catalog search fallback |
| [0012](0012-design-references.md) | Visual design references live in `frontend/design/` |
| [0013](0013-local-seed-accounts.md) | Local seed accounts |
| [0014](0014-setlistfm-setlist-import.md) | setlist.fm setlists import with a stable song identity |
| [0015](0015-home-place-and-earliest-show-date.md) | The wizard narrows events by a home place and starts at the earliest matching show |
