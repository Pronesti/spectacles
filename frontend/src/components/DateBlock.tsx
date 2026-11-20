import type { EventDate } from '../domain'
import { formatDate } from '../domain'
export function DateBlock({ date, timing }: { date: EventDate; timing: 'past' | 'upcoming' | null }) {
  const month = date.month === null ? '' : new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, date.month - 1, 1)))
  return <span className={`date-block${timing ? ` date-block-${timing}` : ''}`} aria-hidden="true" title={formatDate(date)}><span className="date-block-month">{month}</span><span className="date-block-day">{date.day ?? '–'}</span><span className="date-block-year">{date.year ?? ''}</span></span>
}
