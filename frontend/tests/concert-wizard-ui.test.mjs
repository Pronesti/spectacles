import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'
let server, EventSuggestions, ConcertPickStatus, reopenWizardEvent, CreationResults, WizardArtistStep, WizardTourStep, ConcertWizard, EntityAutocomplete, ArtistDraftFields, SongDraftFields, WizardEventStep, WizardSetlistStep, createWizard
const catalog = { enabled: false, sessionKey: 'guest', client: { search: async () => { throw new Error('No SSR fetch') }, event: async () => { throw new Error('No SSR fetch') } }, onUnauthorized: () => {} }
before(async () => {
  server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, cacheDir: fileURLToPath(new URL('../node_modules/.cache/wizard-ui-tests', import.meta.url)), plugins: [react()], server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
  ;({ createWizard, reopenWizardEvent } = await server.ssrLoadModule('/src/concertWizard.ts'))
  ;({ ConcertPickStatus } = await server.ssrLoadModule('/src/components/ConcertPickStatus.tsx'))
  ;({ EventSuggestions } = await server.ssrLoadModule('/src/components/EventSuggestions.tsx'))
  ;({ CreationResults } = await server.ssrLoadModule('/src/components/CreationSearchCombobox.tsx'))
  ;({ WizardArtistStep } = await server.ssrLoadModule('/src/components/WizardArtistStep.tsx'))
  ;({ WizardTourStep } = await server.ssrLoadModule('/src/components/WizardTourStep.tsx'))
  ;({ WizardEventStep } = await server.ssrLoadModule('/src/components/WizardEventStep.tsx'))
  ;({ WizardSetlistStep } = await server.ssrLoadModule('/src/components/WizardSetlistStep.tsx'))
  ;({ ConcertWizard } = await server.ssrLoadModule('/src/components/ConcertWizard.tsx'))
  ;({ EntityAutocomplete } = await server.ssrLoadModule('/src/components/EntityAutocomplete.tsx'))
  ;({ ArtistDraftFields } = await server.ssrLoadModule('/src/components/ArtistDraftFields.tsx'))
  ;({ SongDraftFields } = await server.ssrLoadModule('/src/components/SongDraftFields.tsx'))
})
after(async () => { await server?.close() })

const musicbrainz = { ...catalog, client: { search: async () => { throw new Error('No SSR fetch') } } }
const render = (Component, props) => renderToStaticMarkup(createElement(Component, props))
test('wizard starts with four named steps, one form, Continue and no early Save', () => {
  const html = render(ConcertWizard, { venues: [], catalog, musicbrainz, onClose: () => {}, onSave: async () => {} })
  for (const label of ['Artist', 'Tour', 'Event', 'Setlist']) assert.ok(html.includes(label))
  assert.match(html, /<ol class="wizard-steps" aria-label="Steps"><li><button[^>]*aria-current="step"/); assert.equal((html.match(/<form\b/g) ?? []).length, 1); assert.match(html, /Continue/); assert.doesNotMatch(html, />Save concert</); assert.doesNotMatch(html, />Cancel<|>Back<|>Create manually</); assert.match(html, /aria-label="Close dialog"/)
  const footer = html.slice(html.indexOf('class="form-footer"'))
  assert.match(footer, /^[^]*?<button[^>]*class="button secondary"[^>]*>Discard<\/button><button[^>]*class="button primary"[^>]*>Continue</)
  assert.doesNotMatch(footer.match(/<button[^>]*>Discard</)[0], /disabled/)
})
test('creation results are named by their label and described by their detail', () => {
  const items = [{ key: 'local:artists:a1', label: 'Don Omar', detail: 'Puerto Rican reggaeton', source: 'Your catalog' }, { key: 'create', label: '+ Create manually: Don Omar', detail: '', source: '' }]
  const html = render(CreationResults, { items, loading: false })
  const [result] = html.match(/<div[^>]*role="option"[^>]*>/g)
  const idOf = attribute => result.match(new RegExp(`${attribute}="([^"]+)"`))?.[1]
  assert.match(html, new RegExp(`<strong[^>]*id="${idOf('aria-labelledby')}"[^>]*>Don Omar</strong>`))
  assert.match(html, new RegExp(`<small[^>]*id="${idOf('aria-describedby')}"[^>]*>Puerto Rican reggaeton</small>`))
  assert.match(html, /class="creation-source">Your catalog</)
})
test('combined autocomplete and explicit entity fields expose accessible non-submit actions', () => {
  const html = render(EntityAutocomplete, { kind: 'artists', label: 'Find Artist', catalog, musicbrainz, onPick: () => {} })
  assert.match(html, /role="combobox"/); assert.match(html, /aria-autocomplete="list"/); assert.match(html, /aria-expanded="false"/); assert.match(html, /Create manually/); assert.doesNotMatch(html, /<form/)
  for (const [Component, initial] of [[ArtistDraftFields, { name: '', type: null, disambiguation: null, selection: null }], [SongDraftFields, { title: '', disambiguation: null, selection: null }]]) {
    const fields = render(Component, { initial, onConfirm: () => {}, onCancel: () => {} }); assert.doesNotMatch(fields, /<form/); assert.match(fields, /type="button"[^>]*disabled/)
  }
})

