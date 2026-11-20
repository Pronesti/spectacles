import { useLayoutEffect } from 'react'

let lastFocused: Element | null = null
if (typeof document !== 'undefined') document.addEventListener('focusin', event => { lastFocused = event.target instanceof Element ? event.target : null }, true)

export function isFocusLost(active: Element | null, previous: Element | null, body: Element | null): boolean {
  return (!active || active === body) && !!previous && !previous.isConnected
}

export function focusWasLost(): boolean {
  return typeof document !== 'undefined' && isFocusLost(document.activeElement, lastFocused, document.body)
}

export function useRescueFocus(target: () => HTMLElement | null | undefined) {
  useLayoutEffect(() => { if (focusWasLost()) target()?.focus() })
}
