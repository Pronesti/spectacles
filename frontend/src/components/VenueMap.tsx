import { InteractionDisabledContext } from './InteractionDisabledContext'
import { Button, ListBox, ListBoxItem } from 'react-aria-components'
import { useContext, useMemo } from 'react'
import type { Workspace, Venue } from '../domain'
import { hasVenueCoordinates, visitedVenues } from '../venueVisits'
import { GoogleVenueMap } from './GoogleVenueMap'
import { Icon } from './Icon'
import { RemoteImage } from './RemoteImage'

export function VenueMap({ workspace, today, selectedId = '', onSelect, onViewConcerts }: { workspace: Workspace; today: string; selectedId?: string; onSelect?: (id: string) => void; onViewConcerts: (venue: Venue) => void }) {
  const interactionDisabled = useContext(InteractionDisabledContext)
  const visits = useMemo(() => visitedVenues(workspace, today), [workspace, today])
  const located = useMemo(() => visits.filter(hasVenueCoordinates), [visits])
  const selected = visits.find(({ venue }) => venue.id === selectedId)
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? ''
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() ?? ''
  const configured = Boolean(apiKey && mapId)
  const unlocated = visits.length - located.length

  return <>
    <p className="venue-total"><strong>{visits.length}</strong><span>{visits.length === 1 ? 'venue visited' : 'venues visited'}</span></p>
    {unlocated > 0 && <div className="map-toolbar"><p>{unlocated} {unlocated === 1 ? 'venue needs' : 'venues need'} a saved location</p></div>}
    <div className="venue-layout">
      <section className="map-frame venue-google-frame" aria-label="Visited venue map">
        {located.length > 0 && configured ? <GoogleVenueMap visits={located} selectedId={selectedId} onSelect={onSelect ?? (() => {})} apiKey={apiKey} mapId={mapId} /> : <div className="map-empty-state">
          <Icon name="globe" size={32} />
          <h2>{!visits.length ? 'Your stages, on the map.' : !located.length ? 'Venue locations are not available yet.' : 'Your venue map is not available yet.'}</h2>
          <p>{!visits.length ? 'Venues from past concerts with confirmed dates will appear here.' : !located.length ? 'Your visited venues are listed alongside the map. Add their locations to show pins.' : 'Your visited venues are still available in the list.'}</p>
        </div>}
        {selected && <section className="selected-venue-detail venue-detail-overlay" aria-label="Selected venue" aria-live="polite">
          <div><h3>{selected.venue.name}</h3><p>{[selected.venue.address, selected.venue.city].filter(Boolean).join(' · ') || 'Address to confirm'}</p>{!hasVenueCoordinates(selected) && <p>Location unavailable; no map pin</p>}</div>
          <Button type="button" className="button primary small venue-action" onPress={() => onViewConcerts(selected.venue)}><strong className="concert-total">{selected.count}</strong><span>View {selected.count === 1 ? 'concert' : 'concerts'}</span><Icon name="arrow" size={17} /></Button>
        </section>}
      </section>
      <aside className="venue-directory" aria-label="Visited venues">
        {visits.length ? <ListBox className="venue-options" aria-label="Visited venues" selectionMode="single" disallowEmptySelection selectedKeys={selected ? [selected.venue.id] : []} onSelectionChange={keys => { const id = [...keys][0]; if (typeof id === 'string') onSelect?.(id) }}>
          {visits.map(({ venue, count }, index) => <ListBoxItem isDisabled={interactionDisabled} id={venue.id} textValue={venue.name} className={`venue-item ${selected?.venue.id === venue.id ? 'selected' : ''}`} key={venue.id}>
            <span className={`venue-art venue-art-${index % 4}`}><RemoteImage url={venue.image?.thumbnailUrl} fallback={<Icon name="pin" size={25} />} /></span>
            <span><strong>{venue.name}</strong><small>{count} {count === 1 ? 'visit' : 'visits'}{venue.city && ` · ${venue.city}`}</small>{!hasVenueCoordinates({ venue, count }) && <small>Location unavailable</small>}</span>
            <Icon name="right" size={18} />
          </ListBoxItem>)}
        </ListBox> : <div className="empty-state"><p>No visited venues yet.</p></div>}
      </aside>
    </div>

  </>
}