test('setlist rows are named by their title, the review date is spoken, and an empty setlist renders no list', () => {
  const state = createWizard()
  state.draft.dateText = '2027-10-23'
  const props = { state, venues: [], catalog, musicbrainz, onChange: () => {}, onEditingChange: () => {} }
  const empty = render(WizardSetlistStep, props)
  assert.doesNotMatch(empty, /<ol/); assert.doesNotMatch(empty, /aria-label="Review"/); assert.match(empty, /empty setlist/)
  state.draft.artists = [{ name: 'Maná', catalogId: null }]
  state.draft.concert.setlist = [
    { id: 'row-0', type: 'song', title: 'Intro', artist: '', tape: true },
    { id: 'row-1', type: 'song', title: 'Danza Kuduro (acoustic)', artist: 'Carlos Santana', tape: false, songDraft: { key: 'k', input: { title: 'Danza Kuduro', disambiguation: null, selection: null } } },
    { id: 'row-2', type: 'note', title: 'Encore', artist: '', tape: false },
    { id: 'row-3', type: 'song', title: 'Rayando el sol', artist: 'Maná', tape: false },
  ]
  const filled = render(WizardSetlistStep, props)
  assert.doesNotMatch(filled, /empty setlist/)
  assert.match(filled, /<ol class="setlist-sheet" aria-label="Setlist">/); assert.match(filled, /aria-label="Edit 2, Danza Kuduro \(acoustic\)"/); assert.match(filled, /aria-label="Remove 4, Rayando el sol"/)
  assert.match(filled, /aria-hidden="true">1<\/span><span class="setlist-sheet-text"><span class="setlist-sheet-title">Danza Kuduro<\/span><small>\(acoustic\)<\/small><small>\(with Carlos Santana\)<\/small>/)
  assert.match(filled, /aria-hidden="true">2<\/span><span class="setlist-sheet-text"><span class="setlist-sheet-title">Rayando el sol<\/span><\/span>/)
  assert.match(filled, /class="setlist-sheet-note"><span class="setlist-sheet-text">Encore</)
  assert.ok(filled.indexOf('</ol>') < filled.indexOf('Add song'))
})
test('setlist step looks up a saved Event setlist, then offers to replace the songs already entered', () => {
  const state = createWizard(), providers = { enabled: true, sessionKey: 'owner', client: {}, onUnauthorized: () => {} }
  state.draft.concert.setlist = [{ id: 'row-1', type: 'song', title: 'Mine', artist: '', tape: false }]
  const props = { state, venues: [], catalog, musicbrainz, providers, onChange: () => {}, onEditingChange: () => {} }
  assert.doesNotMatch(render(WizardSetlistStep, props), /setlist\.fm/)
  state.draft.setlistImport = { status: 'pending', eventId: '00000000-0000-4000-8000-000000000007' }
  assert.match(render(WizardSetlistStep, props), /Looking up this concert’s setlist on setlist\.fm/)
  state.draft.setlistImport = { status: 'offered', rows: [{ id: 'row-2', type: 'song', title: 'Oye mi amor', artist: '', tape: false }, { id: 'row-3', type: 'note', title: 'Encore', artist: '', tape: false }] }
  const offered = render(WizardSetlistStep, props)
  assert.match(offered, /setlist\.fm has 1 song for this concert/); assert.match(offered, />Replace my setlist</); assert.match(offered, />Keep mine</); assert.match(offered, /Mine/)
})
test('song and performer lookups name their search and create buttons apart, and the results list is not named twice', () => {
  const song = render(EntityAutocomplete, { kind: 'songs', label: 'Find a Song', catalog, musicbrainz, onPick: () => {} })
  const performer = render(EntityAutocomplete, { kind: 'artists', subject: 'performer', label: 'Find a performer', catalog, musicbrainz, onPick: () => {} })
  assert.match(song, /aria-label="Search MusicBrainz for songs"[^>]*>Search MusicBrainz</); assert.match(song, /aria-label="Create manually, new song"[^>]*>Create manually</)
  assert.match(performer, /aria-label="Search MusicBrainz for performers"[^>]*>Search MusicBrainz</); assert.match(performer, /aria-label="Create manually, new performer"[^>]*>Create manually</)
  assert.doesNotMatch(song + performer, / results"/)
})
test('a selection describes its Change button with what was chosen', () => {
  const state = createWizard()
  state.draft.artists = [{ name: 'Don Omar', catalogId: '00000000-0000-4000-8000-000000000001' }]
  const html = render(WizardArtistStep, { state, venues: [], catalog, musicbrainz, onChange: () => {}, onEditingChange: () => {}, continueAction: { current: null } })
  const summaryId = html.match(/<section tabindex="-1" class="creation-selection" aria-label="Selected Artist"><div id="([^"]+)">/)?.[1]
  assert.ok(summaryId); assert.match(html, new RegExp(`<button[^>]*aria-describedby="${summaryId}"[^>]*>Change <span class="sr-only">Artist</span>`))
})
test('manual Event emphasizes its date and omits technical fields; Setlist remains skippable', () => {
  const props = {state:createWizard(), venues:[], catalog, musicbrainz, onChange:()=>{}, onEditingChange:()=>{}}
  const html = render(WizardEventStep, props)
  assert.match(html, /event-date-label/); assert.match(html, /Search venue…/)
  for (const segment of ['month', 'day', 'year']) {
    assert.match(html, new RegExp(`<span[^>]*role="spinbutton"[^>]*aria-required="true"[^>]*data-type="${segment}"`))
  }
  assert.match(html, /aria-valuemin="1" aria-valuemax="9999"/)
  assert.doesNotMatch(html, /Date precision|Event type|Local time|Timezone|More details|Concert title/)
   assert.doesNotMatch(html, /<form/)
  const setlist = render(WizardSetlistStep, props)
  assert.match(setlist, /Add song/); assert.match(setlist, /Add note/); assert.match(setlist, /empty setlist/); assert.doesNotMatch(setlist, /<form/)
})

