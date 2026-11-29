import { useEffect, useRef, useState } from 'react'
import type { BankQuestion } from '../services/tournament-api'

export type BankDraft = { title: string; subject: string; questions: BankQuestion[]; requiresLogin: boolean; visibility?: 'private' | 'public'; selected: string }
type Recovery = { version: 1; baseRevision: number; savedAt: number; writer: string; data: BankDraft }
const MAX_BYTES = 3_000_000
const MAX_AGE = 14 * 86400_000
export const bankDraftKey = (owner: string, bank: string) => `utiplay.bank-recovery.v1.${encodeURIComponent(owner)}:${encodeURIComponent(bank)}`
const shortText = (value: unknown, max: number) => typeof value === 'string' && value.length <= max

export function readBankRecovery(raw: string | null, now = Date.now()): Recovery | null {
  if (!raw || raw.length > MAX_BYTES) return null
  try {
    const r = JSON.parse(raw), d = r.data
    if (r.version !== 1 || !Number.isInteger(r.baseRevision) || r.baseRevision < 0 || !Number.isFinite(r.savedAt) || r.savedAt > now + 60_000 || now - r.savedAt > MAX_AGE || !shortText(r.writer, 100)) return null
    if (!d || !shortText(d.title, 120) || !shortText(d.subject, 64) || !shortText(d.selected, 100) || typeof d.requiresLogin !== 'boolean' || (d.visibility !== undefined && d.visibility !== 'private' && d.visibility !== 'public') || !Array.isArray(d.questions) || d.questions.length > 500) return null
    if (!d.questions.every((q: BankQuestion) => q && shortText(q.id, 100) && ['multiple-choice', 'true-false'].includes(q.type) && shortText(q.prompt, 500) && Array.isArray(q.options) && q.options.length <= 4 && q.options.every(v => shortText(v, 200)) && Number.isInteger(q.answer) && Number.isFinite(q.seconds) && shortText(q.topic, 64) && ['easy', 'medium', 'hard'].includes(q.difficulty) && (q.image_id == null || shortText(q.image_id, 26)) && (q.image_alt == null || shortText(q.image_alt, 160)) && (q.explanation == null || shortText(q.explanation, 1000)))) return null
    if (new Set(d.questions.map((q: BankQuestion) => q.id)).size !== d.questions.length) return null
    return r as Recovery
  } catch { return null }
}

export function useBankRecovery(key: string, data: BankDraft, revision: number, dirty: boolean) {
  const writer = useRef(crypto.randomUUID())
  const accepted = useRef<Recovery | null>(null)
  const [pending, setPending] = useState<Recovery | null>(() => { try { return readBankRecovery(localStorage.getItem(key)) } catch { return null } })
  const [status, setStatus] = useState('')
  const latest = useRef({ data, revision, dirty, blocked: !!pending })
  latest.current = { data, revision, dirty, blocked: !!pending }
  const serialized = JSON.stringify(data)
  const write = useRef(() => {})
  write.current = () => {
    const current = latest.current
    if (!current.dirty || current.blocked) return
    try {
      const value = JSON.stringify({ version: 1, baseRevision: current.revision, savedAt: Date.now(), writer: writer.current, data: current.data } satisfies Recovery)
      if (value.length > MAX_BYTES) throw new Error('draft-too-large')
      localStorage.setItem(key, value)
      setStatus('Salinan pemulihan tersimpan di perangkat ini')
    } catch { setStatus('Salinan perangkat gagal disimpan. Biarkan editor terbuka dan simpan ke akun saat soal lengkap.') }
  }
  useEffect(() => {
    if (!dirty || pending) return
    setStatus('Menyiapkan salinan pemulihan…')
    const timer = setTimeout(() => write.current(), 600)
    return () => clearTimeout(timer)
  }, [serialized, dirty, pending])
  useEffect(() => {
    const flush = () => write.current()
    const visibility = () => { if (document.hidden) flush() }
    const otherTab = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return
      const incoming = readBankRecovery(event.newValue)
      if (incoming && incoming.writer !== writer.current) { latest.current.blocked = true; setPending(incoming); setStatus('Salinan dari tab lain ditemukan. Pilih salinan yang ingin dipakai.') }
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('storage', otherTab)
    return () => { flush(); window.removeEventListener('pagehide', flush); window.removeEventListener('beforeunload', flush); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('storage', otherTab) }
  }, [key])
  const resolve = () => { accepted.current = pending; setPending(null); setStatus(''); latest.current.blocked = false }
  const clear = () => {
    try {
      const stored = readBankRecovery(localStorage.getItem(key))
      if (!stored || stored.writer === writer.current || stored.writer === pending?.writer || stored.writer === accepted.current?.writer && stored.savedAt === accepted.current.savedAt) localStorage.removeItem(key)
    } catch { /* Server saves remain available when storage is blocked. */ }
    latest.current.dirty = false
    setStatus('')
  }
  return { pending, status, resolve, clear }
}
