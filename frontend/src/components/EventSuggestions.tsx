import { Button } from 'react-aria-components'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { eventSuggestionView, suggestEvents } from '../creationSearch'
import type { CreationMatch, CreationSearch, EventCriteria } from '../creationSearch'
import { concertTiming } from '../concertWizard'
import { formatDate, fromKey } from '../domain'
import { DateBlock } from './DateBlock'
import { Icon } from './Icon'
export function EventSuggestions({ criteria, catalog, providers, onPick, disabled = false, pendingKey, attendedEventIds }: Pick<CreationSearch, 'catalog' | 'providers'> & { attendedEventIds?: ReadonlySet<string>; criteria: EventCriteria; onPick: (match: CreationMatch) => void; disabled?: boolean; pendingKey?: string }) {
  const identity = JSON.stringify([criteria, catalog.sessionKey, catalog.enabled, providers?.sessionKey, providers?.enabled])
  const [result, setResult] = useState<{ identity: string; items: CreationMatch[]; shown: { items: CreationMatch[]; criteria: EventCriteria } | null } | null>(null)
  const access = useRef({ catalog, providers, criteria }); useLayoutEffect(() => { access.current = { catalog, providers, criteria } })
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const searched = access.current.criteria
      void suggestEvents(access.current, searched, controller.signal).then(items => { if (!controller.signal.aborted) setResult(previous => ({ identity, items, shown: items.length ? { items, criteria: searched } : previous?.shown ?? null })) })
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [identity])
  const open = !!result?.items.length, stale = open && result?.identity !== identity, inactive = disabled || stale
  const shown = result?.shown, timing = shown ? concertTiming(shown.criteria.date) : null
  return <div className="event-suggestions-reveal" data-open={open || undefined} inert={!open} aria-hidden={!open || undefined}>
    <section className="event-suggestions" aria-labelledby="event-suggestions-heading" aria-busy={stale || undefined}>
      <div className="event-suggestions-panel">
        <p className="event-suggestions-eyebrow"><Icon name="calendar" size={14} />{shown ? `${timing === 'upcoming' ? 'Upcoming on' : 'Played on'} ${formatDate(fromKey(shown.criteria.date))}` : ''}</p>
        <h4 id="event-suggestions-heading">Is it one of these?</h4>
        <p className="event-suggestions-hint">Choose one to fill in the concert for you. Otherwise, keep the details you entered and continue.</p>
        <ul>{(shown?.items ?? []).map(item => {
          const view = eventSuggestionView(item, shown!.criteria), pending = view.key === pendingKey, attended = !!view.eventId && !!attendedEventIds?.has(view.eventId), blocked = inactive || attended
          return <li key={view.key}><Button type="button" className="event-suggestion" data-attended={attended || undefined} aria-disabled={blocked || undefined} aria-busy={pending || undefined} onPress={() => { if (!blocked) onPick(item) }}>
            <DateBlock date={view.date} timing={timing} />
            <span className="event-suggestion-text"><strong>{view.title}</strong><small><Icon name="pin" size={13} />{[view.venue, view.city].filter(Boolean).join(' · ') || 'Venue to confirm'}</small>{view.setlist && <small className="event-suggestion-setlist"><Icon name="music" size={13} />{view.setlist}</small>}<span className="event-suggestion-tags"><span className="source-chip">{view.source}</span>{view.sameVenue && <span className="source-chip match-chip"><Icon name="check" size={12} />Same venue</span>}{attended && <span className="source-chip attended-chip"><Icon name="ticket" size={12} />In your collection</span>}</span></span>
            <span className="event-suggestion-action">{attended ? null : pending ? <><span className="spinner" aria-hidden="true" /><span className="sr-only">Loading concert details</span></> : <Icon name="right" size={18} />}</span>
          </Button></li>
        })}</ul>
      </div>
    </section>
  </div>
}
