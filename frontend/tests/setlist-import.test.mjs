import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createWizard, finishWizard, importedSetlistRows, offerSetlist, acceptSetlistOffer, dismissSetlistOffer, adoptWizardEvent, detachWizardEvent, reopenWizardEvent, beginWizardEventChange } from '../src/concertWizard.ts'
import { createCatalogProvidersClient } from '../src/catalogProvidersApi.ts'
import { decodeSetlistImport, decodePerformancePreview } from '../src/catalogProviders.ts'
import { applyPerformance } from '../src/providerDraft.ts'
import { openRecovery } from '../src/concertRecovery.ts'
import { decodeCatalogEvent } from '../src/catalog.ts'
import { catalogFixture } from './catalog-fixtures.mjs'
import { performance } from './provider-fixtures.mjs'
const guest = '55441123-89a2-49ab-ae3f-df7a3e86835b', localSong = '00000000-0000-4000-8000-000000000031'
const song = (title, selection, extra = {}) => ({ type: 'song', title, tape: false, song: { title, disambiguation: 'Maná', selection, localId: null }, performer: null, ...extra })
const entries = [
  { type: 'song', title: 'Intro', tape: true, song: null, performer: null },
  song('Oye mi amor', 'proof-oye'),
  { type: 'note', title: 'Encore', tape: false, song: null, performer: null },
  song('Oye mi amor (acoustic)', 'proof-oye', { song: { title: 'Oye mi amor', disambiguation: 'Maná', selection: 'proof-oye', localId: null }, performer: { name: 'Carlos Santana', mbid: guest, selection: 'proof-guest', localId: null } }),
  { ...song('Rayando el sol', 'proof-rayando'), song: { title: 'Rayando el sol', disambiguation: null, selection: 'proof-rayando', localId: localSong } },
]
const store = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) } }
test('imported rows share one pending Song per setlist.fm song and reuse saved catalog songs', () => {
  const rows = importedSetlistRows(decodeSetlistImport(entries))
  assert.deepEqual(rows.map(row => [row.type, row.title, row.tape]), [['song', 'Intro', true], ['song', 'Oye mi amor', false], ['note', 'Encore', false], ['song', 'Oye mi amor (acoustic)', false], ['song', 'Rayando el sol', false]])
  assert.equal(rows[0].songDraft, undefined)
  assert.equal(rows[1].songDraft.key, rows[3].songDraft.key)
  assert.equal(rows[3].artist, 'Carlos Santana'); assert.equal(rows[3].performerDraft.mbid, guest)
  assert.equal(rows[4].songCatalogId, localSong); assert.equal(rows[4].songDraft, undefined)
  const state = offerSetlist(createWizard(), rows); state.draft.concert.title = 'Maná live'; state.draft.precision = 'unknown'
  const body = finishWizard(state)
  assert.deepEqual(Object.keys(body.pendingCatalog.songs), [rows[1].songDraft.key])
  assert.equal(body.pendingCatalog.entries[rows[3].id].song, rows[1].songDraft.key)
})
test('an empty setlist fills at once and an existing one waits for Replace or Keep', () => {
  const rows = importedSetlistRows(entries)
  assert.equal(offerSetlist(createWizard(), rows).draft.concert.setlist.length, 5)
  const mine = createWizard(); mine.draft.concert.setlist = [{ id: '00000000-0000-4000-8000-000000000041', type: 'note', title: 'Mine', artist: '', tape: false }]
  const offered = offerSetlist(mine, rows)
  assert.equal(offered.draft.setlistImport.status, 'offered'); assert.equal(offered.draft.concert.setlist[0].title, 'Mine')
  assert.equal(acceptSetlistOffer(offered).draft.concert.setlist.length, 5); assert.equal(acceptSetlistOffer(offered).draft.setlistImport, undefined)
  assert.equal(dismissSetlistOffer(offered).draft.concert.setlist[0].title, 'Mine'); assert.equal(dismissSetlistOffer(offered).draft.setlistImport, undefined)
  assert.equal(offerSetlist(mine, []).draft.setlistImport, undefined)
})
test('a saved Event waits for its linked setlist until the Event is detached', () => {
  const adopted = adoptWizardEvent(createWizard(), decodeCatalogEvent(catalogFixture().detail), [])
  assert.equal(adopted.draft.setlistImport.status, 'pending')
  assert.equal(detachWizardEvent(adopted).draft.setlistImport, undefined)
})
test('a setlist.fm preview offers its setlist and a song row keeps its note', () => {
  const preview = decodePerformancePreview({ ...performance, setlistEntries: entries })
  const state = applyPerformance(createWizard(), preview, [])
  assert.equal(state.draft.concert.setlist.length, 5)
  state.draft.concert.setlist[1].title = 'Something else'
  assert.throws(() => finishWizard(state), /Choose one Song identity/)
})
test('setlist import rejects notes holding a song and oversized setlists', () => {
  assert.throws(() => decodeSetlistImport([{ ...entries[2], song: entries[1].song }]))
  assert.throws(() => decodeSetlistImport(Array.from({ length: 1001 }, () => entries[0])))
})
test('an offered setlist survives recovery', () => {
  const storage = store(), owner = '00000000-0000-4000-8000-000000000001', first = openRecovery(owner, undefined, storage)
  const mine = first.snapshot.state; mine.draft.concert.setlist = [{ id: '00000000-0000-4000-8000-000000000041', type: 'note', title: 'Mine', artist: '', tape: false }]
  first.changeState(offerSetlist(mine, importedSetlistRows(entries)))
  assert.equal(openRecovery(owner, undefined, storage).snapshot.state.draft.setlistImport.rows.length, 5)
})
test('changing the concert drops an untouched imported setlist, keeps an edited one, and a new import replaces it silently', () => {
  const imported = offerSetlist(createWizard(), importedSetlistRows(entries))
  assert.deepEqual(reopenWizardEvent(imported).draft.concert.setlist, [])
  assert.deepEqual(beginWizardEventChange(imported).draft.concert.setlist, [])
  assert.equal(detachWizardEvent(imported).draft.concert.setlist.length, 5)
  const next = offerSetlist(imported, importedSetlistRows([song('Labios compartidos', 'proof-labios')]))
  assert.equal(next.draft.setlistImport, undefined); assert.deepEqual(next.draft.concert.setlist.map(row => row.title), ['Labios compartidos'])
  const setlist = imported.draft.concert.setlist.map((row, index) => index === 1 ? { ...row, title: 'Oye mi amor (live)' } : row), edited = { ...imported, draft: { ...imported.draft, concert: { ...imported.draft.concert, setlist } } }
  assert.equal(reopenWizardEvent(edited).draft.concert.setlist.length, 5)
  assert.equal(offerSetlist(edited, importedSetlistRows([song('Labios compartidos', 'proof-labios')])).draft.setlistImport.status, 'offered')
})
test('a saved Event setlist is read from its setlist.fm endpoint', async () => {
  let requested
  const client = createCatalogProvidersClient('', async url => { requested = new URL(url, 'https://spectacles.test').pathname; return new Response(JSON.stringify({ data: entries, meta: { next_cursor: null, partial: false } })) })
  const rows = await client.eventSetlist('00000000-0000-4000-8000-000000000007')
  assert.match(requested, /\/providers\/setlistfm\/events\/00000000-0000-4000-8000-000000000007\/setlist$/); assert.equal(rows.length, 5)
})
test('a setlist that repeats a guest or a song under another spelling still saves with one draft each', () => {
  const guestRow = (title, selection) => song(title, 'proof-oye', { performer: { name: 'Carlos Santana', mbid: guest, selection, localId: null } })
  const rows = importedSetlistRows([guestRow('Oye mi amor', 'guest-proof-a'), { ...guestRow('oye  mi amor', 'guest-proof-b'), song: { title: 'oye  mi amor', disambiguation: 'Maná', selection: 'proof-oye', localId: null } }])
  assert.equal(rows[1].title, 'Oye mi amor'); assert.equal(rows[1].performerDraft, rows[0].performerDraft)
  const state = offerSetlist(createWizard(), rows); state.draft.concert.title = 'Maná live'; state.draft.precision = 'unknown'
  const body = finishWizard(state)
  assert.equal(Object.keys(body.pendingCatalog.songs).length, 1); assert.equal(Object.keys(body.pendingCatalog.artists).length, 1)
})
