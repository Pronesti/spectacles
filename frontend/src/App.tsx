import { readRoute, routeHref, useNavigation } from './navigation'
import type { Page } from './navigation'
import { NotificationToast } from './components/NotificationToast'
import { InteractionFieldset } from './components/InteractionFieldset'
import { Button, Input, Label, SearchField, ToggleButton, ToggleButtonGroup } from 'react-aria-components'
import { createCatalogProvidersClient } from './catalogProvidersApi'
import { ConcertWizard } from './components/ConcertWizard'
import { createMusicBrainzClient } from './musicbrainzApi'
import type { PendingCatalog } from './concertWizard'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { daysUntil, filteredConcerts, formatDate, relation, sortConcerts, todayKey, uniqueVenues } from './domain'
import type { Concert, Venue, Workspace } from './domain'
import { Icon, Soundmark } from './components/Icon'
import type { IconName } from './components/Icon'
import { ConcertForm } from './components/ConcertForm'
import { ConcertList } from './components/ConcertList'
import { ConcertPhoto, RemoteImage } from './components/RemoteImage'
import { concertImage, lineupImages } from './artistImages'
import { Heatmap } from './components/Heatmap'
import { CalendarView } from './components/CalendarView'
import { VenueMap } from './components/VenueMap'
import { SetlistsView } from './components/SetlistsView'
import { Dialog } from './components/Dialog'
import stagePhoto from './assets/concert-stage.png'
import { accountErrorMessage, createAccountClient } from './accountApi'
import type { AccountUser, AuthMode, Credentials, ProfilePatch } from './accountApi'
import { useAccount } from './useAccount'
import { createCatalogClient } from './catalogApi'
import type { CatalogAccess } from './components/CatalogPicker'
import { AuthView } from './components/AuthView'
import { AccountMenu } from './components/AccountMenu'
import { placeOf } from './places'
import { ProfileView } from './components/ProfileView'
import { CollectionError, createCollectionClient, emptyCollection } from './collectionApi'
import './App.css'
import './account.css'
import './catalog.css'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
const accountClient = createAccountClient(apiBaseUrl)
const catalogClient = createCatalogClient(apiBaseUrl)
const collectionClient = createCollectionClient(apiBaseUrl)
const musicbrainzClient = createMusicBrainzClient(apiBaseUrl)
const catalogProvidersClient = createCatalogProvidersClient(apiBaseUrl)
type Connection = { status: 'loading' | 'connected' | 'error'; message: string }
const navigation: { id: Page; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' }, { id: 'concerts', label: 'Concerts', icon: 'music' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' }, { id: 'map', label: 'Venue map', icon: 'pin' }, { id: 'setlists', label: 'Setlists', icon: 'list' },
]
const pageCopy: Record<Page, [string, string, string]> = {
  dashboard: ['YOUR PERSONAL ENCORE', 'Your life, live.', 'The nights you never want to forget.'],
  concerts: ['YOUR COLLECTION', 'Every night has a story.', 'The ones behind you. The ones still to come.'],
  calendar: ['SAVE THE DATE', 'Make room for live music.', 'A few dates worth looking forward to.'],
  map: ['FAMILIAR PLACES, NEW MEMORIES', 'Your city. Your stages.', 'The places that bring it all together.'],
  setlists: ['ONE MORE SONG', 'The songs stay with you.', 'A little closer to being there again.'],
  profile: ['BACKSTAGE, JUST FOR YOU', 'A little more you.', 'The person behind the memories.'],
}