test('manual Venue with unknown city does not display the legacy default city', () => {
  const state = createWizard()
  state.draft.pendingVenue = { id: 'venue', name: 'Unknown City Hall', city: '', lat: null, lng: null, neighborhood: '' }
  state.draft.concert.venueId = 'venue'
  state.draft.city = 'Buenos Aires'
  const html = render(WizardEventStep, { state, venues: [], catalog, musicbrainz, onChange() {}, onEditingChange() {} })
  assert.match(html, /Unknown City Hall/); assert.doesNotMatch(html, /Buenos Aires/)
})

test('Tour keeps manual/optional entry and scopes search to selected Artists', () => {
  const state = createWizard()
  state.draft.artists = [{ name: 'Taylor Swift', catalogId: '00000000-0000-4000-8000-000000000001' }]
  const html = render(WizardTourStep, { state, venues: [], catalog, musicbrainz,
    onChange: () => {}, onEditingChange: () => {} })
  assert.match(html, /Search tour/)
  assert.match(html, /Tour for Taylor Swift/); assert.doesNotMatch(html, /type="checkbox"/)
  assert.doesNotMatch(html, />Create manually</)
  assert.match(html, /Skip this step/)
  assert.doesNotMatch(html, /<form/)
})


test('creation hides selected Tour search and unifies Event/Venue providers without source actions', () => {
  const state = createWizard()
  state.draft.artists = [{ name: 'Taylor Swift', catalogId: '00000000-0000-4000-8000-000000000001' }]
  state.draft.tours = [{ name: 'Selected Tour', catalogId: '00000000-0000-4000-8000-000000000002' }]
  const props = { state, venues: [], catalog, musicbrainz, onChange() {}, onEditingChange() {} }
  const tour = render(WizardTourStep, props)
  assert.equal((tour.match(/role="combobox"/g) ?? []).length, 0)
  assert.doesNotMatch(tour, /<select|Tour name on setlist.fm/)
  assert.match(tour, /Selected Tour/); assert.match(tour, /Change/)
  const event = render(WizardEventStep, props)
  assert.equal((event.match(/role="combobox"/g) ?? []).length, 1)
  assert.doesNotMatch(event, /Search event or performance…|Performance search|Search MusicBrainz Places<input|<label>Venue<select/)
  assert.doesNotMatch(event, /Search setlist.fm|Search MusicBrainz Places|Search MusicBrainz/)
})


