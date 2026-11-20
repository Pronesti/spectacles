import { Button } from 'react-aria-components'
import { useEffect, useId, useRef } from 'react'
import { changeWizardEntry } from '../concertWizard'
import type { WizardEntry } from '../concertWizard'
import type { EntityOption } from '../autocomplete'
import type { WizardStepProps } from './wizardTypes'
import { useRecoveryField } from './ConcertRecovery'
import { EntityAutocomplete } from './EntityAutocomplete'
import { ArtistDraftFields } from './ArtistDraftFields'
import { SongDraftFields } from './SongDraftFields'
import { SetlistEntryFields } from './SetlistEntryFields'
import { Icon } from './Icon'
import { useRescueFocus } from '../focusRescue'
import { SetlistImportPanel } from './SetlistImportPanel'

export function WizardSetlistStep({ state, onChange, onEditingChange, catalog, musicbrainz, providers }: WizardStepProps) {
  const [editing, setEditing] = useRecoveryField('row', null)
  const [song, setSong] = useRecoveryField('songEditor', null), [artist, setArtist] = useRecoveryField('performerEditor', null)
  useEffect(() => { onEditingChange(!!editing); return () => onEditingChange(false) }, [editing, onEditingChange])
  const addSong = useRef<HTMLButtonElement>(null), commitRow = useRef<HTMLButtonElement>(null), review = useRef<HTMLDivElement>(null)
  const entrySummaryId = useId()
  useRescueFocus(() => !editing ? addSong.current : song || artist ? review.current : commitRow.current)
  const rows = state.draft.concert.setlist
  const updateRows = (setlist: WizardEntry[]) => onChange({ ...state, draft: { ...state.draft, concert: { ...state.draft.concert, setlist } } })
  const change = (patch: Partial<WizardEntry>) => setEditing(row => row ? changeWizardEntry(row, patch) : row)
  const pick = (option: EntityOption, kind: 'song' | 'artist') => {
    if (!editing) return
    if (option.source === 'draft' && option.artist.draft) change({ artist: option.artist.name, artistCatalogId: undefined, performerDraft: option.artist.draft })
    if (option.source === 'catalog') {
      if (option.kind === 'songs') change({ title: option.row.title, songCatalogId: option.row.id, songDraft: undefined })
      if (option.kind === 'artists') change({ artist: option.row.name, artistCatalogId: option.row.id, performerDraft: undefined })
    }
    if (option.source === 'musicbrainz') {
      const c = option.candidate
      if (c.local) { if (kind === 'song') change({ title: c.local.label, songCatalogId: c.local.id, songDraft: undefined }); else change({ artist: c.local.label, artistCatalogId: c.local.id, performerDraft: undefined }) }
      else if (kind === 'song') setSong({ title: c.label, disambiguation: c.disambiguation, selection: c.selection })
      else setArtist({ name: c.label, type: c.artistType, disambiguation: c.disambiguation, selection: c.selection })
    }
    if (option.source === 'create') { if (kind === 'song') setSong({ title: option.query, disambiguation: null, selection: null }); else setArtist({ name: option.query, type: null, disambiguation: null, selection: null }) }
  }
  const lineup = new Set(state.draft.artists.map(a => a.name.trim().toLowerCase()))
  const editor = editing && <section className="setlist-editor"><SetlistEntryFields entry={editing} onChange={patch => { change(patch); if (patch.type === 'note') { setSong(null); setArtist(null) } }} songLookup={!song && !artist && <EntityAutocomplete kind="songs" recoveryQuery="songQuery" label="Find a Song / MusicBrainz Work" catalog={catalog} musicbrainz={musicbrainz} onPick={o => pick(o, 'song')} />} performerLookup={!song && !artist && <EntityAutocomplete kind="artists" recoveryQuery="performerQuery" label="Find a performer" subject="performer" catalog={catalog} musicbrainz={musicbrainz} draftArtists={state.draft.artists} onPick={o => pick(o, 'artist')} />} />
    {(song || artist) && <div ref={review} tabIndex={-1} role="group" aria-label={song ? 'Review song' : 'Review performer'}>{song && <SongDraftFields initial={song} value={song} onChange={setSong} onCancel={() => setSong(null)} onConfirm={input => { change({ title: input.title, songCatalogId: undefined, songDraft: { key: crypto.randomUUID(), input } }); setSong(null) }} />}{artist && <ArtistDraftFields initial={artist} value={artist} onChange={setArtist} onCancel={() => setArtist(null)} onConfirm={input => { change({ artist: input.name, artistCatalogId: undefined, performerDraft: { key: crypto.randomUUID(), input } }); setArtist(null) }} />}</div>}
    {editing.type === 'song' && <Button type="button" onPress={() => change({ songCatalogId: undefined, songDraft: undefined })}>Use text only</Button>}
    {editing.title.trim() && <span id={entrySummaryId} className="sr-only">{[editing.title.trim(), editing.artist.trim()].filter(Boolean).join(' · ')}</span>}
    <Button ref={commitRow} type="button" aria-describedby={editing.title.trim() ? entrySummaryId : undefined} isDisabled={!editing.title.trim() || !!song || !!artist} onPress={() => { updateRows(rows.some(r => r.id === editing.id) ? rows.map(r => r.id === editing.id ? editing : r) : [...rows, editing]); setEditing(null) }}>{rows.some(r => r.id === editing.id) ? 'Update row' : 'Add row'}</Button><Button type="button" onPress={() => { setEditing(null); setSong(null); setArtist(null) }}>Cancel row</Button></section>
  const move = (index: number, offset: number) => { const next = [...rows]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; updateRows(next) }
  let songNumber = 0
  return <><SetlistImportPanel state={state} onChange={onChange} providers={providers} />
    {!rows.length && !editing && <p className="hint">Add the songs you heard, or skip this step to save an empty setlist.</p>}
    {rows.length > 0 && <ol className="setlist-sheet" aria-label="Setlist">{rows.map((row, index) => {
      if (editing?.id === row.id) return <li key={row.id} className="setlist-sheet-editing">{editor}</li>
      const number = row.type === 'song' && !row.tape ? ++songNumber : null
      const songTitle = row.songDraft?.input.title, note = row.type === 'song' && songTitle && row.title !== songTitle && row.title.startsWith(`${songTitle} (`) ? row.title.slice(songTitle.length + 2, -1) : null
      const guest = row.type === 'song' && row.artist.trim() && !lineup.has(row.artist.trim().toLowerCase()) ? row.artist.trim() : null
      return <li key={row.id} className={row.type === 'note' ? 'setlist-sheet-note' : row.tape ? 'setlist-sheet-tape' : 'setlist-sheet-song'}>
        {row.type === 'song' && <span className="setlist-sheet-marker" aria-hidden="true">{number ?? <Icon name="tape" size={15} />}</span>}
        <span className="setlist-sheet-text">{row.type === 'note' ? row.title : <><span className="setlist-sheet-title">{note ? songTitle : row.title}</span>{note && <small>({note})</small>}{guest && <small>(with {guest})</small>}{row.tape && <span className="sr-only"> · Tape</span>}</>}</span>
        <span className="setlist-sheet-actions"><Button type="button" className="icon-button" isDisabled={!!editing} aria-label={`Edit ${index + 1}, ${row.title}`} onPress={() => setEditing(row)}><Icon name="edit" size={15} /></Button><Button type="button" className="icon-button" isDisabled={!!editing || index === 0} aria-label={`Move entry ${index + 1} up`} onPress={() => move(index, -1)}><Icon name="up" size={15} /></Button><Button type="button" className="icon-button" isDisabled={!!editing || index === rows.length - 1} aria-label={`Move entry ${index + 1} down`} onPress={() => move(index, 1)}><Icon name="down" size={15} /></Button><Button type="button" className="icon-button" isDisabled={!!editing} aria-label={`Remove ${index + 1}, ${row.title}`} onPress={() => updateRows(rows.filter(r => r.id !== row.id))}><Icon name="trash" size={15} /></Button></span>
      </li>
    })}</ol>}
    {editing && !rows.some(r => r.id === editing.id) && editor}
    <div className="setlist-add"><Button ref={addSong} type="button" className="button secondary" isDisabled={!!editing} onPress={() => setEditing({ id: crypto.randomUUID(), type: 'song', title: '', artist: '', tape: false })}><Icon name="plus" size={16} />Add song</Button><Button type="button" className="button secondary" isDisabled={!!editing} onPress={() => setEditing({ id: crypto.randomUUID(), type: 'note', title: '', artist: '', tape: false })}><Icon name="note" size={16} />Add note</Button></div></>
}
