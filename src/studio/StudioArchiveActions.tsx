import { useState } from 'react'
import { useUi } from '../ui/UiContext'

type Props = {
  title: string
  archived: boolean
  canDelete?: boolean
  archiveMessage?: string
  deleteMessage: string
  onArchive: (archived: boolean) => Promise<unknown>
  onDelete: () => Promise<unknown>
  onChanged?: () => void
  disabled?: boolean
}

export function StudioArchiveActions({ title, archived, canDelete = true, archiveMessage, deleteMessage, onArchive, onDelete, onChanged, disabled }: Props) {
  const { confirm } = useUi()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action: 'archive' | 'restore' | 'delete') => {
    if (busy || disabled) return
    setBusy(true)
    setError('')
    try {
      if (action === 'delete') {
        if (!canDelete) return
        if (!await confirm({ title: 'Hapus permanen?', message: `“${title}” ${deleteMessage}`, confirmLabel: 'Hapus permanen', danger: true })) return
        await onDelete()
      } else {
        if (action === 'archive' && archiveMessage && !await confirm({ title: 'Arsipkan?', message: `“${title}” ${archiveMessage}`, confirmLabel: 'Arsipkan' })) return
        await onArchive(action === 'archive')
      }
      onChanged?.()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Tindakan belum berhasil. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="studio-archive-actions">
    <button type="button" className="studio-button" disabled={disabled || busy} onClick={() => { void run(archived ? 'restore' : 'archive') }}>{archived ? 'Pulihkan' : 'Arsipkan'}</button>
    {archived && canDelete && <button type="button" className="studio-button studio-button-danger" disabled={disabled || busy} onClick={() => { void run('delete') }}>Hapus permanen</button>}
    {error && <p className="studio-error" role="alert">{error}</p>}
  </div>
}
