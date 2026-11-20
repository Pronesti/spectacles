# 0008. API serialization conventions

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Decision

- Unknown catalog ids on setlist entries are omitted, never sent as `null`, in both responses and submitted drafts.
- A saved Venue embedded in a local Event keeps the model's snake_case keys.
- Venue resources always serialize `aliases`, defaulting to an empty list.
- The collection endpoint returns the viewer's whole collection in the frontend workspace format.
- Every catalog provider endpoint returns a `{data, meta}` envelope.

## Recorded from

`app/Http/Data/SetlistEntryData.php`, `SetlistEntryDraftData.php`, `LocalVenueData.php`, `CollectionData.php`, `ProviderPageData.php`, `app/Http/Resources/VenueResource.php` at `ea27e0f`.
