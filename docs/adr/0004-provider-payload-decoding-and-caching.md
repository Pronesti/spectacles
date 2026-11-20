# 0004. Provider payloads decode leniently and are cached as arrays

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

Provider responses are large, loosely specified, and occasionally malformed in a single row. Decoded results are cached to save quota.

## Decision

- Payload Data classes mirror the provider's response and make every field optional; the caller decides which fields it requires.
- A MusicBrainz search response keeps its rows undecoded, so one malformed row is skipped instead of rejecting the whole page.
- Values the app does not interpret pass through unchanged and are checked where they are used: MusicBrainz coordinates are range-checked by the Venue validator; setlist.fm city coordinates are read only to reject malformed cities; setlist.fm setlist songs are read to summarize a performance (the count of non-tape songs and the first and last named song) and to import its setlist ([ADR 0014](0014-setlistfm-setlist-import.md)), and an empty or malformed song name counts as an unknown song rather than rejecting the setlist; Wikidata claim values keep their property-dependent shape. The only Wikidata claim read is P18 (image).
- Venue images come from Wikimedia Commons and are shown only with the attribution Commons describes. A file without showable attribution yields no image.
- A MusicBrainz Tour search scope is normalized (`MusicBrainzTourScopeData::normalized()`): Artist MBIDs are lowercase, unique and sorted, so equivalent searches share one cache entry.
- The cache refuses to unserialize objects, so `CachedData` writes provider results as plain arrays and rehydrates them into their Data class as soon as they are read back.

## Consequences

- A provider format change degrades one row or field rather than a whole search.
- Adding a cached Data class needs no cache configuration change.

## Recorded from

`app/Http/CachedData.php`, `app/Http/MusicBrainzClient.php`, `app/Http/Integrations/*/Data/*PayloadData.php`, `app/Http/Data/VenueImageData.php`, `app/Http/Data/CommonsImageData.php`, `app/Http/Data/MusicBrainzTourScopeData.php` at `ea27e0f`.
