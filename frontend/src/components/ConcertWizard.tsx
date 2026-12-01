import { InteractionFieldset } from './InteractionFieldset'
import { Button } from 'react-aria-components'
import type { CatalogProvidersAccess } from '../catalogProvidersApi'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { creationStepError, stepErrorAfterChange, visibleStepError } from '../creationPolicy'
import { finishWizard, withHomePlace, moveWizard, wizardStepSummary, wizardSteps, validArtistDraft, validTourDraft } from '../concertWizard'
import type { PendingCatalog, WizardState, WizardStep } from '../concertWizard'
import type { Concert, Venue } from '../domain'
import type { Place } from '../places'
import type { CatalogAccess } from './CatalogPicker'
import type { MusicBrainzAccess } from './EntityAutocomplete'
import { validVenueDraft } from '../venueDraft'
import { openRecovery } from '../concertRecovery'
import { ConcertRecoveryContext } from './ConcertRecovery'
import { Dialog } from './Dialog'
import { WizardArtistStep } from './WizardArtistStep'
import { WizardTourStep } from './WizardTourStep'
import { WizardEventStep } from './WizardEventStep'
import { WizardSetlistStep } from './WizardSetlistStep'
import { focusWasLost } from '../focusRescue'
import '../wizard.css'
function OwnedConcertWizard({ owner = '', homePlace, attendedEventIds, venues, initialDate, initialStep, onStepChange, catalog, musicbrainz, providers, busy = false, disabled = false, onSignIn, onReloadCollection, onClose, onSave }: { owner?: string; homePlace?: Place; attendedEventIds?: ReadonlySet<string>; venues: Venue[]; initialDate?: string; initialStep?: WizardStep; onStepChange?: (step: WizardStep) => void; catalog: CatalogAccess; musicbrainz: MusicBrainzAccess; providers?: CatalogProvidersAccess; busy?: boolean; disabled?: boolean; onSignIn?: () => void; onReloadCollection?: () => void; onClose: () => void; onSave: (concert: Concert, venue?: Venue, pendingCatalog?: PendingCatalog) => Promise<void> }) {
  const [recovery] = useState(() => openRecovery(owner, initialDate))
  const [, refreshRecovery] = useState(0)
  const [state, updateState] = useState(() => {
    const restored = withHomePlace(recovery.snapshot.state, homePlace)
    return initialStep && wizardSteps.indexOf(initialStep) < wizardSteps.indexOf(restored.step) ? moveWizard(restored, initialStep) : restored
  })
  useEffect(() => { onStepChange?.(state.step) }, [onStepChange, state.step])
  const setState = (value: typeof state) => { recovery.changeState(value); updateState(value); refreshRecovery(n => n + 1) }
  const [error, setError] = useState(''), [editing, setEditing] = useState(false)
  const continueAction = useRef<(() => WizardState | null) | null>(null)
  const artistEditor = state.step === 'artist' ? recovery.snapshot.fields.artistEditor : null
  const tourEditor = state.step === 'tour' ? recovery.snapshot.fields.tourEditor : null
  const venueEditor = state.step === 'event' ? recovery.snapshot.fields.venueEditor : null
  const canConfirmSelection = state.step === 'artist' && (!!recovery.snapshot.fields.artistDecision || !!artistEditor && validArtistDraft(artistEditor.input)) || state.step === 'tour' && (!!recovery.snapshot.fields.tourDecision || !!tourEditor && validTourDraft(tourEditor.input)) || state.step === 'event' && !state.draft.eventChoicePending && !!venueEditor && validVenueDraft(venueEditor) && !(state.draft.eventId || state.draft.providerEvent)
  const shownError = visibleStepError(error, state, canConfirmSelection, attendedEventIds)
  const reviewBlocked = state.step === 'tour' && !!state.draft.lineupReview?.tour || state.step === 'event' && !!state.draft.lineupReview?.event
  const heading = useRef<HTMLHeadingElement>(null), errorMessage = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (error) errorMessage.current?.focus() }, [error])
  useEffect(() => { heading.current?.focus() }, [state.step])
  const hasSetlist = state.draft.concert.setlist.length > 0
  useEffect(() => {
    if (!hasSetlist) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasSetlist])
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const root = form.current
    if (!root || typeof MutationObserver === 'undefined') return
    let frame = 0
    const observer = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { if (focusWasLost()) heading.current?.focus() }) })
    observer.observe(root, { childList: true, subtree: true })
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  const navigate = (step: WizardStep) => {
    if (busy || reviewBlocked && wizardSteps.indexOf(step) > wizardSteps.indexOf(state.step)) return
    if (wizardSteps.indexOf(step) < wizardSteps.indexOf(state.step)) { setState(moveWizard(state, step)); setError(''); return }
    let next = state
    if (editing) {
      if (!canConfirmSelection || wizardSteps.indexOf(step) <= wizardSteps.indexOf(state.step) || !continueAction.current) return
      const confirmed = continueAction.current()
      if (!confirmed) return
      next = confirmed
    }
    try { const issue = wizardSteps.indexOf(step) > wizardSteps.indexOf(next.step) ? creationStepError(next, next.step, attendedEventIds) : null; if (issue) throw new Error(issue); setState(moveWizard(next, step)); setError('') } catch (failure) { if (next !== state) setState(next); setError(failure instanceof Error ? failure.message : 'Check the draft.'); errorMessage.current?.focus() }
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || disabled || editing || state.step !== 'setlist') return
    try { for (const step of wizardSteps) { const issue = creationStepError(state, step, attendedEventIds); if (issue) throw new Error(issue) } const result = finishWizard(state); await onSave(result.concert, result.venue, result.pendingCatalog); if (!recovery.clear()) window.alert(recovery.notice) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Check the draft fields.') }
  }
  const changeState = (next: WizardState) => { setError(stepErrorAfterChange(error, state, next, attendedEventIds)); setState(next) }
  const discard = () => { if (busy || hasSetlist && !window.confirm('Discard this concert and its setlist?')) return; if (recovery.clear()) onClose(); else { setError(recovery.notice); refreshRecovery(n => n + 1) } }
  const Step = { artist: WizardArtistStep, tour: WizardTourStep, event: WizardEventStep, setlist: WizardSetlistStep }[state.step]
  const index = wizardSteps.indexOf(state.step)
  return <ConcertRecoveryContext.Provider value={{ controller: recovery, changed: () => refreshRecovery(n => n + 1) }}><Dialog title="Add a concert" drawer onClose={() => { if (!busy) onClose() }}><form ref={form} className="concert-form concert-creation" noValidate onSubmit={submit}><InteractionFieldset disabled={busy} style={{ display: 'contents' }}><div className="form-body">{!(recovery.restored && recovery.notice.startsWith('Your concert draft was restored')) && <p role="status" className="hint">{recovery.notice || 'Draft kept on this device when you close.'}</p>}<ol className="wizard-steps" aria-label="Steps">{wizardSteps.map((step, n) => { const label = step[0].toUpperCase() + step.slice(1), summary = n < index ? wizardStepSummary(state, step, venues) : []; return <li key={step}><Button type="button" aria-current={step === state.step ? 'step' : undefined} aria-label={n < index ? `${label}${summary.length ? `: ${summary.join(', ')}` : ''}, completed` : undefined} isDisabled={editing || n > index || busy} onPress={() => navigate(step)}><span className="step-number" aria-hidden="true">{n < index ? '✓' : n + 1}</span>{summary.length ? <span className="step-summary">{summary.map(line => <span key={line} className="step-label" title={line}>{line}</span>)}</span> : <span className="step-label">{label}</span>}</Button></li> })}</ol><h3 ref={heading} tabIndex={-1}>{{ artist: 'Who are you seeing?', tour: 'Part of a tour?', event: 'Which concert?', setlist: 'Your setlist' }[state.step]}</h3><Step attendedEventIds={attendedEventIds} continueAction={continueAction} state={state} onChange={changeState} onEditingChange={setEditing} catalog={catalog} musicbrainz={musicbrainz} providers={providers} venues={venues} />{shownError && <p ref={errorMessage} tabIndex={-1} role="alert" className="form-error">{shownError}</p>}</div><div className="form-footer">{index > 0 ? <Button type="button" className="button secondary" onPress={() => navigate(wizardSteps[index - 1])}>Back</Button> : <Button type="button" className="button secondary" onPress={discard}>Discard</Button>}{index < 3 ? <Button key="continue" type="button" className="button primary" isDisabled={reviewBlocked || editing && !canConfirmSelection} onPress={() => navigate(wizardSteps[index + 1])}>Continue</Button> : <Button key="save" type="submit" className="button primary" isDisabled={disabled || editing}>Save concert</Button>}{onReloadCollection && <Button type="button" className="button secondary" onPress={() => { setError(''); onReloadCollection() }}>Reload collection</Button>}{onSignIn && <Button type="button" onPress={onSignIn}>Sign in again</Button>}</div></InteractionFieldset></form></Dialog></ConcertRecoveryContext.Provider>
}

export function ConcertWizard(props: Parameters<typeof OwnedConcertWizard>[0]) {
  return <OwnedConcertWizard key={props.owner} {...props} />
}
