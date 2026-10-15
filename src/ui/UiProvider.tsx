import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { UiContext, type ConfirmOptions } from './UiContext'
import { Icon } from './Icon'

export function UiProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const dirty = useRef(new Set<string>())
  const approvedUnload = useRef(false)

  const confirm = useCallback((options: ConfirmOptions) => {
    if (resolver.current) return Promise.resolve(false)
    return new Promise<boolean>((resolve) => { resolver.current = resolve; setPending(options) })
  }, [])
  const finish = useCallback((value: boolean) => {
    const resolve = resolver.current
    resolver.current = null
    dialog.current?.close()
    setPending(null)
    resolve?.(value)
  }, [])
  const requestNavigation = useCallback(async (action: () => void | Promise<void>) => {
    if (dirty.current.size && !await confirm({
      title: 'Perubahan belum disimpan',
      message: 'Perubahan di editor akan hilang jika kamu meninggalkan halaman ini. Simpan dahulu atau pilih buang perubahan untuk melanjutkan.',
      confirmLabel: 'Buang perubahan', cancelLabel: 'Tetap mengedit', danger: true,
    })) return
    await action()
  }, [confirm])
  const leavePage = useCallback((url: string, replace = false) => {
    approvedUnload.current = true
    if (replace) window.location.replace(url)
    else window.location.assign(url)
  }, [])
  const setDirty = useCallback((id: string, value: boolean) => {
    if (value) dirty.current.add(id)
    else dirty.current.delete(id)
  }, [])

  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal()
  }, [pending])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!approvedUnload.current && dirty.current.size) { event.preventDefault(); event.returnValue = '' }
      approvedUnload.current = false
    }
    const followLink = (event: MouseEvent) => {
      if (!dirty.current.size || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const destination = new URL(link.href)
      if (destination.href === window.location.href) return
      event.preventDefault()
      event.stopPropagation()
      void requestNavigation(() => leavePage(destination.href))
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', followLink, true)
    return () => { window.removeEventListener('beforeunload', warn); document.removeEventListener('click', followLink, true) }
  }, [requestNavigation, leavePage])

  const actions = useMemo(() => ({ confirm, requestNavigation, leavePage, setDirty }), [confirm, requestNavigation, leavePage, setDirty])
  return <UiContext.Provider value={actions}>
    {children}
    <dialog ref={dialog} className="ui-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message" onCancel={(event) => { event.preventDefault(); finish(false) }} onClick={(event) => { if (event.target === event.currentTarget) finish(false) }}>
      {pending && <div className="ui-dialog-content">
        <span className="ui-dialog-icon"><Icon name={pending.danger ? 'alert' : 'studio'} /></span>
        <h2 id="confirm-title">{pending.title}</h2>
        <p id="confirm-message">{pending.message}</p>
        <div className="ui-dialog-actions">
          <button type="button" className="ui-button" autoFocus onClick={() => finish(false)}>{pending.cancelLabel || 'Batal'}</button>
          <button type="button" className={`ui-button ${pending.danger ? 'ui-button-danger' : 'ui-button-primary'}`} onClick={() => finish(true)}>{pending.confirmLabel || 'Lanjutkan'}</button>
        </div>
      </div>}
    </dialog>
  </UiContext.Provider>
}
