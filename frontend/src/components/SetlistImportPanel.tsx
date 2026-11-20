import { Button } from 'react-aria-components'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CatalogProvidersAccess } from '../catalogProvidersApi'
import { CatalogProvidersError } from '../catalogProvidersApi'
import { acceptSetlistOffer, dismissSetlistOffer, importedSetlistRows, offerSetlist } from '../concertWizard'
import type { WizardState } from '../concertWizard'
import { Icon } from './Icon'
export function SetlistImportPanel({ state, onChange, providers }: { state: WizardState; onChange: (state: WizardState) => void; providers?: CatalogProvidersAccess }) {
  const latest = useRef(state); useLayoutEffect(() => { latest.current = state })
  const [failure, setFailure] = useState(''), [attempt, setAttempt] = useState(0)
  const offer = state.draft.setlistImport, pendingEvent = offer?.status === 'pending' ? offer.eventId : null
  useEffect(() => {
    if (!pendingEvent) return
    if (!providers?.enabled) { onChange(dismissSetlistOffer(latest.current)); return }
    const controller = new AbortController()
    setFailure('')
    providers.client.eventSetlist(pendingEvent, controller.signal).then(entries => { if (!controller.signal.aborted) onChange(offerSetlist(latest.current, importedSetlistRows(entries))) }, error => {
      if (controller.signal.aborted) return
      if (error instanceof CatalogProvidersError && error.status === 401) providers.onUnauthorized()
      setFailure(error instanceof Error ? error.message : 'The setlist is unavailable right now.')
    })
    return () => controller.abort()
    // oxlint-disable-next-line react/exhaustive-deps
  }, [pendingEvent, attempt, providers?.enabled, providers?.sessionKey])
  if (!offer) return null
  if (offer.status === 'pending') return <section className="setlist-import" aria-live="polite">
    {failure ? <><p role="alert">{failure}</p><div className="setlist-import-actions"><Button type="button" className="text-button" onPress={() => setAttempt(n => n + 1)}>Try again</Button><Button type="button" className="text-button" onPress={() => onChange(dismissSetlistOffer(latest.current))}>Skip</Button></div></>
      : <p className="concert-pick-status"><span className="spinner" aria-hidden="true" />Looking up this concert’s setlist on setlist.fm…</p>}
  </section>
  const songs = offer.rows.filter(row => row.type === 'song' && !row.tape).length
  return <section className="setlist-import" aria-labelledby="setlist-import-heading">
    <p id="setlist-import-heading" className="setlist-import-title"><Icon name="music" size={16} />setlist.fm has {songs === 1 ? '1 song' : `${songs} songs`} for this concert</p>
    <p className="hint">Replacing removes every row you added below, notes included.</p>
    <div className="setlist-import-actions"><Button type="button" className="button primary" onPress={() => onChange(acceptSetlistOffer(latest.current))}>Replace my setlist</Button><Button type="button" className="button secondary" onPress={() => onChange(dismissSetlistOffer(latest.current))}>Keep mine</Button></div>
  </section>
}
