export type Place = { countryCode: string | null; region: string | null; city: string | null; cityId?: string; stateCode?: string }
export type ProviderCity = { id: string; name: string; state: string | null; stateCode: string | null; countryCode: string }
export const emptyPlace: Place = { countryCode: null, region: null, city: null }
export const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ')
const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
export function countryName(code: string): string { try { return names?.of(code) ?? code } catch { return code } }
export function countryOptions(): { id: string; label: string }[] { return countryCodes.map(code => ({ id: code, label: countryName(code) })).sort((a, b) => a.label.localeCompare(b.label)) }
export const comparablePlace = (value: string | null | undefined) => (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
export function placeOf(value: { countryCode?: string | null; region?: string | null; city?: string | null }): Place { return { countryCode: value.countryCode ?? null, region: value.region ?? null, city: value.city ?? null } }
export function hasPlace(place: Place | undefined): place is Place { return !!place && !!(place.countryCode || place.region || place.city) }
export function placeFilters(place: Place | undefined): { countryCode?: string; stateCode?: string; state?: string; cityId?: string; cityName?: string } {
  if (!place) return {}
  return { ...(place.countryCode ? { countryCode: place.countryCode } : {}), ...(place.stateCode ? { stateCode: place.stateCode } : place.region && !place.cityId ? { state: place.region } : {}), ...(place.cityId ? { cityId: place.cityId } : place.city ? { cityName: place.city } : {}) }
}
export function matchesPlace(place: Place | undefined, venue: { city?: string | null; region?: string | null; country_code?: string | null } | null | undefined): boolean {
  if (!hasPlace(place)) return true
  if (!venue) return false
  if (place.countryCode && venue.country_code && venue.country_code !== place.countryCode) return false
  if (place.region && venue.region && comparablePlace(venue.region) !== comparablePlace(place.region)) return false
  return !place.city || comparablePlace(venue.city) === comparablePlace(place.city)
}
const bad = (): never => { throw new Error('Invalid provider response') }
const text = (v: unknown, max = 255) => typeof v === 'string' && v.trim() && v.length <= max ? v : bad()
export function decodeProviderCity(value: unknown): ProviderCity {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return bad()
  const v = value as Record<string, unknown>
  if (typeof v.id !== 'string' || !/^[0-9]{1,16}$/.test(v.id) || typeof v.countryCode !== 'string' || !/^[A-Z]{2}$/.test(v.countryCode)) return bad()
  return { id: v.id, name: text(v.name), state: v.state === null ? null : text(v.state), stateCode: v.stateCode === null ? null : typeof v.stateCode === 'string' && /^[A-Za-z0-9]{1,10}$/.test(v.stateCode) ? v.stateCode : bad(), countryCode: v.countryCode }
}
export function decodeFirstDate(value: unknown): { date: string | null; performances: number } {
  const v = typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : bad()
  if (!(v.date === null || typeof v.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date)) || !Number.isInteger(v.performances) || (v.performances as number) < 0) return bad()
  return { date: v.date as string | null, performances: v.performances as number }
}