test('legacy multi-selection drafts remain visible with explicit resolution actions', () => {
  const state = createWizard()
  state.draft.artists = [{ name: 'First Artist', catalogId: null }, { name: 'Second Artist', catalogId: null }]
  state.draft.tours = [{ name: 'First Tour', catalogId: null }, { name: 'Second Tour', catalogId: null }]
  const props = { state, venues: [], catalog, musicbrainz, onChange() {}, onEditingChange() {} }
  const artist = render(WizardArtistStep, props), tour = render(WizardTourStep, props)
  for (const name of ['First Artist', 'Second Artist']) assert.ok(artist.includes(`Keep only ${name}`))
  for (const name of ['First Tour', 'Second Tour']) assert.ok(tour.includes(`Keep only ${name}`))
  assert.equal(state.draft.artists.length, 2); assert.equal(state.draft.tours.length, 2)
  assert.doesNotMatch(artist + tour, /Multiple Artists or an unknown lineup|Search MusicBrainz|Search setlist.fm/)
})


test('creation selectors share React Aria and retain their labels and closed initial state', () => {
  const state = createWizard()
  const props = { state, venues: [], catalog, musicbrainz, onChange() {}, onEditingChange() {} }
  const artist = render(WizardArtistStep, props)
  assert.match(artist, /data-rac=""/)
  assert.match(artist, /role="combobox"/)
  assert.match(artist, /placeholder="Search artist…"/)
  assert.match(artist, /aria-expanded="false"/)
  assert.doesNotMatch(artist, />Create manually</)
  state.draft.artists = [{ name: 'Taylor Swift', catalogId: '00000000-0000-4000-8000-000000000001' }]
  const tour = render(WizardTourStep, props)
  assert.match(tour, /placeholder="Search tour…"/)
  assert.match(tour, /data-rac=""/)
  const event = render(WizardEventStep, props)
  assert.ok(event.includes('Search venue…'))
  assert.equal((event.match(/role="combobox"/g) ?? []).length, 1)
  const searchInputs = (event.match(/<input\b[^>]*>/g) ?? []).filter(input => input.includes('role="combobox"'))
  assert.equal(searchInputs.length, 1)
  for (const input of searchInputs) assert.match(input, /aria-expanded="false"/)
  assert.match(event, /data-rac=""/)
})


