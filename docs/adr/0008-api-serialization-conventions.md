# 0008. API serialization and client parsing conventions

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Decision

- Unknown catalog ids on setlist entries are omitted, never sent as `null`, in both responses and submitted drafts.
- A saved Venue embedded in a local Event keeps the model's snake_case keys.
- Venue resources always serialize `aliases`, defaulting to an empty list.
- The collection endpoint returns the viewer's whole collection in the frontend workspace format.
- Every catalog provider endpoint returns a `{data, meta}` envelope.
- In a catalog filter, a `null` Artist list means the filter was not sent, which is distinct from a sent list.
- The frontend treats details in an error response as optional hints. An unreadable or malformed body never replaces the status-based message or a known rejected-save status.
- The frontend compares concert dates as calendar days (UTC midnight of each `YYYY-MM-DD` key), so daylight-saving transitions and the browser's timezone never shift a day count.

## Recorded from

`app/Http/Data/SetlistEntryData.php`, `SetlistEntryDraftData.php`, `LocalVenueData.php`, `CollectionData.php`, `ProviderPageData.php`, `app/Http/Data/CatalogFilterData.php`, `app/Http/Resources/VenueResource.php`, `frontend/src/catalogProvidersApi.ts`, `collectionApi.ts`, `domain.ts` at `ea27e0f`.
