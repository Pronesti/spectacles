import type { WizardState, WizardStep } from './concertWizard.ts'
export function creationStepError(state: WizardState, step: WizardStep, attendedEventIds: ReadonlySet<string> = new Set()): string | null {
  if (step === 'artist' && state.draft.artists.length !== 1) return 'Choose one Artist to continue. Existing draft choices are kept until you decide.'
  if (step === 'tour' && state.draft.tours.length > 1) return 'Choose at most one Tour, or remove the Tours to skip this step.'
  if (step === 'event') {
    if (state.draft.eventChoicePending) return 'Choose an Event or create one manually to continue.'
    if (state.draft.eventId && attendedEventIds.has(state.draft.eventId)) return 'This concert is already in your collection. Choose another concert, or open it from your collection to edit it.'
    if (state.draft.artists.length !== 1 || state.draft.tours.length > 1) return 'This Event has several Artists or Tours. Go back and explicitly choose one Artist and at most one Tour for a new Event.'
    if (!state.draft.concert.venueId) return 'Choose or create one Venue for this concert.'
  }
  return null
}
export function stepErrorAfterChange(error: string, before: WizardState, after: WizardState, attendedEventIds: ReadonlySet<string> = new Set()): string {
  if (!error || error !== creationStepError(before, before.step, attendedEventIds)) return error
  return creationStepError(after, after.step, attendedEventIds) ?? ''
}
export function visibleStepError(error: string, state: WizardState, hasConfirmableSelection: boolean, attendedEventIds: ReadonlySet<string> = new Set()): string {
  return hasConfirmableSelection && error === creationStepError(state, state.step, attendedEventIds) ? '' : error
}
