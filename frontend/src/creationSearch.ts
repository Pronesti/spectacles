import type { CatalogByKind, CatalogPage } from './catalog.ts'
import { matchesPlace, placeFilters } from './places.ts'
import type { Place } from './places.ts'
import type { CatalogFilters } from './catalogApi.ts'
import type { CatalogAccess } from './components/CatalogPicker.tsx'
import type { MusicBrainzAccess } from './components/EntityAutocomplete.tsx'
import type { CatalogProvidersAccess } from './catalogProvidersApi.ts'
import type { ArtistScope, PerformanceFilters, PerformanceSummary, SetlistOverview, TourSearchSuggestion, VenueSuggestion } from './catalogProviders.ts'
import type { MusicBrainzCandidate } from './musicbrainz.ts'
import { tourSuggestionKey } from './catalogProviders.ts'
import { formatDate, todayKey } from './domain.ts'
import type { EventDate } from './domain.ts'
import { concertTiming } from './concertWizard.ts'
export type CreationKind = 'artists' | 'tours' | 'venues' | 'events'
export type CreationMatch = { [K in CreationKind]: { type: 'local'; kind: K; row: CatalogByKind[K] } }[CreationKind]
  | { type: 'musicbrainz'; candidate: MusicBrainzCandidate }
  | { type: 'tour'; candidate: TourSearchSuggestion }
  | { type: 'venue'; candidate: VenueSuggestion }
  | { type: 'performance'; candidate: PerformanceSummary }
