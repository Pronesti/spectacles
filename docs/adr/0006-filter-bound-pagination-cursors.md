# 0006. Pagination cursors are bound to the exact filters that issued them

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

setlist.fm searches are scanned across several API pages and filtered server-side, so "page 3" of our results is not page 3 of theirs.

## Decision

- A cursor records the API page, the row within it, and how many rows the whole search has examined (`ProviderCursorData`). It is encrypted and read back unchecked, then verified.
- A cursor is bound to its operation and to a fingerprint of the exact filters the viewer sent. Absent filters stay `Optional`, so they are not confused with empty ones. Tour search cursors bind their Tour scope the same way.
- Query parameters are sent in a stable order so identical searches hit the same cache entry.

## Consequences

- Changing a filter invalidates its cursor; the client starts a new search.
- Tracked workaround: the fingerprint encodes the year as a string to keep pre-typed cursors valid ([#6](https://github.com/Pronesti/spectacles/issues/6)).

## Recorded from

`app/Http/Data/ProviderCursorData.php`, `ProviderPerformanceSearchData.php`, `TourCursorScopeData.php`, `SetlistFmSearchQueryData.php`, `app/Http/SetlistFmDiscovery.php` at `ea27e0f`.
