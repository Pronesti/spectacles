# 0010. Concert drafts are recovered from validated local snapshots

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Decision

- Recovery schemas validate the structure of stored data, not completion: blank and partial form values are recoverable.
- Snapshots are written only by explicit actions, never in effects or on unmount, so a confirmed save cannot resurrect a cleared snapshot.
- Recovery has no transport or submit capability: a rejected save does not clear the snapshot.
- Saved demo data is external input too. An unreadable saved collection is reported, never silently replaced.

## Consequences

- Tracked workaround: older snapshots that stored local and source searches separately are still read ([#7](https://github.com/Pronesti/spectacles/issues/7)).

## Recorded from

`frontend/src/concertRecovery.ts`, `concertRecoverySchema.ts`, `domain.ts`, `discoveryQuery.ts`, `tests/concert-recovery.test.mjs` at `ea27e0f`.
