# 0005. setlist.fm Tours are manual and performances travel as locators

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

setlist.fm reports a tour name on a setlist, but its API exposes no stable Tour identity that could be verified later.

## Decision

- Tour names seen in setlist.fm results are offered as manual Tour options (`ManualTourOptionData`), never as provider Tours with an identity. Verified Tours come from MusicBrainz series.
- An absent tour name stays absent rather than becoming an empty string.
- A performance search row carries a locator proof that binds the setlist and the search period (`ProviderLocatorData`). The locator also carries the performance details (`ManualPerformanceData`), so a saved Event can be previewed without another provider read.

## Recorded from

`app/Http/Data/ManualTourOptionData.php`, `ManualPerformanceData.php`, `ProviderLocatorData.php`, `ProviderPerformanceInputData.php` at `ea27e0f`.
