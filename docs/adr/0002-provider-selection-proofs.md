# 0002. Provider selections travel as encrypted proofs and are re-validated

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

The frontend offers Artists, Tours, Venues and performances found at MusicBrainz and setlist.fm, and the viewer picks some of them to save with a concert. The server must save only what it actually offered, without re-reading the provider on every save.

## Decision

- `CatalogProviderSelection` signs each offered selection into an encrypted proof bound to what the server offered, after checking the payload against the rules its kind allows. Reading a proof back checks the payload by the same rules, so a decrypted payload is never trusted just because it decrypted.
- The v2 proof envelope (`ProviderProofData`) keeps its payload as decoded JSON, because the payload's class depends on `kind`. v1 proofs are MusicBrainz-only (`MusicBrainzProofData`). Legacy v1 Tour proofs are still accepted ([#5](https://github.com/Pronesti/spectacles/issues/5)).
- Every untrusted document (provider response, decrypted proof payload, request input, stored value, or Data being re-checked) is hydrated through `UntrustedPayload`, which reports a misfit with the caller's own exception.
- Naming: a class ending in `InputData` is unchecked input; `CatalogProviderData::entity()` decides which validated Data class an unchecked provider entity becomes, and each kind reads only its own fields.
- A provider Artist, Tour or Venue carries its local match and selection proof only once it is offered to the viewer.
- `tests/Fixtures/catalog-provider-proofs.php` pins the decrypted payloads of v2 proofs exactly as issued before the Data refactor, so proofs already in clients keep reading.

## Consequences

- Changing a proof payload's shape needs a version bump or a compatibility reader, and the fixtures fail if it slips.
- Tracked workaround: legacy v1 MusicBrainz Tour proofs ([#5](https://github.com/Pronesti/spectacles/issues/5)).

## Recorded from

`app/Http/CatalogProviderSelection.php`, `app/Http/UntrustedPayload.php`, `app/Http/CatalogProviderData.php`, `app/Http/Data/Provider*Data.php`, `app/Http/Data/*InputData.php`, `app/Http/Data/MusicBrainzProofData.php`, `tests/Fixtures/catalog-provider-proofs.php` at `ea27e0f`.
