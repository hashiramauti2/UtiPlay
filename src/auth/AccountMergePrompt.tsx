import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { playApi, type AccountMergeCount, type AccountMergePreview } from '../services/play-api'
import { Icon } from '../ui/Icon'
import './account-merge.css'

const PROVIDER_LABEL: Record<string, string> = { utiverse: 'Utiverse', google: 'Google' }

function providerLabel(provider: string): string {
  return PROVIDER_LABEL[provider] ?? provider
}

function CountList({ items, empty }: { items: AccountMergeCount[]; empty: string }) {
  if (!items.length) return <p className="account-merge-empty">{empty}</p>

  return <ul className="account-merge-counts">{items.map(item => <li key={item.key}>
    <span>{item.label}</span><strong>{item.count}</strong>
  </li>)}</ul>
}

export function AccountMergePrompt() {
  const [preview, setPreview] = useState<AccountMergePreview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).get('merge') === 'preview')
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    void playApi.mergePreview()
      .then(value => { if (active) setPreview(value) })
      .catch((reason: unknown) => {
        if (!active) return
        setError(reason instanceof Error ? reason.message : 'Permintaan penggabungan akun tidak ditemukan. Mulai lagi dari menu akun.')
      })
    return () => { active = false }
  }, [open])

  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [open])

  function clearQuery() {
    const params = new URLSearchParams(window.location.search)
    params.delete('merge')
    const query = params.toString()
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
  }

  async function cancel() {
    if (busy) return
    setBusy(true)
    try {
      await playApi.mergeCancel()
    } catch {
      // The pending merge expires on its own; closing the dialog is enough.
    } finally {
      clearQuery()
      setOpen(false)
      setBusy(false)
    }
  }

  async function confirm() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await playApi.mergeConfirm()
      clearQuery()
      window.location.reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Akun belum berhasil digabungkan. Coba lagi.')
      setBusy(false)
    }
  }

  if (!open) return null

  return createPortal(<dialog ref={dialog} className="account-merge-dialog" aria-labelledby="account-merge-title" aria-describedby="account-merge-description"
    onCancel={event => { event.preventDefault(); void cancel() }} onClick={event => { if (event.target === event.currentTarget) void cancel() }}>
    <div className="account-merge-content">
      <button type="button" className="account-merge-close" aria-label="Tutup penggabungan akun" onClick={() => void cancel()} disabled={busy}><Icon name="close" /></button>
      <span className="account-merge-kicker"><Icon name="users" />Penggabungan akun</span>
      <h2 id="account-merge-title">Gabungkan akun lama ke akun sekolahmu?</h2>

      {error && <p className="account-merge-error" role="alert">{error}</p>}

      {!preview && !error && <p className="account-merge-loading" role="status"><span className="ui-spinner" aria-hidden="true" />Memeriksa data yang akan dipindahkan…</p>}

      {preview && <>
        <p id="account-merge-description" className="account-merge-lead">
          Akun <strong>{preview.target.name}</strong> tetap menjadi akun utama. Nama, NISN, kelas, dan data sekolahmu tidak berubah.
        </p>

        <div className="account-merge-accounts">
          <div className="account-merge-account is-canonical">
            <span className="account-merge-tag">Akun utama</span>
            <strong>{preview.target.name}</strong>
            <small>{preview.target.class_name ? `Kelas ${preview.target.class_name}` : 'Akun UtiClass'}{preview.target.email ? ` · ${preview.target.email}` : ''}</small>
          </div>
          <Icon name="arrowRight" />
          <div className="account-merge-account">
            <span className="account-merge-tag">Akun lama</span>
            <strong>{preview.source.name}</strong>
            <small>{preview.source.providers.map(providerLabel).join(' + ') || 'Akun luar'}{preview.source.email ? ` · ${preview.source.email}` : ''}</small>
          </div>
        </div>

        <section className="account-merge-section">
          <h3>Data yang dipindahkan</h3>
          <CountList items={preview.counts} empty="Tidak ada data baru yang perlu dipindahkan." />
        </section>

        {preview.conflicts.length > 0 && <section className="account-merge-section account-merge-conflicts">
          <h3><Icon name="alert" />Data yang dilewati</h3>
          <p>Data berikut sudah ada di akun utama dengan penanda yang sama. Data akun utama dipertahankan dan salinan dari akun lama tidak ditimpa.</p>
          <CountList items={preview.conflicts} empty="" />
        </section>}

        <p className="account-merge-note"><Icon name="shield" />Akun lama tidak dihapus. Setelah digabungkan, akun itu tidak bisa dipakai masuk dan tersimpan sebagai arsip.</p>
      </>}

      <div className="account-merge-actions">
        <button type="button" className="ui-button ui-button-primary" disabled={!preview || busy} onClick={() => void confirm()}>
          <Icon name="users" />{busy ? 'Menggabungkan…' : 'Gabungkan akun'}
        </button>
        <button type="button" className="ui-button" disabled={busy} onClick={() => void cancel()}>Batal</button>
      </div>
    </div>
  </dialog>, document.body)
}
