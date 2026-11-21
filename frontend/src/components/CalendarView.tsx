import { Button } from 'react-aria-components'
import { useState } from 'react'
import { dateKey, groupByDay, relation, sortConcerts } from '../domain'
import type { CollectionArtist, Concert, Venue } from '../domain'
import { concertImage } from '../artistImages'
import stagePhoto from '../assets/concert-stage.png'
import { Icon } from './Icon'
import { ConcertList } from './ConcertList'
import { ConcertPhoto, RemoteImage } from './RemoteImage'

const spokenDate = (key: string) => new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`))

export function CalendarView({ concerts, venues, artists, today, onOpen, onAdd }: { concerts: Concert[]; venues: Venue[]; artists?: CollectionArtist[]; today: string; onOpen: (concert: Concert) => void; onAdd: (date?: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, monthNumber] = month.split('-').map(Number)
  const start = new Date(Date.UTC(year, monthNumber - 1, 1))
  const offset = (start.getUTCDay() + 6) % 7
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const weeks = Math.ceil((length + offset) / 7)
  const groups = groupByDay(concerts)
  const monthly = sortConcerts(concerts.filter(c => dateKey(c.date)?.startsWith(month)))
  const changeMonth = (delta: number) => { const d = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)); setMonth(d.toISOString().slice(0, 7)) }
  const title = start.toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return <div className="calendar-layout"><section className="calendar-main" aria-label="Concert calendar">
    <div className="calendar-toolbar"><Button type="button" className="button secondary small" onPress={() => setMonth(today.slice(0, 7))}>Today</Button><div className="month-controls"><Button type="button" className="icon-button" aria-label="Previous month" onPress={() => changeMonth(-1)}><Icon name="left" /></Button><h2>{title}</h2><Button type="button" className="icon-button" aria-label="Next month" onPress={() => changeMonth(1)}><Icon name="right" /></Button></div><div className="date-legend"><span><i className="past" />Past</span><span><i className="upcoming" />Upcoming</span></div></div>
    <div className="calendar-scroll"><div className="calendar-grid" style={{ '--calendar-weeks': weeks } as React.CSSProperties} role="group" aria-label={title}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
      {Array.from({ length: weeks * 7 }, (_, index) => {
        const day = index - offset + 1
        if (day < 1 || day > length) return <div className="calendar-day outside" key={index} />
        const key = `${month}-${String(day).padStart(2, '0')}`; const shows = groups.get(key) ?? []
        return <div className={`calendar-day ${key === today ? 'is-today' : ''}`} key={index}>
          <Button type="button" className="calendar-date" onPress={() => onAdd(key)} aria-label={`Add concert on ${spokenDate(key)}`}><span>{day}</span><Icon name="plus" size={13} /></Button>
          {shows.map(concert => <Button type="button" key={concert.id} className={`calendar-event ${relation(concert.date, today)}`} onPress={() => onOpen(concert)}><span className="calendar-event-art" aria-hidden="true"><RemoteImage url={concertImage(concert, artists)} fallback={<Icon name="music" size={20} />} /></span><strong>{concert.title}</strong><small>{venues.find(v => v.id === concert.venueId)?.name ?? 'Venue to confirm'}</small></Button>)}
        </div>
      })}
    </div></div>
  </section><aside className="calendar-agenda" aria-label="Month at a glance"><ConcertPhoto imageUrl={monthly.map(concert => concertImage(concert, artists)).find(url => url !== null) ?? null} fallbackSrc={stagePhoto} alt="An artist playing this month" fallbackAlt="A crowd beneath bright stage lights" /><div className="section-heading"><div><h3>{start.toLocaleDateString('en', { month: 'long', timeZone: 'UTC' })}, at a glance</h3><p>{monthly.length} concerts in your collection</p></div></div><ConcertList compact emptyHeading="h4" concerts={monthly} venues={venues} artists={artists} today={today} onOpen={onOpen} /></aside></div>
}
