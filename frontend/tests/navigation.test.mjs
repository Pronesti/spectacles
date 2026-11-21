import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pages, readRoute, routeHref } from '../src/navigation.ts'

const read = href => readRoute(new URL(href, 'https://spectacles.test'))

test('each page survives a trip through its URL', () => {
  for (const page of pages) assert.equal(read(routeHref({ page })).page, page)
})

test('copied links preserve filters, selections, dates, and dialog steps', () => {
  for (const route of [
    { page: 'concerts', q: 'AC/DC + friends', filter: 'past', venue: 'venue-id', modal: 'concert', concert: 'concert-id' },
    { page: 'concerts', modal: 'edit', concert: 'concert-id' },
    { page: 'calendar', month: '2028-02', modal: 'add', date: '2028-02-29', step: 'event' },
    { page: 'map', venue: 'venue-id' },
    { page: 'setlists', setlist: 'concert-id' },
    { page: 'profile', modal: 'health' },
  ]) {
    assert.deepEqual(Object.fromEntries(Object.entries(read(routeHref(route))).filter(([, value]) => value !== undefined)), route)
  }
})

test('invalid routes and parameters fall back safely', () => {
  assert.equal(read('/missing').page, 'dashboard')
  assert.equal(read('/concerts?filter=missing&modal=missing').modal, undefined)
  assert.equal(read('/concerts?filter=missing').filter, undefined)
  const calendar = read('/calendar?month=2028-13&modal=add&date=2027-02-29&step=missing&concert=other')
  assert.equal(calendar.month, undefined)
  assert.equal(calendar.date, undefined)
  assert.equal(calendar.step, undefined)
  assert.equal(calendar.concert, undefined)
})