test('Artist review is read-only with edit and clear controls and delegates confirmation to Continue', () => {
  const html = render(ArtistDraftFields, { review: true, initial: { name: 'Don Omar', type: 'Person', disambiguation: 'Puerto Rican singer', selection: 'proof' }, onConfirm() {}, onCancel() {} })
  assert.match(html, /class="creation-selection" aria-label="Selected Artist"/); assert.match(html, /<strong>Don Omar<\/strong>/); assert.doesNotMatch(html, /<input/)
  assert.match(html, /aria-label="Edit Artist"/)
  assert.match(html, /aria-label="Clear Artist"/)
  assert.match(html, /Person · Puerto Rican singer/)
  assert.doesNotMatch(html, /<summary|>Use artist<|>Cancel</)
  const empty = render(ArtistDraftFields, { review: true, initial: { name: '', type: null, disambiguation: null, selection: null }, onConfirm() {}, onCancel() {} })
  assert.doesNotMatch(empty, /readOnly=/)
  assert.match(empty, /aria-label="Finish editing Artist"/)
})


test('upstream overwrite reviews appear only beside the affected Tour and Event', () => {
  const state = createWizard()
  state.draft.artists = [{ name: 'New Artist', catalogId: '00000000-0000-4000-8000-000000000011' }]
  state.draft.tours = [{ name: 'Original Tour', catalogId: '00000000-0000-4000-8000-000000000012' }]
  state.draft.eventId = '00000000-0000-4000-8000-000000000013'
  state.draft.concert.title = 'Original Event'
  const originalArtists = [{ name: 'Original Artist', catalogId: '00000000-0000-4000-8000-000000000014' }]
  state.draft.lineupReview = { tour: { artists: originalArtists }, event: { artists: originalArtists, tours: state.draft.tours } }
  const props = { state, venues: [], catalog, musicbrainz, onChange() {}, onEditingChange() {} }
  const artist = render(WizardArtistStep, props)
  assert.match(artist, /New Artist/)
  assert.doesNotMatch(artist, /role="alert"|Create new Event using these details|Clear previous Tour/)
  const tour = render(WizardTourStep, props)
  assert.match(tour, /Original Tour/); assert.match(tour, /Original Artist/)
  assert.match(tour, /Clear previous Tour/)
  assert.doesNotMatch(tour, /Create new Event using these details/)
  const event = render(WizardEventStep, props)
  assert.match(event, /Original Event/); assert.match(event, /Original Artist/)
  assert.match(event, /Create new Event using these details/)
  assert.match(event, /Keep selected Event/)
})


test('fetched and existing Events show their summary and personal fields without manual Venue or concert controls', () => {
  for(const source of ['catalog','provider']) {
    const state = createWizard()
    state.draft.artists = [{name:'Saved Artist', catalogId:'00000000-0000-4000-8000-000000000021'}]
    state.draft.concert.title = 'Selected performance'
    state.draft.dateText = '2099-11-07'
    const venue = {id:'00000000-0000-4000-8000-000000000022',name:'Fetched Venue',city:'City',lat:null,lng:null,neighborhood:''}
    state.draft.concert.venueId=venue.id
    if(source==='catalog') state.draft.eventId='00000000-0000-4000-8000-000000000023'
    else state.draft.providerEvent={key:'00000000-0000-4000-8000-000000000024',ref:{provider:'setlist_fm',resourceType:'setlist',externalId:'abc'},selection:'proof'}
    const html=render(WizardEventStep,{state,venues:[venue],catalog,musicbrainz,onChange(){},onEditingChange(){}})
    assert.match(html,/Selected performance/); assert.match(html,/Fetched Venue/)
    assert.match(html,/Event \/ performance/); assert.match(html,/Notes/); assert.match(html,/Interested/)
    assert.doesNotMatch(html,/aria-label="Selected Venue"|Venue details|Concert details|Add concert details|Search options|Performance period|Concert title|Date precision/)
  }
  const manual=render(WizardEventStep,{state:createWizard(),venues:[],catalog,musicbrainz,onChange(){},onEditingChange(){}})
  assert.match(manual,/Search venue…/);assert.match(manual,/event-date-label/);assert.doesNotMatch(manual,/Concert title|Date precision/)
  assert.doesNotMatch(manual,/Search options|Performance period|Venue details/)
})


