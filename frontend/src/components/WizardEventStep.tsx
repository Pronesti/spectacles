import { InteractionFieldset } from './InteractionFieldset'
import { Button, DateField, DateInput, DateSegment, Label } from 'react-aria-components'
import { parseDate } from '@internationalized/date'
import { discoveryQuery } from '../discoveryQuery'
import { RecoveredSearch } from './RecoveredSearch'
import { EventSuggestions } from './EventSuggestions'
import { useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { Concert } from '../domain'
import { adoptWizardEvent, concertTiming, detachWizardEvent, keepWizardEvent, reopenWizardEvent, withAttendanceDefaults } from '../concertWizard'
import type { WizardState } from '../concertWizard'
import type { WizardStepProps } from './wizardTypes'
import { Icon } from './Icon'
import { DateBlock } from './DateBlock'
import { formatDateText, fromKey } from '../domain'
import { CreationSearch } from './CreationSearch'
import { CreationSelection } from './CreationSelection'
import { EventCatalogPicker } from './EventCatalogPicker'
import { PerformancePicker } from './PerformancePicker'
import { prepareVenueDraft, applyVenueDraft, validVenueDraft } from '../venueDraft'
import { VenueDraftFields } from './VenueDraftFields'
import { ConcertRecoveryContext, useRecoveryField } from './ConcertRecovery'
import { applyPerformance, applyManualPerformance, applyProviderVenue, applyLocalVenue, providerArtistScopes } from '../providerDraft'
import type { PerformanceSummary, VenueSuggestion, VenueValues } from '../catalogProviders'
import type { CreationMatch } from '../creationSearch'
import { describeCreationMatch } from '../creationSearch'
import { CatalogProvidersError } from '../catalogProvidersApi'
import { createLatestRead } from '../catalogApi'
import { LocationFields } from './LocationFields'
import { placeFilters } from '../places'
import type { Place } from '../places'
function dateFieldValue(value: string) {
  try { return value ? parseDate(value) : null } catch { return null }
}
export function WizardEventStep({ state, onChange: commit, onEditingChange, catalog, musicbrainz, providers, venues, continueAction, attendedEventIds }: WizardStepProps) {
  const latestState = useRef(state)
  useLayoutEffect(() => { latestState.current = state }, [state])
  const onChange = (next: WizardState) => commit(withAttendanceDefaults(latestState.current, next))
  const draft = state.draft, recovery = useContext(ConcertRecoveryContext)
  const [localEditing, setLocalEditing] = useState(false), [performanceEditing, setPerformanceEditing] = useState(false), [legacyEditing, setLegacyEditing] = useState(false)
  const [localPick, setLocalPick] = useState<string>(), [performancePick, setPerformancePick] = useState<PerformanceSummary>()
  const [pickedKey, setPickedKey] = useState<string>(), [pickLoading, setPickLoading] = useState(false)
  const [venueQuery, setVenueQuery] = useRecoveryField('venueQuery', '')
  const [placeQuery, setPlaceQuery] = useRecoveryField('placeQuery', '')
  const [venueEditor, setVenueEditor] = useRecoveryField('venueEditor', null)
  const venueSearch = discoveryQuery(venueQuery, placeQuery)
  const [changingVenue, setChangingVenue] = useState(false), [editingEventName, setEditingEventName] = useState(false)
  const eventNameInput = useRef<HTMLInputElement>(null)
  useEffect(() => { if (editingEventName) eventNameInput.current?.focus() }, [editingEventName])
  const changingEvent = !!draft.eventChoicePending
  const [placeBusy, setPlaceBusy] = useState(false), [placeError, setPlaceError] = useState(''), [latest] = useState(createLatestRead)
  const recoveredEditor = recovery?.controller.snapshot.fields.venueEditor ?? venueEditor
  const artist = draft.artists.length === 1 ? providerArtistScopes(state)[0]?.scope : undefined
  const sourceLocked = !!(draft.eventId || draft.providerEvent), reviewing = localEditing || performanceEditing || legacyEditing || !!recoveredEditor && !sourceLocked || placeBusy
  const manualSelected = !sourceLocked && !changingEvent && !!draft.concert.title
  const exactDate = draft.precision === 'exact' ? draft.dateText : '', timing = concertTiming(exactDate)
  const performance = { period: timing ?? 'past', ...artist, ...(draft.tours.length === 1 ? { tourName: draft.tours[0].name } : {}) }
  useEffect(() => { onEditingChange(reviewing); return () => onEditingChange(false) }, [reviewing, onEditingChange])
  useEffect(() => { if (changingEvent) commit(reopenWizardEvent(latestState.current)) }, [changingEvent, commit])
  useEffect(() => () => latest.cancel(), [latest, providers?.sessionKey, providers?.enabled])
  const place = draft.place, tourName = draft.tours.length === 1 ? draft.tours[0].name : undefined, artistLabel = draft.artists.length === 1 ? draft.artists[0].name : ''
  const firstDateKey = providers?.enabled && tourName && artistLabel && !sourceLocked && !changingEvent && !exactDate ? JSON.stringify([artist, artistLabel, tourName, placeFilters(place), providers.sessionKey]) : null
  const [firstDateLookup, setFirstDateLookup] = useState<{ key: string; status: 'loading' | 'done'; performances: number; found: boolean } | null>(null)
  const lookedUp = useRef(new Set<string>())
  useEffect(() => {
    const client = providers
    if (!firstDateKey || !client || lookedUp.current.has(firstDateKey)) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      lookedUp.current.add(firstDateKey)
      setFirstDateLookup({ key: firstDateKey, status: 'loading', performances: 0, found: false })
      client.client.firstDate({ period: 'past', ...artist, artistName: artistLabel, tourName, ...placeFilters(latestState.current.draft.place) }, controller.signal).then(found => {
        if (controller.signal.aborted) return
        setFirstDateLookup({ key: firstDateKey, status: 'done', performances: found.performances, found: !!found.date })
        const current = latestState.current
        if (found.date && !(current.draft.precision === 'exact' && current.draft.dateText)) commit(withAttendanceDefaults(current, { ...current, draft: { ...current.draft, precision: 'exact', dateText: found.date, firstDate: found.date } }))
      }, error => {
        if (controller.signal.aborted) return
        lookedUp.current.delete(firstDateKey)
        setFirstDateLookup(null)
        if (error instanceof CatalogProvidersError && error.status === 401) client.onUnauthorized()
      })
    }, 500)
    return () => { clearTimeout(timer); controller.abort() }
    // oxlint-disable-next-line react/exhaustive-deps
  }, [firstDateKey])
  const changePlace = (next: Place) => { const nextDraft = { ...draft, place: next }; if (draft.firstDate && draft.dateText === draft.firstDate) { nextDraft.dateText = ''; delete nextDraft.firstDate } onChange({ ...state, draft: nextDraft }) }
  const setDraft = (patch: Partial<typeof draft>) => onChange({ ...state, draft: { ...draft, ...patch } })
  const clearEventName = () => { setEditingEventName(false); onChange(reopenWizardEvent(state)) }
  const field = <K extends keyof Concert,>(key: K, value: Concert[K]) => setDraft({ concert: { ...draft.concert, [key]: value } })
  const currentVenue = draft.pendingVenue ?? venues.find(v => v.id === draft.concert.venueId)
  const choosePlace = (candidate: VenueSuggestion) => {
    if (!providers?.enabled) return
    setPlaceBusy(true); setPlaceError('')
    void latest.run(signal => providers.client.place(candidate.ref.externalId, signal), detail => {
      setPlaceBusy(false)
      if (detail.localId) { onChange(applyProviderVenue(latestState.current, detail)); setChangingVenue(false) }
      else setVenueEditor({ name: detail.values.name, city: detail.values.city, address: detail.values.address ?? '', aliasesText: detail.values.aliases.join('\n'), lat: detail.values.lat === null ? '' : String(detail.values.lat), lng: detail.values.lng === null ? '' : String(detail.values.lng), selection: detail.selection, ref: detail.ref, metadata: detail.values, linkedRefs: detail.linkedRefs, url: detail.url, venueUrl: detail.venueUrl, venueSources: detail.venueSources })
    }, e => { setPlaceBusy(false); setPlaceError(e instanceof Error ? e.message : 'Venue details unavailable. Choose again or create manually.'); if (e instanceof CatalogProvidersError && e.status === 401) providers.onUnauthorized() })
  }
  const confirmVenue = (values: VenueValues, selection: string | null, source?: VenueSuggestion) => {
    onChange(applyVenueDraft(latestState.current, { values, selection, source }))
    setVenueEditor(null); setChangingVenue(false)
  }
  useImperativeHandle(continueAction, () => () => {
    if (!recoveredEditor || !validVenueDraft(recoveredEditor) || sourceLocked || changingEvent || localEditing || performanceEditing || legacyEditing || placeBusy) return null
    const next = applyVenueDraft(latestState.current, prepareVenueDraft(recoveredEditor))
    setVenueEditor(null); setChangingVenue(false)
    return next
  })
  const selectEvent = (option: CreationMatch) => {
    setPickedKey(describeCreationMatch(option).key)
    if (option.type === 'local' && option.kind === 'events') { setLocalPick(option.row.id); setPerformancePick(undefined) }
    if (option.type === 'performance') { setPerformancePick(option.candidate); setLocalPick(undefined) }
  }
  const artistName = draft.artists.length === 1 ? draft.artists[0].name : ''
  const selectedVenueName = currentVenue?.name || (draft.concert.venueId === 'new' ? draft.venueName : '')
  if (draft.lineupReview?.event) return <div className="creation-step creation-event-step">
    <p className="creation-context">{draft.artists.map(artist => artist.name).join(' · ')}{draft.tours.length ? ` · ${draft.tours.map(tour => tour.name).join(' · ')}` : ''}</p>
    <CreationSelection label="Selected Event" name={draft.concert.title || 'Selected Event'} detail={`${draft.dateText || 'Date to confirm'} · ${selectedVenueName || 'Venue to confirm'}`} />
    <div role="alert" className="creation-conflict"><p>This Event was selected for {draft.lineupReview.event.artists.map(artist => artist.name).join(' · ')}{draft.lineupReview.event.tours.length ? ` · ${draft.lineupReview.event.tours.map(tour => tour.name).join(' · ')}` : ''}. Create a new Event to use your changed Artist or Tour. Your notes and setlist stay.</p><Button type="button" onPress={() => onChange(detachWizardEvent(state))}>Create new Event using these details</Button><Button type="button" onPress={() => onChange(keepWizardEvent(state))}>Keep selected Event</Button></div>
  </div>
  return <div className="creation-step creation-event-step">
    <p className="creation-context">{draft.artists.map(a => a.name).join(' · ')}{draft.tours.length > 0 ? ` · ${draft.tours.map(t => t.name).join(' · ')}` : ''}</p>
    {!sourceLocked && !manualSelected && <p className="creation-intro">Narrow it down by place, date and venue. Matching concerts appear below.</p>}
    {sourceLocked && !changingEvent && <CreationSelection className="resolved-event" label="Event / performance" name={draft.concert.title || draft.artists[0]?.name || 'Selected Event'} leading={draft.precision === 'exact' && draft.dateText ? <DateBlock date={fromKey(draft.dateText)} timing={timing} /> : undefined} detail={<><span className="resolved-line">{formatDateText(draft.dateText)}</span><span className="resolved-line"><Icon name="pin" size={13} />{[selectedVenueName || 'Venue to confirm', currentVenue?.city].filter(Boolean).join(' · ')}</span>{draft.tours.length > 0 && <span className="resolved-line"><Icon name="music" size={13} />{draft.tours.map(tour => tour.name).join(' · ')}</span>}<span className="event-suggestion-tags"><span className="source-chip">{draft.providerEvent ? 'From setlist.fm' : 'From your catalog'}</span></span></>} onChange={clearEventName} />}
    {manualSelected && <div className="manual-event-selection">
      <CreationSelection label="Event / performance" name={draft.concert.title || draft.artists[0]?.name || 'New Event'} detail="Manual entry" actions={<>
        <Button type="button" className="icon-button" aria-label={editingEventName ? 'Finish editing Event name' : 'Edit Event name'} aria-expanded={editingEventName} onPress={() => setEditingEventName(!editingEventName)}><Icon name="edit" size={18} /></Button>
        <Button type="button" className="icon-button" aria-label="Clear Event" onPress={clearEventName}><Icon name="close" size={18} /></Button>
      </>} />
      {editingEventName && <label>Event name<input ref={eventNameInput} maxLength={255} value={draft.concert.title} onChange={event => field('title', event.target.value)} /></label>}
    </div>}
    {recovery?.controller.snapshot.fields.historyPerformancePreview && <details open><summary>Finish previous performance review</summary><PerformancePicker previewOnly history providers={providers} filters={recovery.controller.snapshot.fields.historyPerformanceFilters ?? { period: 'past' }} onApply={preview => onChange(applyPerformance(latestState.current, preview, venues))} onApplyManual={manual => onChange(applyManualPerformance(latestState.current, manual))} onEditingChange={setLegacyEditing} /></details>}
    {!sourceLocked && !changingEvent && <InteractionFieldset disabled={reviewing} className="wizard-shared-fields event-location"><LocationFields idPrefix="event" fieldClassName="form-select" value={place ?? { countryCode: null, region: null, city: null }} onChange={changePlace} providers={providers} known={venues} isDisabled={reviewing} /></InteractionFieldset>}
    {!sourceLocked && !changingEvent && <InteractionFieldset disabled={reviewing} className="manual-event-date wizard-shared-fields">
      <DateField className="event-date-label" isRequired isDisabled={reviewing} minValue={parseDate('0001-01-01')} maxValue={parseDate('9999-12-31')} value={dateFieldValue(draft.precision === 'exact' ? draft.dateText : '')} onChange={value => { const dateText = value?.toString() ?? ''; const next = { ...draft, precision: 'exact' as const, dateText }; if (dateText !== draft.firstDate) delete next.firstDate; onChange({ ...state, draft: next }) }}>
        <Label>Date</Label>
        <DateInput className="event-date-input">{segment => <DateSegment segment={segment} />}</DateInput>
      </DateField>
      {firstDateLookup?.key === firstDateKey && firstDateLookup?.status === 'loading' && <p className="hint first-date-status" role="status"><span className="spinner" aria-hidden="true" />Looking for the first {tourName} show{place?.city ? ` in ${place.city}` : ''}…</p>}
      {firstDateLookup?.key === firstDateKey && firstDateLookup?.status === 'done' && !firstDateLookup.found && <p className="hint first-date-status" role="status">No {tourName} shows found{place?.city ? ` in ${place.city}` : place?.region ? ` in ${place.region}` : place?.countryCode ? ' in this country' : ''} on setlist.fm. Widen the place or enter the date.</p>}
      {draft.firstDate && draft.dateText === draft.firstDate && <p className="hint first-date-status" role="status">First {tourName ?? 'tour'} show found{place?.city ? ` in ${place.city}` : ''}{firstDateLookup && firstDateLookup.performances > 1 ? ` (${firstDateLookup.performances} shows)` : ''}. Change the date for another night.</p>}
    </InteractionFieldset>}
    {!sourceLocked && !changingEvent && <>
    {selectedVenueName && !recoveredEditor && <CreationSelection label="Venue" name={selectedVenueName} detail={currentVenue ? currentVenue.city : draft.concert.venueId === 'new' ? draft.city : ''} onChange={() => setChangingVenue(true)} />}
    <InteractionFieldset disabled={reviewing} className="wizard-shared-fields">
      {(!selectedVenueName || changingVenue) && <><CreationSearch kind="venues" label="Venue" filters={{ ...(place?.city ? { city: place.city } : {}), ...(place?.countryCode ? { country_code: place.countryCode } : {}) }} query={venueSearch.value} onQuery={setVenueQuery} catalog={catalog} musicbrainz={musicbrainz} providers={providers} onPick={option => { if (option.type === 'local' && option.kind === 'venues') { onChange(applyLocalVenue(state, option.row, venues)); setChangingVenue(false) } if (option.type === 'venue') choosePlace(option.candidate) }} onCreate={() => setVenueEditor({ name: venueQuery, city: '', address: '', aliasesText: '', lat: '', lng: '', selection: null })} /><RecoveredSearch value={venueSearch.alternative} onUse={() => { setVenueQuery(placeQuery); setPlaceQuery('') }} /></>}
      {changingVenue && <Button type="button" className="text-button" onPress={() => setChangingVenue(false)}>Keep current Venue</Button>}
    </InteractionFieldset>
    {placeBusy && <p role="status">Loading Venue details…</p>}{placeError && <p role="alert">{placeError}</p>}
    {recoveredEditor && <VenueDraftFields onConfirm={confirmVenue} onCancel={() => { setVenueEditor(null); setChangingVenue(false) }} />}
    {artistName && <EventSuggestions attendedEventIds={attendedEventIds} disabled={reviewing} pendingKey={pickLoading && (localPick || performancePick) ? pickedKey : undefined} catalog={catalog} providers={providers} criteria={{ date: exactDate, artist, artistName, ...(draft.tours.length === 1 ? { tourName: draft.tours[0].name } : {}), ...(currentVenue?.catalogId ? { venueCatalogId: currentVenue.catalogId } : {}), ...(selectedVenueName ? { venueName: selectedVenueName } : {}), ...(place ? { place } : {}) }} onPick={selectEvent} />}
    </>}
    <EventCatalogPicker applyOnSelect hideSearch requestedId={localPick} onDismiss={() => setLocalPick(undefined)} quietLoading={!!localPick} onLoadingChange={setPickLoading} recoverDraft musicbrainz={musicbrainz} catalog={catalog} onEditingChange={setLocalEditing} onUse={event => { onChange(adoptWizardEvent(latestState.current, event, venues)); setLocalPick(undefined) }} />
    <PerformancePicker applyOnSelect previewOnly initialSummary={performancePick} onDismiss={() => setPerformancePick(undefined)} quietLoading={!!performancePick} onLoadingChange={setPickLoading} providers={providers} filters={performance} query="" onApply={preview => { onChange(applyPerformance(latestState.current, preview, venues)); setPerformancePick(undefined) }} onApplyManual={manual => { onChange(applyManualPerformance(latestState.current, manual)); setPerformancePick(undefined) }} onEditingChange={setPerformanceEditing} />

    <div className="flag-fields">{timing !== 'past' && <label><input type="checkbox" checked={draft.concert.interested} onChange={e => field('interested', e.target.checked)} /><Icon name="heart" size={18} />Interested</label>}<label><input type="checkbox" checked={draft.concert.ticketsBought} onChange={e => field('ticketsBought', e.target.checked)} /><Icon name="ticket" size={18} />Tickets bought</label></div>
    <label>Notes <span className="optional">optional</span><textarea rows={3} maxLength={2000} value={draft.concert.notes} onChange={e => field('notes', e.target.value)} /></label>
  </div>
}
