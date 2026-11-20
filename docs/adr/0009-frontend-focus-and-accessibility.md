# 0009. Frontend focus management and accessible naming

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Context

The concert wizard and catalog pickers replace controls as the viewer works: picking a search result removes the search, confirming an entry removes its form. Without care, focus falls back to `<body>` and screen reader users lose their place.

## Decision

- Focus counts as lost only when the last focused element left the document and focus fell back to the body. A click on blank space keeps the last focused element connected, so it never counts (`focusRescue.ts`).
- After each render, focus moves to the replacement control only when the control that had it was just removed. It never takes focus from a control that still exists. Wizard steps move focus to what replaced a removed control, and anything they do not cover returns to the step heading.
- A selection replaces the search that produced it, so it takes focus on mount when that search's input had focus.
- Closing a dialog returns focus to the control that opened it, when it still exists and nothing else took focus.
- Search inputs keep Escape from clearing the query.
- Dropdowns stay inside a native modal's top layer when used in a drawer; the development feedback toolbar stays inside the modal's focus boundary.
- The concert creation drawer fills the space below its header, so its footer stays put when inline results collapse mid-click.
- Accessible names: result rows are named by their label and described by their detail, and the list takes its name from the combobox label. Lookups take a `subject` ("song", "performer") so two lookups on one form have distinct button names. Empty-state headings sit one level below the containing section. Calendar keys and partial dates are spoken as words ("Sunday, November 1, 2026"), not digit by digit. Unlabelled lock wrappers are presentational, and composite collection items get the disabled state a native fieldset gives buttons and inputs.
- React Aria's preview Toast API is used only through `NotificationToast`. The app owns replacement, the five-second status timeout and the persistent Undo transaction.

## Consequences

- Workarounds around React Aria are tracked as issues, not endorsed here: inline combobox ([#9](https://github.com/Pronesti/spectacles/issues/9)), account menu dismissal ([#10](https://github.com/Pronesti/spectacles/issues/10)), dialog focus timing ([#3](https://github.com/Pronesti/spectacles/issues/3)), Button slot context ([#2](https://github.com/Pronesti/spectacles/issues/2)), source result markup ([#8](https://github.com/Pronesti/spectacles/issues/8)), and suppressed hook lint rules ([#4](https://github.com/Pronesti/spectacles/issues/4)).

## Recorded from

`frontend/src/focusRescue.ts`, `components/ConcertWizard.tsx`, `WizardSetlistStep.tsx`, `CreationSelection.tsx`, `Dialog.tsx`, `App.tsx`, `SelectField.tsx`, `DevAgentation.tsx`, `CreationSearchCombobox.tsx`, `EntityAutocomplete.tsx`, `ConcertList.tsx`, `CalendarView.tsx`, `InteractionFieldset.tsx`, `NotificationToast.tsx`, `domain.ts`, `wizard.css` at `ea27e0f`.
