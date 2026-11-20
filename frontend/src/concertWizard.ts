import type { ProviderRef } from './catalogProviders.ts'
import { adoptCatalogEvent, changeSetlistEntry, createConcertDraft, finishConcertDraft } from './concertDraft.ts'
import type { ConcertDraft } from './concertDraft.ts'
import type { CatalogChoice, SetlistEntry, Venue } from './domain.ts'
import { formatDate, todayKey } from './domain.ts'
import type { CatalogEvent } from './catalog.ts'
import type { SetlistImportEntry } from './catalogProviders.ts'
import type { Place } from './places.ts'
import { hasPlace } from './places.ts'
import { catalogUuid } from './catalog.ts'
export type ArtistDraftInput = { name: string; type: string | null; disambiguation: string | null; selection: string | null }
export type SongDraftInput = { title: string; disambiguation: string | null; selection: string | null }
export type TourDraftInput = { name: string; selection: string | null }
export type PendingTour = { key: string; input: TourDraftInput; mbid?: string; ref?: ProviderRef }
export type WizardTourChoice = CatalogChoice & { draft?: PendingTour }
export type PendingArtist = { key: string; input: ArtistDraftInput; mbid?: string }
export type PendingSong = { key: string; input: SongDraftInput }
export type WizardArtistChoice = CatalogChoice & { draft?: PendingArtist }
export type WizardEntry = SetlistEntry & { songDraft?: PendingSong; performerDraft?: PendingArtist }
export type PendingCatalog = { venue?: { selection: string }; event?: { selection: string }; tours?: Record<string, TourDraftInput>; tourChoices?: Record<string, string>; artists: Record<string, ArtistDraftInput>; songs: Record<string, SongDraftInput>; lineup: Record<string, string>; entries: Record<string, { song?: string; artist?: string }> }
export type WizardStep = 'artist' | 'tour' | 'event' | 'setlist'
export const wizardSteps: WizardStep[] = ['artist', 'tour', 'event', 'setlist']
export function wizardStepSummary(state: WizardState, step: WizardStep, venues: Venue[]): string[] {
  const draft = state.draft
  if (step === 'artist') return [draft.artists.map(artist => artist.name).join(', ')].filter(Boolean)
  if (step === 'tour') return [draft.tours.map(tour => tour.name).join(', ') || 'No tour']
  if (step !== 'event') return []
  const [year, month, day] = draft.dateText.split('-').map(Number), venue = draft.pendingVenue?.name ?? venues.find(local => local.id === draft.concert.venueId)?.name
  return [year ? formatDate({ year, month: month || null, day: day || null }) : '', venue ?? ''].filter(Boolean)
}
export type ProviderBinding = { key: string; ref: ProviderRef; selection: string; linkedRefs?: ProviderRef[]; url?: string; venueUrl?: string; venueSources?: import('./catalogProviders.ts').VenueSource[] }
export type LineupReview = { tour?: { artists: WizardArtistChoice[] }; event?: { artists: WizardArtistChoice[]; tours: WizardTourChoice[] } }
export type SetlistImport = { status: 'pending'; eventId: string } | { status: 'offered'; rows: WizardEntry[] }
export type WizardDraft = { place?: Place; firstDate?: string; setlistImport?: SetlistImport; importedSetlist?: WizardEntry[]; eventChoicePending?: boolean; manualEvent?: boolean; lineupReview?: LineupReview; providerEvent?: ProviderBinding; providerVenue?: ProviderBinding } & Omit<ConcertDraft, 'artists' | 'tours' | 'concert'> & { artists: WizardArtistChoice[]; tours: WizardTourChoice[]; concert: Omit<ConcertDraft['concert'], 'setlist'> & { setlist: WizardEntry[] } }
export type WizardState = { step: WizardStep; draft: WizardDraft }
export type WizardSubmission = { concert: ConcertDraft['concert']; venue?: Venue; pendingCatalog?: PendingCatalog }
export type ConcertTiming = 'past' | 'upcoming'
export function concertTiming(dateText: string, today = todayKey()): ConcertTiming | null { return /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? dateText < today ? 'past' : 'upcoming' : null }
export function withAttendanceDefaults(previous: WizardState | null, next: WizardState, today = todayKey()): WizardState {
  const timing = concertTiming(next.draft.dateText, today)
  if (!timing || previous && timing === concertTiming(previous.draft.dateText, today)) return next
  return { ...next, draft: { ...next.draft, concert: { ...next.draft.concert, interested: timing === 'upcoming', ticketsBought: timing === 'past' } } }
}
export function createWizard(initialDate?: string, today = todayKey(), place?: Place): WizardState { const draft = createConcertDraft(undefined, initialDate); return withAttendanceDefaults(null, { step: 'artist', draft: hasPlace(place) ? { ...draft, place, city: place.city ?? draft.city } : draft }, today) }
export function withHomePlace(state: WizardState, place: Place | undefined): WizardState { return hasPlace(place) && !hasPlace(state.draft.place) && !state.draft.concert.venueId && !state.draft.eventId ? { ...state, draft: { ...state.draft, place, city: place.city ?? state.draft.city } } : state }
export function adoptWizardEvent(state: WizardState, event: CatalogEvent, venues: Venue[]): WizardState { const draft = { ...adoptCatalogEvent(withoutImportedSetlist(state).draft, event, venues) }; delete (draft as WizardDraft).providerEvent; delete (draft as WizardDraft).providerVenue; delete (draft as WizardDraft).lineupReview; delete (draft as WizardDraft).eventChoicePending; delete (draft as WizardDraft).manualEvent; return { ...state, draft: { ...draft, setlistImport: { status: 'pending', eventId: event.id } } as WizardDraft } }
export function withoutImportedSetlist(state: WizardState): WizardState { const draft = { ...state.draft }; delete draft.setlistImport; delete draft.importedSetlist; return { ...state, draft: untouchedImport(state.draft) ? { ...draft, concert: { ...draft.concert, setlist: [] } } : draft } }
function untouchedImport(draft: WizardDraft) { return !!draft.importedSetlist && JSON.stringify(draft.importedSetlist) === JSON.stringify(draft.concert.setlist) }
export function detachWizardEvent(state: WizardState): WizardState { const draft = { ...state.draft }; delete draft.setlistImport; delete draft.importedSetlist; delete draft.eventId; delete draft.providerEvent; delete draft.eventChoicePending; delete draft.manualEvent; if (draft.lineupReview) { draft.lineupReview = { ...draft.lineupReview }; delete draft.lineupReview.event; if (!draft.lineupReview.tour) delete draft.lineupReview } return { ...state, draft } }
function sameChoices(a: readonly unknown[], b: readonly unknown[]) { return JSON.stringify(a) === JSON.stringify(b) }
function reconcileLineup(state: WizardState): WizardState {
  if (!state.draft.lineupReview) return state
  const review = { ...state.draft.lineupReview }
  if (review.tour && sameChoices(state.draft.artists, review.tour.artists)) delete review.tour
  if (review.event && sameChoices(state.draft.artists, review.event.artists) && sameChoices(state.draft.tours, review.event.tours)) delete review.event
  const draft: WizardDraft = { ...state.draft, lineupReview: review }
  if (!review.tour && !review.event) delete draft.lineupReview
  return { ...state, draft }
}
export function changeWizardArtists(state: WizardState, artists: WizardArtistChoice[]): WizardState {
  if (sameChoices(state.draft.artists, artists)) return state
  const review = { ...state.draft.lineupReview }
  if (state.draft.tours.length && !review.tour) review.tour = { artists: state.draft.artists }
  if ((state.draft.eventId || state.draft.providerEvent) && !review.event) review.event = { artists: state.draft.artists, tours: state.draft.tours }
  return reconcileLineup({ ...state, draft: { ...state.draft, artists, lineupReview: review } })
}
export function changeWizardTours(state: WizardState, tours: WizardTourChoice[]): WizardState {
  if (sameChoices(state.draft.tours, tours)) return state
  const review = { ...state.draft.lineupReview }
  if ((state.draft.eventId || state.draft.providerEvent) && !review.event) review.event = { artists: state.draft.artists, tours: state.draft.tours }
  return reconcileLineup({ ...state, draft: { ...state.draft, tours, lineupReview: review } })
}
export function resolveWizardTour(state: WizardState, keep: boolean): WizardState {
  const prior = state.draft.lineupReview?.tour
  if (!prior) return state
  const review = { ...state.draft.lineupReview }; delete review.tour
  return reconcileLineup({ ...state, draft: { ...state.draft, ...(keep ? { artists: prior.artists } : { tours: [] }), lineupReview: review } })
}
export function keepWizardEvent(state: WizardState): WizardState {
  const prior = state.draft.lineupReview?.event
  if (!prior) return state
  const draft = { ...state.draft, artists: prior.artists, tours: prior.tours }; delete draft.lineupReview
  return { ...state, draft }
}
export function validTourDraft(input: TourDraftInput) { return !!input.name.trim() && input.name.length <= 255 }
export function selectManualWizardEvent(state: WizardState, name: string): WizardState {
  const next = detachWizardEvent(state)
  return { ...next, draft: { ...next.draft, manualEvent: true, precision: 'exact', dateText: state.draft.precision === 'exact' ? state.draft.dateText : '', concert: { ...next.draft.concert, title: name.trim() } } }
}
export function showsSong(display: string, title: string) { return display === title || display.startsWith(`${title} (`) && display.endsWith(')') }
export function importedSetlistRows(entries: SetlistImportEntry[]): WizardEntry[] {
  const songDrafts = new Map<string, NonNullable<WizardEntry['songDraft']>>(), performerDrafts = new Map<string, NonNullable<WizardEntry['performerDraft']>>()
  return entries.map(entry => {
    const row: WizardEntry = { id: crypto.randomUUID(), type: entry.type, title: entry.title, artist: '', tape: entry.tape }
    const song = entry.song, performer = entry.performer
    if (song?.localId) row.songCatalogId = song.localId
    else if (song) {
      const draft = songDrafts.get(song.selection) ?? { key: crypto.randomUUID(), input: { title: song.title, disambiguation: song.disambiguation, selection: song.selection } }
      songDrafts.set(song.selection, draft)
      row.songDraft = draft
      if (!showsSong(row.title, draft.input.title)) row.title = draft.input.title
    }
    if (performer) {
      row.artist = performer.name
      if (performer.localId) row.artistCatalogId = performer.localId
      else if (performer.mbid && performer.selection) {
        const draft = performerDrafts.get(performer.mbid) ?? { key: crypto.randomUUID(), mbid: performer.mbid, input: { name: performer.name, type: null, disambiguation: null, selection: performer.selection } }
        performerDrafts.set(performer.mbid, draft)
        row.performerDraft = draft
        row.artist = draft.input.name
      }
    }
    return row
  })
}
export function offerSetlist(state: WizardState, rows: WizardEntry[]): WizardState {
  const draft = { ...state.draft }; delete draft.setlistImport
  if (!rows.length) return { ...state, draft }
  if (!draft.concert.setlist.length || untouchedImport(draft)) return { ...state, draft: { ...draft, importedSetlist: rows, concert: { ...draft.concert, setlist: rows } } }
  return { ...state, draft: { ...draft, setlistImport: { status: 'offered', rows } } }
}
export function acceptSetlistOffer(state: WizardState): WizardState {
  const offer = state.draft.setlistImport
  if (offer?.status !== 'offered') return state
  const draft = { ...state.draft }; delete draft.setlistImport
  return { ...state, draft: { ...draft, importedSetlist: offer.rows, concert: { ...draft.concert, setlist: offer.rows } } }
}
export function dismissSetlistOffer(state: WizardState): WizardState { const draft = { ...state.draft }; delete draft.setlistImport; return { ...state, draft } }
export function reopenWizardEvent(state: WizardState): WizardState {
  const next = detachWizardEvent(withoutImportedSetlist(state))
  return { ...next, draft: { ...next.draft, concert: { ...next.draft.concert, title: '' } } }
}
export function beginWizardEventChange(state: WizardState): WizardState {
  const next = detachWizardEvent(withoutImportedSetlist(state))
  return { ...next, draft: { ...next.draft, eventChoicePending: true } }
}
export function changeTourInput(input: TourDraftInput, patch: Partial<TourDraftInput>): TourDraftInput { return { ...input, ...patch, ...(patch.name !== undefined && patch.name !== input.name ? { selection: null } : {}) } }
export function validArtistDraft(input: ArtistDraftInput) {
  return !!input.name.trim() && input.name.length <= 255 && (input.type?.length ?? 0) <= 255 && (input.disambiguation?.length ?? 0) <= 255
}
export function normalizeArtistDraft(input: ArtistDraftInput): ArtistDraftInput {
  return { ...input, name: input.name.trim(), type: input.type?.trim() || null, disambiguation: input.disambiguation?.trim() || null }
}
export function changeArtistInput(input: ArtistDraftInput, patch: Partial<ArtistDraftInput>): ArtistDraftInput { return { ...input, ...patch, ...(patch.name !== undefined && patch.name !== input.name ? { selection: null } : {}) } }
export function changeSongInput(input: SongDraftInput, patch: Partial<SongDraftInput>): SongDraftInput { return { ...input, ...patch, ...(patch.title !== undefined && patch.title !== input.title ? { selection: null } : {}) } }
export function changeWizardEntry(entry: WizardEntry, patch: Partial<WizardEntry>): WizardEntry {
  const next: WizardEntry = { ...changeSetlistEntry(entry, patch) }
  if (patch.title !== undefined && patch.title !== entry.title && patch.songDraft === undefined) delete next.songDraft
  if (patch.artist !== undefined && patch.artist !== entry.artist && patch.performerDraft === undefined) delete next.performerDraft
  if (next.type === 'note') { next.artist = ''; next.tape = false; delete next.songDraft; delete next.performerDraft; delete next.songCatalogId; delete next.artistCatalogId }
  return next
}
export function wizardStepError(state: WizardState, step: WizardStep): string | null {
  try {
    if (step === 'tour' && state.draft.lineupReview?.tour) throw new Error('Review the previous Tour for your new Artist.')
    if (step === 'event' && state.draft.eventChoicePending) throw new Error('Choose an Event or create one manually to continue.')
    if (step === 'event' && state.draft.lineupReview?.event) throw new Error('Review the selected Event for your new Artist or Tour.')
    if (step === 'artist' || step === 'tour') {
      const choices = step === 'artist' ? state.draft.artists : state.draft.tours
      if (choices.length > 100 || choices.some(c => !c.name.trim() || c.name.length > 255)) throw new Error('Enter valid names (up to 100 choices).')
      const keys = choices.map(choice => choice.catalogId ? `local:${choice.catalogId}` : choice.draft ? choice.draft.input.selection && 'ref' in choice.draft && choice.draft.ref ? `${choice.draft.ref.provider}:${choice.draft.ref.resourceType}:${choice.draft.ref.externalId}` : choice.draft.input.selection && choice.draft.mbid ? `musicbrainz:${choice.draft.mbid}` : `draft:${choice.draft.key}` : null).filter(Boolean)
      if (new Set(keys).size !== keys.length) throw new Error('Choose each identity only once.')
    }
    if (step === 'event') finishConcertDraft(state.draft)
    if (step === 'setlist') validateRows(state.draft.concert.setlist)
    return null
  } catch (error) { return error instanceof Error ? error.message : 'Check the draft.' }
}
function validateRows(rows: WizardEntry[]) {
  if (rows.length > 1000 || new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Check setlist entry identities.')
  for (const row of rows) if (!catalogUuid(row.id) || !row.title.trim() || row.title.length > 2000 || row.artist.length > 2000 || row.type === 'note' && (row.tape || row.songCatalogId || row.artistCatalogId || row.songDraft || row.performerDraft)) throw new Error('Check each setlist row.')
}
export function moveWizard(state: WizardState, step: WizardStep): WizardState {
  const error = wizardSteps.indexOf(step) > wizardSteps.indexOf(state.step) ? wizardStepError(state, state.step) : null
  if (error) throw new Error(error)
  return { ...state, step }
}
export function registerTourDrafts(tours: WizardTourChoice[], eventId: string | undefined, pending: PendingCatalog) {
  tours.forEach((choice, index) => {
    const draft = choice.draft
    if (!draft) return
    if (choice.catalogId || eventId || choice.name !== draft.input.name) throw new Error('Choose one Tour identity.')
    if (!catalogUuid(draft.key) || !draft.input.name.trim() || draft.input.name.length > 255 || draft.input.selection !== null && (typeof draft.input.selection !== 'string' || !draft.input.selection.trim() || draft.input.selection.length > 32768)) throw new Error('Check new Tour fields.')
    if (pending.artists[draft.key] || pending.songs[draft.key]) throw new Error('Draft identities must be distinct.')
    pending.tours ??= {}; pending.tourChoices ??= {}
    const previous = pending.tours[draft.key]
    if (previous && JSON.stringify(previous) !== JSON.stringify(draft.input)) throw new Error('Check catalog draft identity.')
    pending.tours[draft.key] = { name: draft.input.name, selection: draft.input.selection }
    pending.tourChoices[String(index)] = draft.key
  })
}
export function pendingTourCatalog(tours: WizardTourChoice[], eventId?: string): PendingCatalog | undefined {
  const pending: PendingCatalog = { artists: {}, songs: {}, lineup: {}, entries: {} }
  registerTourDrafts(tours, eventId, pending)
  return pending.tours ? pending : undefined
}
export function finishWizard(state: WizardState, today = todayKey()): WizardSubmission {
  for (const step of wizardSteps) { const error = wizardStepError(state, step); if (error) throw new Error(error) }
  const pending: PendingCatalog = { artists: {}, songs: {}, lineup: {}, entries: {} }
  const register = <T extends ArtistDraftInput | SongDraftInput,>(map: Record<string, T>, draft: { key: string; input: T }) => {
    if (!catalogUuid(draft.key) || map[draft.key] && JSON.stringify(map[draft.key]) !== JSON.stringify(draft.input)) throw new Error('Check catalog draft identity.')
    const label = 'name' in draft.input ? draft.input.name : draft.input.title
    if (!label.trim() || label.length > 255 || draft.input.disambiguation && draft.input.disambiguation.length > 255 || 'type' in draft.input && draft.input.type && draft.input.type.length > 255) throw new Error('Check new catalog fields.')
    map[draft.key] = draft.input
  }
  state.draft.artists.forEach((choice, index) => { if (choice.draft) {
    if (choice.catalogId || state.draft.eventId || choice.name !== choice.draft.input.name) throw new Error('Choose one Artist identity.')
    register(pending.artists, choice.draft); pending.lineup[String(index)] = choice.draft.key
  } })
  const setlist = state.draft.concert.setlist.map(entry => {
    const { songDraft, performerDraft, ...saved } = entry
    const refs: { song?: string; artist?: string } = {}
    if (songDraft) { if (saved.songCatalogId || saved.type !== 'song' || !showsSong(saved.title, songDraft.input.title)) throw new Error('Choose one Song identity.'); register(pending.songs, songDraft); refs.song = songDraft.key }
    if (performerDraft) { if (saved.artistCatalogId || saved.type !== 'song' || saved.artist !== performerDraft.input.name) throw new Error('Choose one performer identity.'); register(pending.artists, performerDraft); refs.artist = performerDraft.key }
    if (refs.song || refs.artist) pending.entries[entry.id] = refs
    return saved
  })
  for (const key of Object.keys(pending.artists)) if (pending.songs[key]) throw new Error('Draft identities must be distinct.')
  registerTourDrafts(state.draft.tours, state.draft.eventId, pending)
  if (state.draft.providerEvent) pending.event = { selection: state.draft.providerEvent.selection }
  if (state.draft.providerVenue) pending.venue = { selection: state.draft.providerVenue.selection }
  const result = finishConcertDraft(state.draft)
  const catalog = result.concert.catalog!
  const tours = catalog.tours.map(choice => ({ name: choice.name, catalogId: choice.catalogId }))
  const interested = concertTiming(state.draft.dateText, today) !== 'past' && result.concert.interested
  return { ...result, concert: { ...result.concert, interested, catalog: { ...catalog, tours }, setlist }, ...(Object.keys(pending.artists).length || Object.keys(pending.songs).length || Object.keys(pending.tours ?? {}).length || pending.event || pending.venue ? { pendingCatalog: pending } : {}) }
}
