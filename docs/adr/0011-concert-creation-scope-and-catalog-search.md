# 0011. Concert creation scope and catalog search fallback

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Decision

- Concert creation is deliberately smaller than the shared catalog's saved Event model (`creationPolicy.ts`).
- Only MusicBrainz Tour searches carry an Artist scope; Artist and Song searches are unscoped.
- Automatic fallback to provider search happens only when the local catalog returned nothing. An explicit provider search still runs, and survives, when the local read fails.
- Catalog choices keep their identity across edits: surviving objects are matched first, so removing one of two equal manual names keeps the other's identity; matching by value then covers restored and cloned drafts.

## Recorded from

`frontend/src/creationPolicy.ts`, `autocomplete.ts`, `catalogChoiceKeys.ts`, `backend/app/Http/Data/MusicBrainzSearchData.php` at `ea27e0f`.
