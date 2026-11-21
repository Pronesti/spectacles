import { Button } from 'react-aria-components'
import { groupByDay, relation } from '../domain'
import type { CollectionArtist, Concert, Venue } from '../domain'
import { concertImage } from '../artistImages'
import { Icon } from './Icon'
import { RemoteImage } from './RemoteImage'

const spokenDate = (key: string) => new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T00:00:00Z`))

export function CalendarView({ concerts, venues, artists, today, month = today.slice(0, 7), onMonthChange, onOpen, onAdd }: { concerts: Concert[]; venues: Venue[]; artists?: CollectionArtist[]; today: string; month?: string; onMonthChange?: (month: string) => void; onOpen: (concert: Concert) => void; onAdd: (date?: string) => void }) {
  const start = new Date(`${month}-01T00:00:00Z`)
  const offset = (start.getUTCDay() + 6) % 7
  const end = new Date(start)
  end.setUTCMonth(start.getUTCMonth() + 1, 0)
  const length = end.getUTCDate()
  const weeks = Math.ceil((length + offset) / 7)
  const groups = groupByDay(concerts)
  const changeMonth = (delta: number) => {
    const next = new Date(start)
    next.setUTCMonth(start.getUTCMonth() + delta)
    if (next.getUTCFullYear() >= 1 && next.getUTCFullYear() <= 9999) onMonthChange?.(next.toISOString().slice(0, 7))
  }
  const title = start.toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return <div className="calendar-layout"><section className="calendar-main" aria-label="Concert calendar">
    <div className="calendar-toolbar"><Button type="button" className="button secondary small" onPress={() => onMonthChange?.(today.slice(0, 7))}>Today</Button><div className="month-controls"><Button type="button" className="icon-button" aria-label="Previous month" onPress={() => changeMonth(-1)}><Icon name="left" /></Button><h2>{title}</h2><Button type="button" className="icon-button" aria-label="Next month" onPress={() => changeMonth(1)}><Icon name="right" /></Button></div><div className="date-legend"><span><i className="past" />Past</span><span><i className="upcoming" />Upcoming</span></div></div>
    <div className="calendar-scroll"><div className="calendar-grid" style={{ '--calendar-weeks': weeks } as React.CSSProperties} role="group" aria-label={title}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
      {Array.from({ length: weeks * 7 }, (_, index) => {
        const day = index - offset + 1
        if (day < 1 || day > length) return <div className="calendar-day outside" key={index} />
        const key = `${month}-${String(day).padStart(2, '0')}`; const shows = groups.get(key) ?? []
        const single = shows.length === 1
        return <div className={`calendar-day ${key === today ? 'is-today' : ''} ${single ? 'has-show' : ''}`} key={index}>
          <Button type="button" className="calendar-date" onPress={() => onAdd(key)} aria-label={`Add concert on ${spokenDate(key)}`}><span>{day}</span><Icon name="plus" size={13} /></Button>
          {shows.map(concert => <Button type="button" key={concert.id} className={`calendar-event ${relation(concert.date, today)}`} onPress={() => onOpen(concert)}>{single && <span className="calendar-event-art" aria-hidden="true"><RemoteImage url={concertImage(concert, artists)} fallback={<Icon name="music" size={28} />} /></span>}<strong>{concert.title}</strong><small>{venues.find(v => v.id === concert.venueId)?.name ?? 'Venue to confirm'}</small></Button>)}
        </div>
      })}
    </div></div>
  </section></div>
}
