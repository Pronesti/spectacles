import { useEffect, useState } from 'react'
import { wizardSteps } from './concertWizard.ts'
import type { WizardStep } from './concertWizard.ts'
import { dateKey, fromKey } from './domain.ts'

export const pages = ['dashboard', 'concerts', 'calendar', 'map', 'setlists', 'profile'] as const
export type Page = typeof pages[number]
type Modal = 'add' | 'edit' | 'concert' | 'health'
type Route = {
  page: Page
  modal?: Modal
  concert?: string
  date?: string
  step?: WizardStep
  setlist?: string
  q?: string
  filter?: string
  venue?: string
  month?: string
}
const filters = ['upcoming', 'past', 'unconfirmed']
const modals = ['add', 'edit', 'concert', 'health'] as const
const choice = <T extends string>(options: readonly T[], value: string | null) => options.find(option => option === value)

export function readRoute(url: URL): Route {
  const get = (key: string) => url.searchParams.get(key) || undefined
  const page = choice(pages, url.pathname.replace(/^\/|\/$/g, '')) ?? 'dashboard'
  const modal = choice(modals, url.searchParams.get('modal'))
  const date = get('date')
  const month = get('month')
  return {
    page,
    modal,
    concert: modal === 'concert' || modal === 'edit' ? get('concert') : undefined,
    date: modal === 'add' && date && dateKey(fromKey(date)) === date ? date : undefined,
    step: modal === 'add' ? choice(wizardSteps, url.searchParams.get('step')) : undefined,
    setlist: page === 'setlists' ? get('setlist') : undefined,
    q: page === 'concerts' ? get('q') : undefined,
    filter: page === 'concerts' ? choice(filters, url.searchParams.get('filter')) : undefined,
    venue: page === 'concerts' || page === 'map' ? get('venue') : undefined,
    month: page === 'calendar' && month && dateKey(fromKey(month + '-01')) === month + '-01' ? month : undefined,
  }
}

export function routeHref({ page, ...params }: Route): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value)
  }
  return (page === 'dashboard' ? '/' : '/' + page) + (search.size ? '?' + search : '')
}

function currentRoute(): Route {
  return typeof window === 'undefined' ? { page: 'dashboard' } : readRoute(new URL(window.location.href))
}

export function useNavigation() {
  const [route, setRoute] = useState(currentRoute)
  useEffect(() => {
    const restore = () => setRoute(currentRoute())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  function navigate(next: Route, replace = false) {
    const href = routeHref(next)
    if (href === window.location.pathname + window.location.search) return
    window.history[replace ? 'replaceState' : 'pushState'](null, '', href)
    setRoute(currentRoute())
  }

  function update(patch: Partial<Route>, replace = false) {
    navigate({ ...currentRoute(), ...patch }, replace)
  }

  return { route, navigate, update }
}
