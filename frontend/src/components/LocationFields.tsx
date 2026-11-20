import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, ComboBox, Input, Label, ListBox, ListBoxItem, Popover, Text } from 'react-aria-components'
import { Icon } from './Icon'
import { SelectField } from './SelectField'
import type { CatalogProvidersAccess } from '../catalogProvidersApi'
import { CatalogProvidersError } from '../catalogProvidersApi'
import { comparablePlace, countryOptions } from '../places'
import type { Place, ProviderCity } from '../places'

type KnownPlace = { city?: string | null; region?: string | null; countryCode?: string | null }
type CityOption = { key: string; name: string; region: string | null; stateCode: string | null; countryCode: string | null; cityId?: string; source: string }
const countries = countryOptions()

export function LocationFields({ idPrefix, fieldClassName, value, onChange, providers, known = [], isDisabled = false }: { idPrefix: string; fieldClassName: string; value: Place; onChange: (place: Place) => void; providers?: CatalogProvidersAccess; known?: KnownPlace[]; isDisabled?: boolean }) {
  const [query, setQuery] = useState(value.city ?? ''), [found, setFound] = useState<{ query: string; cities: ProviderCity[] }>({ query: '', cities: [] }), [status, setStatus] = useState('')
  const [lastCity, setLastCity] = useState(value.city), [portal, setPortal] = useState<Element | undefined>(), cityInput = useRef<HTMLInputElement>(null)
  if (lastCity !== value.city) { setLastCity(value.city); setQuery(value.city ?? '') }
  const access = useRef(providers); useLayoutEffect(() => { access.current = providers })
  const term = query.trim(), searchable = !!providers?.enabled && [...term].length >= 3 && comparablePlace(term) !== comparablePlace(value.city)
  useEffect(() => {
    const client = access.current
    if (!searchable || !client) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setStatus('Searching cities…')
      client.client.cities({ name: term, ...(value.countryCode ? { countryCode: value.countryCode } : {}), ...(value.stateCode ? { stateCode: value.stateCode } : value.region ? { state: value.region } : {}) }, controller.signal).then(cities => { if (!controller.signal.aborted) { setFound({ query: term, cities }); setStatus('') } }, error => {
        if (controller.signal.aborted) return
        if (error instanceof CatalogProvidersError && error.status === 401) client.onUnauthorized()
        setStatus(error instanceof Error ? error.message : 'City search is unavailable. Type the city name.')
      })
    }, 400)
    return () => { clearTimeout(timer); controller.abort() }
  }, [searchable, term, value.countryCode, value.stateCode, value.region, providers?.sessionKey])
  const inScope = (place: KnownPlace) => (!value.countryCode || !place.countryCode || place.countryCode === value.countryCode) && (!value.region || !place.region || comparablePlace(place.region) === comparablePlace(value.region))
  const states = useMemo(() => {
    const names = new Map<string, string>()
    for (const place of [...known.filter(p => !value.countryCode || p.countryCode === value.countryCode), ...found.cities.map(city => ({ region: city.state }))]) if (place.region) names.set(comparablePlace(place.region), place.region)
    if (value.region) names.set(comparablePlace(value.region), value.region)
    return [...names.values()].sort((a, b) => a.localeCompare(b))
  }, [known, found.cities, value.countryCode, value.region])
  const options = useMemo(() => {
    const seen = new Set<string>(), rows: CityOption[] = []
    const add = (row: CityOption) => { const id = `${comparablePlace(row.name)}|${comparablePlace(row.region)}`; if (!seen.has(id)) { seen.add(id); rows.push(row) } }
    for (const place of known) if (place.city && inScope(place) && (!term || comparablePlace(place.city).includes(comparablePlace(term)))) add({ key: `known:${place.city}|${place.region ?? ''}`, name: place.city, region: place.region ?? null, stateCode: null, countryCode: place.countryCode ?? null, source: 'Your venues' })
    if (found.query === term) for (const city of found.cities) add({ key: `setlistfm:${city.id}`, name: city.name, region: city.state, stateCode: city.stateCode, countryCode: city.countryCode, cityId: city.id, source: 'setlist.fm' })
    return rows.slice(0, 15)
    // oxlint-disable-next-line react/exhaustive-deps
  }, [known, found, term, value.countryCode, value.region])
  const pick = (key: string) => {
    const row = options.find(option => option.key === key)
    if (!row) return
    onChange({ countryCode: row.countryCode ?? value.countryCode, region: row.region, city: row.name, ...(row.cityId ? { cityId: row.cityId } : {}), ...(row.stateCode ? { stateCode: row.stateCode } : {}) })
  }
  const commitText = () => {
    const city = query.trim() || null
    if (comparablePlace(city) !== comparablePlace(value.city)) onChange({ countryCode: value.countryCode, region: value.region, city, ...(value.stateCode ? { stateCode: value.stateCode } : {}) })
  }
  return <div className="location-fields">
    <SelectField id={`${idPrefix}-country`} label="Country" className={fieldClassName} isDisabled={isDisabled} value={value.countryCode ?? 'any'} onChange={code => onChange({ countryCode: code === 'any' ? null : code, region: null, city: null })} options={[{ id: 'any', label: 'Any country' }, ...countries]} />
    <SelectField id={`${idPrefix}-region`} label="State / region" className={fieldClassName} isDisabled={isDisabled} value={value.region ? `state:${value.region}` : 'any'} onChange={id => onChange({ countryCode: value.countryCode, region: id === 'any' ? null : id.slice(6), city: null })} options={[{ id: 'any', label: 'Any state' }, ...states.map(state => ({ id: `state:${state}`, label: state }))]} />
    <ComboBox id={`${idPrefix}-city`} className={`${fieldClassName} location-city`} isDisabled={isDisabled} items={options} inputValue={query} onInputChange={setQuery} onSelectionChange={key => { if (key !== null) pick(String(key)) }} allowsCustomValue menuTrigger="focus" onBlur={commitText}>
      <Label>City</Label>
      <div className="select-trigger location-combo"><Input ref={cityInput} onFocus={() => setPortal(cityInput.current?.closest('dialog') ?? undefined)} placeholder="Any city" maxLength={255} onKeyDown={event => { if (event.key === 'Enter') commitText() }} /><Button className="location-combo-toggle" onPress={() => setPortal(cityInput.current?.closest('dialog') ?? undefined)}><Icon name="down" size={14} /></Button></div>
      {status && <Text elementType="small" slot="description" className="location-status">{status}</Text>}
      <Popover className="select-popover location-popover" placement="bottom start" offset={4} UNSTABLE_portalContainer={portal}>
        <ListBox className="select-options" renderEmptyState={() => <span className="location-empty">{[...term].length < 3 ? 'Type 3 letters to search cities.' : 'No cities found. Keep typing or use the name as typed.'}</span>}>{(row: CityOption) => <ListBoxItem id={row.key} textValue={row.name} className="select-option"><span className="select-option-label">{row.name}{row.region && <small> · {row.region}</small>}</span><small className="creation-source">{row.source}</small></ListBoxItem>}</ListBox>
      </Popover>
    </ComboBox>
  </div>
}