function App() {
  const [collection, setCollection] = useState<{ owner: string; data: Workspace; status: 'loading' | 'ready' | 'error'; error: string }>({ owner: '', data: emptyCollection(), status: 'loading', error: '' })
  const [collectionRetry, setCollectionRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const locked = useRef(false)
  const saveFailure = useRef<Error | null>(null)
  const session = useRef('')
  const [today, setToday] = useState(todayKey)
  const { route, navigate: navigateRoute, update: updateRoute } = useNavigation()
  const { page, q: query = '', filter = 'all', venue: venueFilter, setlist: setlistId = '' } = route
  const account = useAccount(accountClient)
  const owner = account.user?.id ?? ''
  useLayoutEffect(() => { session.current = owner }, [owner])
  const [authView, setAuthView] = useState<AuthMode | null>('login')
  const [preservingDraft, setPreservingDraft] = useState(false)
  const workspace = collection.owner === owner && owner || !owner && preservingDraft ? collection.data : emptyCollection()
  const [accountNotice, setAccountNotice] = useState('')
  const [toast, setToast] = useState(''), [undo, setUndo] = useState<Workspace | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [connection, setConnection] = useState<Connection>({ status: 'loading', message: 'Checking the API…' })

  const expireSession = account.expireSession
  const expireCatalogSession = useCallback(() => {
    if (!expireSession()) return
    setPreservingDraft(true); setAuthView(null)
    setAccountNotice('Your session expired. Your draft remains open, but you must sign in before saving to the database.')
  }, [expireSession])
  const musicbrainz = { client: musicbrainzClient, enabled: account.status === 'authenticated' && Boolean(account.user) && !account.busy, sessionKey: account.user?.id ?? 'guest', onUnauthorized: expireCatalogSession }
  const providers = { ...musicbrainz, client: catalogProvidersClient }
  const catalog: CatalogAccess = { client: catalogClient, enabled: account.status === 'authenticated' && Boolean(account.user) && !account.busy, sessionKey: account.user?.id ?? 'guest', onUnauthorized: expireCatalogSession }

  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 60_000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!owner) return
    const controller = new AbortController()
    // oxlint-disable-next-line react/set-state-in-effect -- Reset account-scoped state before an external collection read.
    setCollection(current => ({ owner, data: current.owner === owner ? current.data : emptyCollection(), status: 'loading', error: '' }))
    void collectionClient.load(controller.signal).then(data => {
      if (!controller.signal.aborted && session.current === owner) { setCollection({ owner, data, status: 'ready', error: '' }); setAccountNotice('') }
    }).catch(error => {
      if (!controller.signal.aborted && session.current === owner) setCollection({ owner, data: emptyCollection(), status: 'error', error: error instanceof Error ? error.message : 'Unable to load your collection.' })
    })
    return () => controller.abort()
  }, [owner, collectionRetry])
  useEffect(() => {
    if (!toast || undo) return
    const timer = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(timer)
  }, [toast, undo])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    async function checkConnection() {
      setConnection({ status: 'loading', message: 'Checking the API…' })
      try {
        const response = await fetch(`${apiBaseUrl}/api/health`, { headers: { Accept: 'application/json' }, signal: controller.signal })
        if (!response.ok) throw new Error(`API returned HTTP ${response.status}.`)
        const health = await response.json()
        if (health.status !== 'ok') throw new Error('The API returned an unexpected response.')
        if (active) setConnection({ status: 'connected', message: 'The Laravel API is connected.' })
      } catch (error) {
        if (!active) return
        setConnection({ status: 'error', message: controller.signal.aborted ? 'The API request timed out. Check that the backend is running.' : error instanceof Error ? error.message : 'Unable to reach the API.' })
      } finally { clearTimeout(timeout) }
    }
    void checkConnection()
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  }, [attempt, owner])

  const activeAuthView = account.user ? null : authView ?? (!preservingDraft && account.error ? 'login' : null)
  useEffect(() => {
    const title = account.status === 'checking' ? 'Checking your session' : activeAuthView === 'login' ? 'Welcome back' : activeAuthView === 'register' ? 'Make it your own' : page === 'profile' ? 'Your profile' : 'Your life, live.'
    document.title = `Spectacles — ${title}`
  }, [activeAuthView, account.status, page])

  const focusMain = () => requestAnimationFrame(() => document.getElementById('main-content')?.focus({ preventScroll: true }))
  const closeModal = () => updateRoute({ modal: undefined, concert: undefined, date: undefined, step: undefined }, true)
  const closeSavedModal = () => {
    if (routeHref(route) === routeHref(readRoute(new URL(window.location.href)))) closeModal()
  }
  const clearNotices = () => { setUndo(null); setToast('') }
  const changeEntry = (view: AuthMode | null) => {
    setAuthView(view); setAccountNotice('')
    if (view && account.status === 'unavailable') account.refresh()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const enterPreview = () => {
    clearNotices(); setPreservingDraft(false); account.clearError(); changeEntry('login')
  }
  const submitAccount = async (mode: AuthMode, input: Credentials): Promise<void> => {
    const user = mode === 'register' ? await account.register(input) : await account.login(input)
    if (preservingDraft && user.id === collection.owner) {
      setPreservingDraft(false); setAuthView(null); setAccountNotice(''); focusMain(); return
    }
    if (preservingDraft) navigateRoute({ page: 'dashboard' }, true)
    clearNotices(); setPreservingDraft(false); changeEntry('login'); focusMain()
  }
  const saveProfile = async (patch: ProfilePatch): Promise<AccountUser> => {
    const user = await account.save(patch)
    setToast('Account profile saved.')
    return user
  }
  const signOut = () => {
    setAccountNotice('')
    void account.logout().then(() => {
      clearNotices(); setPreservingDraft(false); navigateRoute({ page: 'dashboard' }, true); changeEntry('login')
    }).catch(error => setAccountNotice(accountErrorMessage(error)))
  }

  const commit = async (data: Workspace, message: string, undoable = false, pendingCatalog?: PendingCatalog): Promise<boolean> => {
    if (locked.current || !owner || collection.status !== 'ready') return false
    locked.current = true; saveFailure.current = null; setSaving(true)
    const before = workspace
    const changed = data.concerts.find(c => JSON.stringify(c) !== JSON.stringify(before.concerts.find(old => old.id === c.id)))
    const removed = before.concerts.find(c => !data.concerts.some(current => current.id === c.id))
    try {
      const result = removed ? await collectionClient.remove(removed.id) : changed ? await collectionClient.save(changed, data.venues.find(v => v.id === changed.venueId), before.concerts.some(c => c.id === changed.id), pendingCatalog) : before
      if (session.current !== owner) return false
      setCollection({ owner, data: result, status: 'ready', error: '' }); setAccountNotice(''); setUndo(undoable ? before : null); setToast(message)
      return true
    } catch (error) {
      if (session.current === owner) {
        saveFailure.current = error instanceof Error ? error : null
        setAccountNotice(error instanceof Error ? error.message : 'Unable to save your collection.')
        if (error instanceof CollectionError && (error.status === 0 || error.status >= 500 || error.status >= 200 && error.status < 300)) setCollection(current => ({ ...current, status: 'error', error: 'The save response is uncertain. Reload the collection before retrying.' }))
        if (error instanceof CollectionError && error.status === 401) expireCatalogSession()
      }
      return false
    } finally { locked.current = false; setSaving(false) }
  }
  const updateConcert = (concert: Concert, message: string, undoable = false) => commit({ ...workspace, concerts: workspace.concerts.map(c => c.id === concert.id ? concert : c) }, message, undoable)
  const saveConcert = async (concert: Concert, venue?: Venue, pendingCatalog?: PendingCatalog): Promise<void> => {
    const exists = workspace.concerts.some(c => c.id === concert.id)
    const saved = await commit({ ...workspace, venues: venue ? [...workspace.venues.filter(v => v.id !== venue.id), venue] : workspace.venues, concerts: exists ? workspace.concerts.map(c => c.id === concert.id ? concert : c) : [...workspace.concerts, concert] }, exists ? 'Concert updated in the database.' : 'Concert saved in the database.', false, pendingCatalog)
    if (saved) closeSavedModal()
    else throw saveFailure.current ?? new Error('The database save was not confirmed. Your draft is still here. Check your fields/session, or reload the collection if the response was uncertain.')
  }
  const navigate = (page: Page, selection: { setlist?: string; venue?: string; filter?: string } = {}) => {
    navigateRoute({ page, ...selection })
    window.scrollTo({ top: 0, behavior: 'instant' })
    focusMain()
  }
  const openSetlist = (setlist: string) => navigate('setlists', { setlist })
  const openConcert = (concert: string) => updateRoute({ modal: 'concert', concert })
  const editConcert = (concert: string) => updateRoute({ modal: 'edit', concert }, route.modal === 'concert')
  const addConcert = (date?: string) => updateRoute({ modal: 'add', date, step: undefined })
  const attendedEventIds = new Set(workspace.concerts.flatMap(c => c.catalog?.eventId ? [c.catalog.eventId] : []))
  const linkedConcert = workspace.concerts.find(c => c.id === route.concert)
  const detail = route.modal === 'concert' ? linkedConcert : undefined
  const draftOwner = owner || (preservingDraft ? collection.owner : '')
  const upcoming = sortConcerts(workspace.concerts.filter(c => ['upcoming', 'today'].includes(relation(c.date, today))))
  const next = upcoming[0]
  const recent = sortConcerts(workspace.concerts.filter(c => relation(c.date, today) === 'past' && c.setlist.length), true)[0]
  const artistCount = new Set(workspace.concerts.flatMap(c => c.artists.map((name, index) => c.catalog?.artistIds[index] ?? name))).size
  const songCount = workspace.concerts.reduce((count, c) => count + c.setlist.filter(e => e.type === 'song').length, 0)
  const venues = uniqueVenues(workspace)
  const pageInfo = pageCopy[page]
  const visibleConcerts = filteredConcerts(workspace.concerts, workspace.venues, query, filter, today, venueFilter)

  if (account.status === 'checking' || account.status === 'unavailable' && !preservingDraft) return <main className="account-gate"><Soundmark /><h1 aria-label="Spectacles."><span aria-hidden="true">{'Spectacles'.split('').map((letter, i) => <span key={i} className="wordmark-letter" style={{ '--i': i } as CSSProperties}>{letter}</span>)}<span className="lime-dot">.</span></span></h1><p role={account.status === 'checking' ? 'status' : 'alert'}>{account.status === 'checking' ? 'Checking your session…' : account.error}</p>{account.status === 'unavailable' && <div><Button type="button" className="button primary" onPress={account.refresh}>Try again</Button></div>}</main>
  if (!preservingDraft && (activeAuthView || !owner)) return <AuthView key={activeAuthView} mode={activeAuthView ?? 'login'} busy={account.busy} notice={account.error || accountNotice} onSwitch={changeEntry} onExplore={enterPreview} onSubmit={submitAccount} />

  return <div className="app-shell"><a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar" aria-label="Sidebar"><Button type="button" className="brand" onPress={() => navigate('dashboard')} aria-label="Spectacles dashboard"><Soundmark /><span>Spectacles<span className="brand-period">.</span></span></Button>
      <div className="nav-eyebrow">YOUR BACKSTAGE</div><nav aria-label="Main navigation">{navigation.map(item => <Button type="button" className={`nav-link ${page === item.id ? 'active' : ''}`} key={item.id} onPress={() => navigate(item.id)} aria-current={page === item.id ? 'page' : undefined}><Icon name={item.icon} /><span>{item.label}</span>{item.id === 'concerts' && <small>{workspace.concerts.length}</small>}</Button>)}</nav>
    </aside>
    <div className="main-shell">
      <header className="topbar"><span className="breadcrumb"><span>Spectacles</span><Icon name="right" size={13} /><strong><Icon name={page === 'profile' ? 'user' : navigation.find(n => n.id === page)!.icon} size={16} /><span>{page === 'profile' ? 'Profile' : navigation.find(n => n.id === page)!.label}</span></strong></span><div className="topbar-right"><Button type="button" className="icon-button topbar-search" aria-label="Search concerts" onPress={() => { navigate('concerts'); requestAnimationFrame(() => document.getElementById('concert-search')?.focus()) }}><Icon name="search" /><span>Find a concert</span></Button><Button type="button" className={`mobile-api ${connection.status}`} onPress={() => updateRoute({ modal: 'health' })} aria-label={connection.status === 'connected' ? 'API connected' : connection.status === 'loading' ? 'Checking API' : 'API unavailable'}><i /></Button><AccountMenu user={account.user} busy={account.busy} onProfile={() => navigate('profile')} onAuth={changeEntry} onSignOut={signOut} /></div></header>
      <main id="main-content" className={page === 'map' ? 'venue-map-page' : page === 'calendar' ? 'calendar-page' : undefined} tabIndex={-1} aria-busy={saving}>
        {owner && collection.status === 'loading' && <p role="status">Loading your collection…</p>}
        {owner && collection.status === 'error' && <p role="alert">{collection.error} <Button type="button" onPress={() => setCollectionRetry(value => value + 1)}>Try again</Button></p>}
        {saving && <p role="status">Saving to the database…</p>}
        {accountNotice && <p className="account-error" role="alert">{accountNotice}</p>}
        <InteractionFieldset disabled={saving || collection.status !== 'ready'} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}><div className="page-heading"><div><p className="eyebrow">{pageInfo[0]}</p><h1>{pageInfo[1]}</h1><p className="page-subtitle">{pageInfo[2]}</p></div>{page !== 'map' && page !== 'setlists' && page !== 'profile' && <Button type="button" className="button primary add-concert" render={props => <button {...props} title={page === 'calendar' ? 'Choose a day to add a concert. Only concerts with an exact date appear in the calendar.' : undefined} />} onPress={() => addConcert()}><Icon name="plus" size={21} />Add concert</Button>}</div>
        {page === 'dashboard' && <div className="dashboard-content"><section className="stats-strip" aria-label="Collection statistics">{[[workspace.concerts.length, 'Concerts', 'music'], [artistCount, 'Artists', 'heart'], [venues.length, 'Venues', 'pin'], [songCount, 'Songs saved', 'list']].map(([value, label, icon]) => <div className="stat" key={label}><span className="stat-label">{label}<Icon name={icon as IconName} size={17} /></span><strong><span className="sr-only">{value}</span><span className="stat-tally" aria-hidden="true" style={{ '--stat-value': value } as CSSProperties} /></strong><small>{label === 'Concerts' ? `${upcoming.length} still to come` : label === 'Artists' ? 'A soundtrack of your own' : label === 'Venues' ? 'Places that feel like home' : 'Ready for another listen'}</small></div>)}</section>
          {next ? <section className="next-concert" aria-label="Next concert countdown"><span className="stage-photo"><ConcertPhoto imageUrl={concertImage(next, workspace.artists)} fallbackSrc={stagePhoto} alt={next.artists[0] ?? next.title} fallbackAlt="A live band silhouetted against lime stage lights" fetchPriority="high" /></span><div className="next-concert-shade" /><div className="next-concert-copy"><span className="next-label"><i />UP NEXT</span><h2>{next.title}</h2><p><Icon name="pin" size={16} />{workspace.venues.find(v => v.id === next.venueId)?.name ?? 'Venue to confirm'}<span>·</span>{formatDate(next.date)}</p><Button type="button" className="button photo-button" onPress={() => openConcert(next.id)}>View concert<Icon name="arrow" size={18} /></Button></div><div className="countdown"><span>{daysUntil(next.date, today) === 0 ? 'Tonight' : <><span className="sr-only">{daysUntil(next.date, today)}</span><span className="countdown-tick" aria-hidden="true" style={{ '--countdown-days': daysUntil(next.date, today) } as CSSProperties} /></>}</span><small>{daysUntil(next.date, today) === 0 ? 'THE WAIT IS OVER' : 'DAYS TO GO'}</small></div><span className="photo-caption">THE NEXT GREAT MEMORY</span></section> : <section className="next-concert no-upcoming"><Icon name="music" size={40} /><h2>Something to look forward to.</h2><p>Add your next concert and let the countdown begin.</p><Button type="button" className="button lime" onPress={() => addConcert()}><Icon name="plus" />Add a concert</Button></section>}
          <div className="dashboard-lower"><section className="upcoming-section"><div className="section-heading"><div><h2>Coming up<span className="lime-dot">.</span></h2><p>Good things on the horizon.</p></div><Button type="button" className="text-button" onPress={() => { navigate('concerts', { filter: 'upcoming' }) }}>View all<Icon name="arrow" size={16} /></Button></div><ConcertList compact emptyHeading="h3" concerts={upcoming.slice(0, 3)} venues={workspace.venues} artists={workspace.artists} today={today} onOpen={c => openConcert(c.id)} /></section>
            <section className="setlist-preview"><span className="setlist-preview-icon"><Icon name="music" size={23} /></span><p className="eyebrow">THE LAST ENCORE</p><h2>Still ringing<br />in your ears.</h2>{recent ? <><p>{recent.title} · {formatDate(recent.date)}</p><ol>{recent.setlist.filter(e => e.type === 'song').slice(0, 3).map((e, i) => <li key={e.id}><span>{String(i + 1).padStart(2, '0')}</span>{e.title}</li>)}</ol><Button type="button" className="text-button" onPress={() => openSetlist(recent.id)}>Revisit the setlist<Icon name="arrow" size={17} /></Button></> : <><p>The concert ends. The songs stay.</p><Button type="button" className="text-button" onPress={() => navigate('setlists')}>Start a setlist<Icon name="arrow" size={17} /></Button></>}</section></div>
          <Heatmap concerts={workspace.concerts} today={today} onOpen={c => openConcert(c.id)} />
        </div>}
        {page === 'concerts' && <section><div className="collection-toolbar"><SearchField className="search-field" value={query} onChange={q => updateRoute({ q }, true)} type="text" onClick={event => event.currentTarget.querySelector('input')?.focus()}>
            <Icon name="search" size={19} /><Label className="sr-only">Search artists or venues</Label>
            <Input id="concert-search" placeholder="Search artists or venues" onKeyDownCapture={event => {
              if (event.key === 'Escape') event.stopPropagation()
            }} />
          </SearchField><ToggleButtonGroup className="filter-tabs" aria-label="Filter concerts" selectionMode="single" disallowEmptySelection selectedKeys={[filter]} onSelectionChange={keys => {
            const value = keys.values().next().value
            if (typeof value === 'string') updateRoute({ filter: value === 'all' ? undefined : value })
          }}>{[['all', 'All concerts'], ['upcoming', 'Upcoming'], ['past', 'Past'], ['unconfirmed', 'Date to confirm']].map(([value, label]) => <ToggleButton id={value} key={value} className={({ isSelected }) => isSelected ? 'active' : ''}>{label}</ToggleButton>)}</ToggleButtonGroup></div>{venueFilter && <div className="active-filter"><Icon name="pin" size={15} />{workspace.venues.find(v => v.id === venueFilter)?.name}<Button type="button" className="icon-button" aria-label="Clear venue filter" onPress={() => updateRoute({ venue: undefined })}><Icon name="close" size={15} /></Button></div>}<div className="collection-summary"><span>{visibleConcerts.length} concert{visibleConcerts.length === 1 ? '' : 's'}</span><span>All dates in each concert’s local time</span></div><ConcertList concerts={visibleConcerts} venues={workspace.venues} artists={workspace.artists} today={today} onOpen={c => openConcert(c.id)} onEdit={c => editConcert(c.id)} onTicket={c => updateConcert({ ...c, ticketsBought: !c.ticketsBought }, 'Ticket preference saved.')} /></section>}
        {page === 'calendar' && <CalendarView concerts={workspace.concerts} venues={workspace.venues} artists={workspace.artists} today={today} month={route.month} onMonthChange={month => updateRoute({ month })} onOpen={c => openConcert(c.id)} onAdd={addConcert} />}
        {page === 'map' && <VenueMap workspace={workspace} today={today} selectedId={route.venue} onSelect={venue => updateRoute({ venue })} onViewConcerts={venue => navigate('concerts', { venue: venue.id })} />}
        {page === 'setlists' && <SetlistsView key={setlistId} catalog={catalog} concerts={workspace.concerts} venues={workspace.venues} artists={workspace.artists} selectedId={setlistId} onSelect={setlist => updateRoute({ setlist })} onUpdate={updateConcert} />}
        {page === 'profile' && account.user && <ProfileView key={account.user.id} providers={providers} venues={workspace.venues} user={account.user} counts={{ concerts: workspace.concerts.length, artists: artistCount, venues: venues.length }} busy={account.busy} onSave={saveProfile} onCancel={() => navigate('dashboard')} />}
        </InteractionFieldset><footer className="page-footer"><span>Spectacles<span className="brand-period">.</span> <span>A personal archive of being there.</span></span><span>Your concert collection</span></footer>
      </main>
    </div>
    {route.modal === 'edit' && linkedConcert && <ConcertForm busy={saving} onSignIn={!owner ? () => changeEntry('login') : undefined} disabled={saving || !owner || collection.status !== 'ready'} catalog={catalog} musicbrainz={musicbrainz} providers={providers} key={linkedConcert.id} concert={linkedConcert} venues={workspace.venues} onClose={() => { if (!saving) closeModal() }} onSave={saveConcert} />}
    {route.modal === 'add' && draftOwner && <ConcertWizard homePlace={account.user ? placeOf(account.user) : undefined} attendedEventIds={attendedEventIds} providers={providers} key={draftOwner + (route.date ?? '')} owner={draftOwner} onReloadCollection={collection.status === 'error' ? () => setCollectionRetry(value => value + 1) : undefined} busy={saving} onSignIn={!owner ? () => changeEntry('login') : undefined} disabled={saving || !owner || collection.status !== 'ready'} catalog={catalog} musicbrainz={musicbrainz} initialDate={route.date} initialStep={route.step} onStepChange={step => { if (step !== route.step) updateRoute({ step }, true) }} venues={workspace.venues} onClose={() => { if (!saving) closeModal() }} onSave={saveConcert} />}
    {detail && <Dialog title={detail.title} drawer onClose={closeModal}><fieldset disabled={saving || !owner} role="presentation" style={{ display: 'contents' }}><div className="concert-detail"><div className="detail-photo"><ConcertPhoto imageUrl={concertImage(detail, workspace.artists)} fallbackSrc={stagePhoto} alt={detail.artists[0] ?? detail.title} fallbackAlt="Light spilling across a live concert crowd" /></div><p className={`detail-date ${relation(detail.date, today)}`}><Icon name="calendar" />{formatDate(detail.date, true)}{detail.time && ` · ${detail.time}`}</p><h3>{workspace.venues.find(v => v.id === detail.venueId)?.name ?? 'Venue to confirm'}</h3><p className="muted">{workspace.venues.find(v => v.id === detail.venueId)?.city || 'Location to confirm'}</p><p className="detail-lineup"><span className="eyebrow">LINEUP</span>{detail.artists.length ? lineupImages(detail, workspace.artists).map((image, index) => <span className="lineup-artist" key={index}><RemoteImage url={image} className="lineup-avatar" />{detail.artists[index]}</span>) : 'Lineup to confirm'}</p><div className="detail-flags"><label><input type="checkbox" checked={detail.interested} onChange={() => updateConcert({ ...detail, interested: !detail.interested }, 'Interest preference saved.')} /><Icon name="heart" size={18} />Interested</label><label><input type="checkbox" checked={detail.ticketsBought} onChange={() => updateConcert({ ...detail, ticketsBought: !detail.ticketsBought }, 'Ticket preference saved.')} /><Icon name="ticket" size={18} />Tickets bought</label></div>{detail.notes && <div className="detail-notes"><span className="eyebrow">NOTES</span><p>{detail.notes}</p></div>}<Button type="button" className="button primary" onPress={() => openSetlist(detail.id)}><Icon name="list" size={18} />{detail.setlist.length ? 'View & edit setlist' : 'Start the setlist'}<Icon name="arrow" size={18} /></Button><Button type="button" className="button secondary" onPress={() => { editConcert(detail.id) }}><Icon name="edit" size={18} />Edit concert</Button><Button type="button" className="text-button delete-concert" onPress={() => { void commit({ ...workspace, concerts: workspace.concerts.filter(c => c.id !== detail.id) }, `${detail.title} removed.`, true).then(saved => { if (saved) closeSavedModal() }) }}><Icon name="trash" size={17} />Delete concert</Button><p className="hint">Saved to your account.</p></div></fieldset></Dialog>}
    {preservingDraft && activeAuthView && <Dialog title="Sign in again" onClose={() => setAuthView(null)}><AuthView mode={activeAuthView} busy={account.busy} notice={account.error || accountNotice} onSwitch={changeEntry} onExplore={() => setAuthView(null)} onSubmit={submitAccount} /></Dialog>}
    {route.modal === 'health' && <Dialog title="API connection" onClose={closeModal}><div className={`health-content ${connection.status}`}><span className="health-status">{connection.status}</span><p role="status" aria-live="polite">{connection.message}</p><code>{apiBaseUrl}/api/health</code>{connection.status === 'error' && <p className="hint">Check the API URL and the backend’s allowed frontend origin.</p>}<p className="muted">This checks the Laravel health endpoint. Your collection is stored in the database.</p><Button type="button" className="button primary" isDisabled={connection.status === 'loading'} onPress={() => setAttempt(v => v + 1)}><Icon name="refresh" size={17} />{connection.status === 'loading' ? 'Checking…' : 'Check again'}</Button></div></Dialog>}
    {toast && <NotificationToast message={toast} onUndo={undo ? () => { void commit(undo, 'Restored to your collection.') } : undefined} onDismiss={() => { setToast(''); setUndo(null) }} />}
  </div>
}

export default App