export type CreationResult = { items: CreationMatch[]; messages: string[]; partial: boolean; nextPage?: number; nextCursor?: string }
export type CreationSearch = { kind: CreationKind; catalog: CatalogAccess; musicbrainz: MusicBrainzAccess; providers?: CatalogProvidersAccess; filters?: CatalogFilters; artist?: ArtistScope; performance?: PerformanceFilters }
export function describeCreationMatch(match: CreationMatch) {
  if (match.type === 'local') {
    const row = match.row
    return { key: `local:${match.kind}:${row.id}`, label: 'title' in row ? row.title : row.name, image: 'imageUrl' in row ? row.imageUrl : null, source: 'Your catalog', detail: 'date' in row ? [formatDate(row.date), row.venue?.name].filter(Boolean).join(' · ') : 'city' in row ? row.city ?? '' : 'disambiguation' in row ? row.disambiguation ?? '' : '' }
  }
  if (match.type === 'musicbrainz') { const c = match.candidate; return { key: `musicbrainz:${c.kind}:${c.id}`, label: c.label, source: c.local ? 'Your catalog' : 'MusicBrainz', detail: [c.disambiguation, c.area, c.country].filter(Boolean).join(' · ') } }
  if (match.type === 'tour' && !match.candidate.ref) return { key: tourSuggestionKey(match.candidate), label: match.candidate.values.name, source: 'setlist.fm', detail: 'Tour name · confirm manually' }
  const c = match.candidate
  if (!c.ref) throw new Error('Invalid provider identity')
  return { key: `${c.ref.provider}:${c.ref.resourceType}:${c.ref.externalId}`, label: 'values' in c ? c.values.name : `${c.artistName} at ${c.venueName}`, source: c.ref.provider === 'setlist_fm' ? 'setlist.fm' : 'MusicBrainz', detail: 'date' in c ? `${formatDate(c.date)} · ${c.city}` : 'city' in c.values ? c.values.city : '' }
}
export function mergeCreationMatches(items: CreationMatch[]): CreationMatch[] {
  const unique = [...new Map(items.map(item => [describeCreationMatch(item).key, item])).values()]
  const localIds = new Set(unique.filter(item => item.type === 'local' && item.kind === 'events').map(item => item.row.id))
  return [...unique.filter(item => item.type === 'local'), ...unique.filter(item => item.type !== 'local' && !(item.type === 'performance' && item.candidate.localEventId && localIds.has(item.candidate.localEventId)))]
}
export async function searchCreation(options: CreationSearch, query: string, signal: AbortSignal, page = 1, cursor?: string): Promise<CreationResult> {
  const q = query.trim(), length = [...q].length
  const date = options.kind === 'events' && /^\d{4}-\d{2}-\d{2}$/.test(q) && !Number.isNaN(Date.parse(`${q}T00:00:00Z`)) && new Date(`${q}T00:00:00Z`).toISOString().slice(0, 10) === q ? q : undefined
  const empty: CreationResult = { items: [], messages: [], partial: false }
  if (signal.aborted || length > 0 && length < 3 || !options.catalog.enabled) return empty
  const browsing = options.kind === 'tours' && !length && !!options.artist
  const artistScope = options.performance?.artistUuid ? { artist_uuid: options.performance.artistUuid } : options.performance?.artistMbid ? { artist_mbid: options.performance.artistMbid } : undefined
  const local: CatalogPage<CatalogByKind[CreationKind]> = cursor && options.kind === 'events' ? { items: [], total: 0, page: 1, lastPage: 1 } : await options.catalog.client.search(options.kind, { ...options.filters, ...(date && artistScope ? { ...artistScope, year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) } : { q }) }, length ? page : 1, signal, length || browsing ? 20 : 5)
  if (signal.aborted) return empty
  const localResult = { ...empty, items: local.items.map(row => ({ type: 'local', kind: options.kind, row }) as CreationMatch), ...(length && page < local.lastPage ? { nextPage: page + 1 } : {}) }
  if (!browsing && !length || length && options.kind !== 'events' && local.total || options.kind === 'events' && page > 1 && !cursor) return localResult
  const reads: Promise<CreationResult>[] = []
  if (!cursor && options.musicbrainz.enabled && (options.kind === 'artists' || options.kind === 'tours') && (options.kind !== 'tours' || options.artist)) {
    reads.push(options.musicbrainz.client.search(options.kind === 'artists' ? 'artist' : 'series', q, signal, options.filters).then(rows => ({ ...empty, items: rows.map(candidate => ({ type: 'musicbrainz', candidate })) })))
  }
  const providers = options.providers
  if (providers?.enabled) {
    if (options.kind === 'tours' && options.artist) reads.push(providers.client.tours(options.artist, q, signal, cursor).then(p => ({ items: p.items.map(candidate => ({ type: 'tour', candidate })), messages: [], partial: p.partial, nextCursor: p.nextCursor ?? undefined })))
    if (options.kind === 'venues') reads.push(providers.client.places(q, signal).then(p => ({ items: p.items.map(candidate => ({ type: 'venue', candidate })), messages: [], partial: p.partial })))
    if (options.kind === 'events' && options.performance && (options.performance.artistUuid || options.performance.artistMbid || options.performance.venueId)) reads.push(providers.client.performances({ ...options.performance, q, ...(date && !options.performance.date ? { date } : {}), ...(date && options.performance.period === 'past' && !options.performance.year ? { year: Number(date.slice(0, 4)) } : {}), ...(cursor ? { cursor } : {}) }, signal).then(p => ({ items: p.items.map(candidate => ({ type: 'performance', candidate })), messages: [], partial: p.partial, nextCursor: p.nextCursor ?? undefined })))
  }
  const result = { ...localResult, messages: [] as string[] }
  if (providers?.enabled && options.kind === 'events' && !reads.length) result.messages.push('Online event search needs an identified Artist or Venue. You can enter details manually.')
  for (const read of await Promise.allSettled(reads)) {
    if (signal.aborted) return empty
    if (read.status === 'fulfilled') { result.items.push(...read.value.items); result.partial ||= read.value.partial; result.nextCursor ??= read.value.nextCursor }
    else {
      const error = read.reason
      if (error?.status === 401) { if (options.kind === 'artists') options.musicbrainz.onUnauthorized(); else providers?.onUnauthorized() }
      result.messages.push(error instanceof Error ? error.message : 'Online matches are unavailable. You can create manually.')
    }
  }
  result.items = browsing ? uniqueByName(mergeCreationMatches(result.items)) : mergeCreationMatches(result.items)
  return result
}
function uniqueByName(items: CreationMatch[]): CreationMatch[] {
  const seen = new Set<string>()
  return items.filter(item => { const name = comparableName(describeCreationMatch(item).label); if (seen.has(name)) return false; seen.add(name); return true })
}
export function filterBrowsedMatches(result: CreationResult, query: string): CreationResult {
  const term = comparableName(query)
  return { ...result, items: result.items.filter(item => comparableName(describeCreationMatch(item).label).includes(term)), nextPage: undefined, nextCursor: undefined }
}
export type EventCriteria = { date: string; artist?: ArtistScope; artistName: string; tourName?: string; venueCatalogId?: string; venueName?: string; place?: Place }
export async function suggestEvents(options: Pick<CreationSearch, 'catalog' | 'providers'>, criteria: EventCriteria, signal: AbortSignal, today = todayKey()): Promise<CreationMatch[]> {
  const timing = concertTiming(criteria.date, today), artistName = criteria.artistName.trim()
  if (!timing || !artistName || !options.catalog.enabled || signal.aborted) return []
  const [year, month, day] = criteria.date.split('-').map(Number)
  const artistFilter: CatalogFilters = criteria.artist?.artistUuid ? { artist_uuid: criteria.artist.artistUuid } : criteria.artist?.artistMbid ? { artist_mbid: criteria.artist.artistMbid } : { q: artistName }
  const narrowed = async (read: (narrow: boolean) => Promise<CreationMatch[]>, narrowable: boolean) => { const items = await read(narrowable); return items.length || !narrowable || signal.aborted ? items : read(false) }
  const savedEvents = (narrow: boolean) => options.catalog.client.search('events', { ...artistFilter, year, month, day, ...(narrow && criteria.venueCatalogId ? { venue_uuid: criteria.venueCatalogId } : {}) }, 1, signal, 20).then(page => page.items.filter(row => matchesPlace(criteria.place, row.venue)).map(row => ({ type: 'local', kind: 'events', row }) as CreationMatch))
  const reads: Promise<CreationMatch[]>[] = [narrowed(savedEvents, !!criteria.venueCatalogId)]
  const providers = options.providers
  const performances = (narrow: boolean) => providers!.client.performances({ period: timing, date: criteria.date, ...criteria.artist, artistName, ...placeFilters(criteria.place), ...(narrow && criteria.tourName ? { tourName: criteria.tourName } : {}), ...(narrow && criteria.venueName ? { venueName: criteria.venueName } : {}) }, signal).then(page => page.items.map(candidate => ({ type: 'performance', candidate }) as CreationMatch))
  if (providers?.enabled) reads.push(narrowed(performances, !!(criteria.tourName || criteria.venueName)))
  const settled = await Promise.allSettled(reads)
  if (signal.aborted) return []
  const items: CreationMatch[] = []
  settled.forEach((read, index) => {
    if (read.status === 'fulfilled') items.push(...read.value)
    else if (read.reason?.status === 401) { if (index === 0) options.catalog.onUnauthorized(); else providers?.onUnauthorized() }
  })
  return mergeCreationMatches(items)
}
export type EventSuggestionView = { key: string; eventId: string | null; title: string; date: EventDate; venue: string; city: string; source: string; sameVenue: boolean; setlist: string | null }
export function describeSetlist(setlist: SetlistOverview | null | undefined): string | null {
  if (!setlist) return null
  if (!setlist.songCount) return 'No setlist posted yet'
  const count = setlist.songCount === 1 ? '1 song' : `${setlist.songCount} songs`
  if (!setlist.openingSong) return `Setlist of ${count}`
  return setlist.closingSong ? `${count}, opening with “${setlist.openingSong}” and closing with “${setlist.closingSong}”` : `${count}, opening with “${setlist.openingSong}”`
}
const comparableName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').trim()
export function eventSuggestionView(match: CreationMatch, criteria: Pick<EventCriteria, 'venueCatalogId' | 'venueName'>): EventSuggestionView {
  const key = describeCreationMatch(match).key
  const sameName = (venue: string) => !!criteria.venueName && !!venue && comparableName(venue) === comparableName(criteria.venueName)
  if (match.type === 'local' && match.kind === 'events') {
    const venue = match.row.venue
    return { key, eventId: match.row.id, title: match.row.title, date: match.row.date, venue: venue?.name ?? '', city: venue?.city ?? '', source: 'In your catalog', sameVenue: !!venue && (venue.id === criteria.venueCatalogId || sameName(venue.name)), setlist: null }
  }
  if (match.type === 'performance') { const c = match.candidate; return { key, eventId: c.localEventId, title: c.artistName, date: c.date, venue: c.venueName, city: c.city, source: 'setlist.fm', sameVenue: sameName(c.venueName), setlist: describeSetlist(c.setlist) } }
  throw new Error('Only Events can be suggested.')
}
