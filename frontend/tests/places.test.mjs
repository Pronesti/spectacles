import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeFirstDate, decodeProviderCity, matchesPlace, placeFilters, placeOf } from '../src/places.ts'
import { createWizard, withHomePlace } from '../src/concertWizard.ts'
import { createCatalogProvidersClient } from '../src/catalogProvidersApi.ts'

const place = { countryCode: 'AR', region: 'Buenos Aires', city: 'La Plata' }
test('place filters prefer the setlist.fm city id over its name', () => {
  assert.deepEqual(placeFilters(undefined), {})
  assert.deepEqual(placeFilters(place), { countryCode: 'AR', state: 'Buenos Aires', cityName: 'La Plata' })
  assert.deepEqual(placeFilters({ countryCode: 'AR', region: 'Buenos Aires', city: null }), { countryCode: 'AR', state: 'Buenos Aires' })
  assert.deepEqual(placeFilters({ ...place, cityId: '3432043', stateCode: '01' }), { countryCode: 'AR', stateCode: '01', cityId: '3432043' })
})
test('venues match a place ignoring accents and case, and unknown venue fields do not exclude', () => {
  assert.equal(matchesPlace(undefined, null), true)
  assert.equal(matchesPlace(placeOf({}), null), true)
  assert.equal(matchesPlace(place, { city: 'la plata', region: null, country_code: 'AR' }), true)
  assert.equal(matchesPlace({ countryCode: 'MX', region: null, city: 'Querétaro' }, { city: 'Queretaro', country_code: null }), true)
  assert.equal(matchesPlace(place, { city: 'La Plata', country_code: 'US' }), false)
  assert.equal(matchesPlace(place, { city: 'Rosario', country_code: 'AR' }), false)
  assert.equal(matchesPlace(place, null), false)
})
test('city and first-date payloads are validated', () => {
  const city = { id: '3432043', name: 'La Plata', state: 'Buenos Aires', stateCode: '01', countryCode: 'AR' }
  assert.deepEqual(decodeProviderCity(city), city)
  for (const bad of [{ ...city, id: 'x1' }, { ...city, countryCode: 'ar' }, { ...city, stateCode: 'a b' }, { ...city, name: '' }]) assert.throws(() => decodeProviderCity(bad))
  assert.deepEqual(decodeFirstDate({ date: '2024-02-20', performances: 3 }), { date: '2024-02-20', performances: 3 })
  assert.deepEqual(decodeFirstDate({ date: null, performances: 0 }), { date: null, performances: 0 })
  for (const bad of [{ date: '20-02-2024', performances: 1 }, { date: null, performances: -1 }, { date: null, performances: 1.5 }]) assert.throws(() => decodeFirstDate(bad))
})
test('the home place seeds a new wizard but never overrides a chosen place, venue or event', () => {
  assert.equal(createWizard(undefined, '2026-11-20').draft.place, undefined)
  const seeded = createWizard(undefined, '2026-11-20', place)
  assert.deepEqual(seeded.draft.place, place); assert.equal(seeded.draft.city, 'La Plata')
  assert.equal(createWizard(undefined, '2026-11-20', placeOf({})).draft.place, undefined)
  const fresh = createWizard(undefined, '2026-11-20')
  assert.deepEqual(withHomePlace(fresh, place).draft.place, place)
  assert.equal(withHomePlace(seeded, { ...place, city: 'Rosario' }), seeded)
  const cleared = { ...fresh, draft: { ...fresh.draft, place: { countryCode: null, region: null, city: null } } }
  assert.deepEqual(withHomePlace(cleared, place).draft.place, place)
  const venued = { ...fresh, draft: { ...fresh.draft, concert: { ...fresh.draft.concert, venueId: '00000000-0000-4000-8000-000000000001' } } }
  assert.equal(withHomePlace(venued, place), venued)
})
test('city search and first-date lookup send only the given filters', async () => {
  const urls = []
  const client = createCatalogProvidersClient('https://spectacles.test', async url => {
    urls.push(new URL(url))
    const data = url.includes('/cities') ? [{ id: '3432043', name: 'La Plata', state: null, stateCode: null, countryCode: 'AR' }] : [{ date: '2024-02-20', performances: 4 }]
    return new Response(JSON.stringify({ data, meta: { next_cursor: null, partial: true } }))
  })
  assert.equal((await client.cities({ name: 'La Plata', countryCode: 'AR' }))[0].id, '3432043')
  assert.deepEqual(await client.firstDate({ period: 'past', artistMbid: 'b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d', tourName: 'Tour', countryCode: 'AR' }), { date: '2024-02-20', performances: 4 })
  assert.equal(urls[0].pathname, '/api/v1/providers/setlistfm/cities')
  assert.deepEqual(Object.fromEntries(urls[0].searchParams), { name: 'La Plata', countryCode: 'AR' })
  assert.equal(urls[1].pathname, '/api/v1/providers/setlistfm/first-date')
  assert.deepEqual(Object.fromEntries(urls[1].searchParams), { period: 'past', artistMbid: 'b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d', tourName: 'Tour', countryCode: 'AR' })
})
