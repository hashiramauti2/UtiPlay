import { createContext, useContext } from 'react'

export type ConfirmOptions = { title: string; message: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }
export type UiActions = {
  confirm: (options: ConfirmOptions) => Promise<boolean>
  requestNavigation: (action: () => void | Promise<void>) => Promise<void>
  leavePage: (url: string, replace?: boolean) => void
  setDirty: (id: string, dirty: boolean) => void
}
export const UiContext = createContext<UiActions | null>(null)
export function useUi() {
  const value = useContext(UiContext)
  if (!value) throw new Error('UiProvider diperlukan.')
  return value
}
