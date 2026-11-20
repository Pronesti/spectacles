# 0003. Provider transport, rate limiting and how tests fake it

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

The app reads public catalog providers (MusicBrainz, setlist.fm, Wikidata and Wikimedia Commons) during interactive requests. They are rate limited, sometimes slow, and not under our control.

## Decision

- `ProviderConnector` applies the same transport rules to every provider: short timeouts, no redirects, and streamed bodies read with a hard size cap. A declared `Content-Length` over the cap is rejected before the body is read, and a streamed body is abandoned once it grows past the cap.
- `Retry-After` is read as whole seconds within fixed bounds.
- MusicBrainz answers its own rate limiters with 503 and a `Retry-After` header, so that pair is a retryable rejection like 429. A 503 without `Retry-After` is an outage.
- `ProviderReadGate` spends setlist.fm requests from one shared quota with pacing, and reads through the channel's cache. Cache stores such as Redis return counters and timestamps as strings, so they are parsed back explicitly.
- setlist.fm discovery uses only the official API; without an API key it reports itself unavailable instead of falling back to scraping.
- The SQLite database cache store runs transactions in `IMMEDIATE` mode (`config/database.php`). Parallel requests share one rate limiter counter, and a deferred transaction that reads it and then upgrades to a write lock fails at once with "database is locked", which had turned MusicBrainz searches into 500s. `SqliteCacheConcurrencyTest` guards this.
- The frontend retries a 429 automatically once when its `Retry-After` is at most `maxAutomaticRetryAfter` (5) seconds (`musicbrainzApi.ts`).
- Tests fake outbound provider requests through Saloon's global mock client (`tests/Support/ProviderHttp.php`) and block stray requests. Stubs match the full URL including the query string, with `*` wildcards; callable stubs and assertion callbacks receive an `Illuminate\Http\Client\Request`; the first stub that returns a response wins. The provider HTTP fixture terminates through the HTTP kernel contract, which accepts any Symfony response, including the fixture's substituted JSON failures.

## Consequences

- A slow or oversized provider response fails fast instead of holding a worker.
- Switching the cache store away from SQLite removes the need for `IMMEDIATE`, but the concurrency test must keep passing.

## Recorded from

`app/Http/Integrations/ProviderConnector.php`, `app/Http/Integrations/MusicBrainz/MusicBrainzConnector.php`, `app/Http/ProviderReadGate.php`, `app/Http/SetlistFmDiscovery.php`, `tests/Feature/SqliteCacheConcurrencyTest.php`, `tests/Support/ProviderHttp.php`, `tests/Fixtures/catalog-provider-http.php`, `frontend/src/musicbrainzApi.ts` at `ea27e0f`.
