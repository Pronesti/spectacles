# 0007. A concert save resolves pending catalog drafts in a fixed, lockable order

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

One concert save can create Artists, Songs, Tours, a Venue and an Event that do not exist yet, while other viewers save concerts that point at the same provider identities.

## Decision

- Records a save may create are sent as pending drafts keyed by client-chosen UUIDs, each with the provider proof that identifies it (`PendingCatalogData`). A null catalog id means "still to be created".
- References into the draft maps are keyed by position or id: `lineup` maps a concert Artist position to a pending Artist key, `entries` maps a setlist entry id to its pending Song and Artist keys, and `tourChoices` maps a concert Tour position to a pending Tour key.
- Draft maps are checked in a fixed order (artists, songs, tours). A key may be used by only one map, and every draft must be referenced by the lineup, the tour choices or a setlist entry.
- Identities are resolved in a stable order (`PendingIdentityData`), so concurrent saves lock rows in the same order and cannot deadlock each other.
- A confirmed Venue association can add a new explicit provider handle without changing the shared Venue's facts.
- A saved Venue's values are held to the same rules as provider values.
- The submitted Venue is first checked without its image, so a malformed image is reported on its own field.
- Form requests build their Data from raw input inside after-validation hooks, because `validated()` cannot be called while validation is still running.

## Recorded from

`app/Http/Data/PendingCatalogData.php`, `PendingIdentityData.php`, `ConcertCatalogDraftData.php`, `VenueDraftSummaryData.php`, `VenueValuesData.php`, `app/Http/VenueDraftResolver.php`, `app/Http/Requests/SaveConcertRequest.php`, `CatalogReadRequest.php` at `ea27e0f`.
