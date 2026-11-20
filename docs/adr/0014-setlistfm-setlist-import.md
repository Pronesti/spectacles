# 0014. setlist.fm setlists import with a stable song identity

- Status: Accepted
- Date: 2026-11-20

## Context

The concert wizard fills the setlist from setlist.fm when the concert comes from a setlist.fm performance or a saved Event linked to one. setlist.fm is read through a granted API key for non-commercial use. Its songs carry no ID: setlist.fm groups songs by artist and name. The same song in two setlists must still resolve to one catalog Song.

## Decision

- A setlist.fm song's identity is the SHA-256 of its original artist and its normalized title (`SetlistFmSongIdentity::key()`). The original artist is the covered artist when setlist.fm marks a cover and the performing artist otherwise, identified by MBID when setlist.fm gives one and by normalized name when it does not. Titles normalize with NFKC, lowercase and collapsed whitespace, so case and spacing differences match.
- That key is stored as a `song_provider_ids` row with provider `setlist_fm` and resource type `song`. A song import carries it as a version 2 provider proof of kind `song` ([ADR 0002](0002-provider-selection-proofs.md)). A saved Song with the key is reused instead of drafted again, and every row of one import that shares a key shares one pending Song.
- Rows map as follows: tape songs become tape rows; a named set or an encore becomes a note row before its songs; a guest (`with`) becomes the row's performer; a song with no name becomes a text row with no Song. A song's setlist.fm info is kept in the row title as `Title (info)`, so a song row may show its Song title alone or followed by a parenthesized note, and both the client and `PendingCatalogRules::showsSong()` accept either.
- A preview carries its setlist as import rows. A saved Event reads its linked setlist through one extra setlist.fm read when the Setlist step opens. An empty wizard setlist is filled at once; one the user already started is kept until they choose to replace it.
- Imports are capped at 500 songs; with section rows an import holds at most 1,000 rows, the save limit for a setlist.
- The wizard remembers the rows it imported. Changing or clearing the concert, or picking another one, drops them while the user has not edited them, and a later import replaces them without asking. Edited rows count as the user's own.
- Songs are not linked to MusicBrainz works during import.

## Consequences

- The same setlist.fm song resolves to one Song across concerts without a MusicBrainz lookup per song.
- The same song spelled differently on setlist.fm, or the same composition credited to another artist, yields separate Songs.
- A Song created from setlist.fm has no MusicBrainz work until it is linked separately.
- The set `name` and `encore` fields and the song `info`, `cover`, `with` and `tape` fields are read as setlist.fm's API documentation describes them; they were first exercised against fixtures, not a live response.