test('Event reselection has no keep action, overwrite confirmation, or old manual details', () => {
 const state=createWizard()
 state.draft.eventChoicePending=true
 state.draft.concert.title='Previous event'
 const html=render(WizardEventStep,{state,venues:[],catalog,musicbrainz,onChange(){},onEditingChange(){}})
 assert.doesNotMatch(html,/Search event or performance…|Keep selected Event|Changing these details creates a new Event|Add concert details|Previous event/)
 assert.match(html,/Notes/)
})


test('a restored pending Event choice reopens the date and venue fields instead of blocking Continue', () => {
 const state=createWizard()
 state.draft.eventChoicePending=true
 state.draft.eventId='00000000-0000-4000-8000-000000000031'
 state.draft.concert.title='Previous event'
 const reopened=reopenWizardEvent(state)
 assert.equal(reopened.draft.eventChoicePending,undefined);assert.equal(reopened.draft.eventId,undefined);assert.equal(reopened.draft.concert.title,'')
 const html=render(WizardEventStep,{state:reopened,venues:[],catalog,musicbrainz,onChange(){},onEditingChange(){}})
 assert.match(html,/event-date-label/);assert.match(html,/Search venue…/)
})


test('past concerts hide Interested and upcoming concerts show both attendance flags', () => {
 const render_=dateText=>{const state=createWizard();state.draft.artists=[{name:'Artist',catalogId:null}];state.draft.dateText=dateText;return render(WizardEventStep,{state,venues:[],catalog,musicbrainz,onChange(){},onEditingChange(){}})}
 const past=render_('2001-05-04');assert.doesNotMatch(past,/Interested/);assert.match(past,/Tickets bought/)
 const upcoming=render_('2099-05-04');assert.match(upcoming,/Interested/);assert.match(upcoming,/Tickets bought/)
})


test('manual Event replaces search with a selected summary and accessible edit and clear icons', () => {
 const state=createWizard();state.draft.manualEvent=true;state.draft.concert.title='My Event';state.draft.dateText='2026-11-07'
 const html=render(WizardEventStep,{state,venues:[],catalog,musicbrainz,onChange(){},onEditingChange(){}})
 assert.match(html,/aria-label="Selected Event \/ performance"/);assert.match(html,/<strong>My Event<\/strong>/)
 assert.match(html,/aria-label="Edit Event name"/);assert.match(html,/aria-label="Clear Event"/)
 assert.match(html,/event-date-label/);assert.match(html,/value="2026-11-07"/)
 assert.doesNotMatch(html,/Search event or performance…|Concert title|Date precision|More details|Local time|Timezone/)
})


test('a picked concert shows a spinner while loading and a short retryable error without source internals', () => {
 const loading=render(ConcertPickStatus,{loading:true,error:'',onRetry(){},onCancel(){}})
 assert.match(loading,/role="status"/);assert.match(loading,/class="spinner"/);assert.match(loading,/Loading concert details…/)
 const failed=render(ConcertPickStatus,{loading:false,error:'The source is busy.',onRetry(){},onCancel(){}})
 assert.match(failed,/role="alert"/);assert.match(failed,/Try again/);assert.match(failed,/Cancel/)
 assert.doesNotMatch(failed,/Selected:|Resume review|Source: setlist.fm|Dismiss preview|Use available details/)
 assert.equal(render(ConcertPickStatus,{loading:true,quiet:true,error:'',onRetry(){},onCancel(){}}),'')
})


test('event suggestions stay collapsed and hidden from assistive technology until options arrive', () => {
 const html=render(EventSuggestions,{criteria:{date:'2024-02-20',artistName:'Artist'},catalog,onPick(){}})
 assert.match(html,/class="event-suggestions-reveal"[^>]*inert=""[^>]*aria-hidden="true"/);assert.doesNotMatch(html,/data-open|<li/)
})
