import { useContext } from 'react'
import type { ComponentProps } from 'react'

import { InteractionDisabledContext } from './InteractionDisabledContext'
export function InteractionFieldset({ disabled, children, ...props }: ComponentProps<'fieldset'>) {
  const inherited = useContext(InteractionDisabledContext)
  const blocked = inherited || Boolean(disabled)
  return <InteractionDisabledContext.Provider value={blocked}><fieldset disabled={blocked} role="presentation" {...props}>{children}</fieldset></InteractionDisabledContext.Provider>
}
