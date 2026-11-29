import { useCallback, useEffect, useState } from 'react'
import {
  mysteryBoardApi,
  mysteryBoardError,
  type MysteryBoardBank,
  type MysteryBoardMatchSummary,
  type MysteryBoardSnapshot,
} from '../../services/mystery-board-api'
import { MysteryBoardReportModal } from './MysteryBoardReportModal'
import { MysteryBoardSessionForm } from './MysteryBoardSessionForm'

const STATUS_LABEL: Record<string, string> = {
  ready: 'Siap dimainkan',
  active: 'Berjalan',
  paused: 'Dijeda',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
}

type Props = {
  isTeacher: boolean
  userName: string
  preselectedBankId?: string | null
  initialMatchId?: string | null
  onOpenMatch: (snapshot: MysteryBoardSnapshot) => void
  onSwitchToDemo: () => void
}

export function MysteryBoardHub({
  isTeacher,
  userName,
  preselectedBankId,
  initialMatchId,
  onOpenMatch,
  onSwitchToDemo,
}: Props) {
  const [matches, setMatches] = useState<MysteryBoardMatchSummary[]>([])
  const [banks, setBanks] = useState<MysteryBoardBank[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'active' | 'finished'>('all')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>(() =>
    preselectedBankId ? 'create' : 'closed',
  )
  const [editingMatch, setEditingMatch] = useState<MysteryBoardSnapshot | null>(null)
  const [reportMatchId, setReportMatchId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [matchRows, bankRows] = await Promise.all([
        mysteryBoardApi.matches({ status: statusFilter, q: search }),
        mysteryBoardApi.banks(),
      ])
      setMatches(matchRows)
      setBanks(bankRows)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  useEffect(() => {
    if (!initialMatchId) return
    mysteryBoardApi
      .get(initialMatchId)
      .then((snap) => onOpenMatch(snap))
      .catch((err) => setError(mysteryBoardError(err)))
  }, [initialMatchId, onOpenMatch])

  const openOrPlay = async (summary: MysteryBoardMatchSummary) => {
    setBusyId(summary.id)
    setError('')
    try {
      let snap = await mysteryBoardApi.get(summary.id)
      if (snap.status === 'ready') {
        snap = await mysteryBoardApi.command(snap.id, {
          command_id: crypto.randomUUID(),
          sequence: snap.sequence,
          action: 'start',
        })
      }
      onOpenMatch(snap)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const openEdit = async (summary: MysteryBoardMatchSummary) => {
    setBusyId(summary.id)
    setError('')
    try {
      const snap = await mysteryBoardApi.get(summary.id)
      setEditingMatch(snap)
      setFormMode('edit')
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const handleDuplicate = async (summary: MysteryBoardMatchSummary) => {
    setBusyId(summary.id)
    setError('')
    setNotice('')
    try {
      const copy = await mysteryBoardApi.duplicate(summary.id)
      setNotice(`Sesi "${copy.title}" dibuat sebagai salinan siap main.`)
      await refreshData()
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const handleReset = async (summary: MysteryBoardMatchSummary) => {
    setBusyId(summary.id)
    setError('')
    setNotice('')
    try {
      const fresh = await mysteryBoardApi.reset(summary.id)
      setNotice(`Permainan "${fresh.title}" direset. Skor & giliran dikosongkan; soal dan tim tetap terjaga.`)
      await refreshData()
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (summary: MysteryBoardMatchSummary) => {
    if (!window.confirm(`Hapus sesi "${summary.title}"? Riwayat permainan ini akan ikut terhapus.`)) return
    setBusyId(summary.id)
    setError('')
    setNotice('')
    try {
      await mysteryBoardApi.remove(summary.id)
      setNotice(`Sesi "${summary.title}" dihapus.`)
      await refreshData()
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  let content
  if (formMode !== 'closed') {
    content =
      loading && preselectedBankId && banks.length === 0 && formMode === 'create' ? (
        <section className="pk-hub-shell" aria-label="Menyiapkan formulir Mystery Board">
          <p className="pk-hub-empty">Menyiapkan Bank Soal terpilih...</p>
        </section>
      ) : (
        <section className="pk-hub-shell">
          <MysteryBoardSessionForm
            isTeacher={isTeacher}
            banks={banks}
            loadingBanks={loading}
            initialMatch={formMode === 'edit' ? editingMatch : null}
            preselectedBankId={preselectedBankId}
            onCancel={() => {
              setFormMode('closed')
              setEditingMatch(null)
            }}
            onSaved={(saved) => {
              setFormMode('closed')
              setEditingMatch(null)
              setNotice(`Sesi "${saved.title}" tersimpan. Klik Mainkan untuk membuka papan di proyektor.`)
              void refreshData()
            }}
          />
        </section>
      )
  } else {
    content = (
      <section className="pk-hub-shell" aria-label="Daftar sesi Mystery Board">
        <div className="pk-hub-navrow">
          <a className="pk-btn pk-btn-outline" href="/?game=classroom-action">
            ← Classroom Action
          </a>
          <a className="pk-btn pk-btn-outline" href="/">
            Beranda UtiPlay
          </a>
        </div>
        <header className="pk-hub-header">
          <div>
            <p className="pk-hub-eyebrow">
              {isTeacher ? 'Mode Guru UtiClass' : 'Mode Member Utiverse'} · {userName}
            </p>
            <h1>Mystery Board</h1>
            <p className="pk-hub-desc">
              {isTeacher
                ? 'Pilih Bank Soal terbit atau paket bawaan, atur tim dari Direktori Kelas Utiverse, lalu jalankan papan di satu layar proyektor.'
                : 'Buat dan mainkan sesi dengan Bank Soal publik atau paket bawaan, lalu atur nama kelompok dan anggota secara manual.'}
            </p>
          </div>
          <div className="pk-hub-top-actions">
            <button type="button" className="pk-btn pk-btn-outline" onClick={onSwitchToDemo}>
              Demo Cepat (Tanpa Simpan)
            </button>
            {isTeacher && (
              <a className="pk-btn pk-btn-soft" href="/?view=studio&game=question-bank">
                Kelola Bank Soal
              </a>
            )}
            <button
              type="button"
              className="pk-btn pk-btn-lime"
              onClick={() => {
                setEditingMatch(null)
                setFormMode('create')
              }}
            >
              + Buat Permainan
            </button>
          </div>
        </header>

        <div className="pk-hub-toolbar">
          <div className="pk-hub-tabs" role="tablist" aria-label="Filter status sesi">
            {([
              ['all', 'Semua'],
              ['ready', 'Siap dimainkan'],
              ['active', 'Berjalan'],
              ['finished', 'Selesai'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={statusFilter === key}
                className={`pk-chip-btn ${statusFilter === key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="pk-hub-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama sesi atau kelas..."
            aria-label="Cari sesi Mystery Board"
          />
        </div>

        {notice && (
          <div className="pk-hub-notice" role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className="pk-form-alert" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className="pk-hub-empty">Memuat daftar sesi tersimpan...</p>
        ) : matches.length === 0 ? (
          <div className="pk-hub-empty-card">
            <h2>Belum ada sesi tersimpan</h2>
            <p>
              Klik <strong>+ Buat Permainan</strong> untuk menyiapkan papan 2 babak dari{' '}
              {isTeacher ? 'Bank Soal terbit Anda, Bank Publik, atau Paket Bawaan' : 'Bank Soal Publik atau Paket Bawaan'}.
            </p>
            <button
              type="button"
              className="pk-btn pk-btn-lime"
              onClick={() => {
                setEditingMatch(null)
                setFormMode('create')
              }}
            >
              + Buat Permainan Pertama
            </button>
          </div>
        ) : (
          <div className="pk-hub-grid">
            {matches.map((item) => {
              const pct = item.total_tiles > 0 ? Math.min(100, Math.round((item.turns_played / item.total_tiles) * 100)) : 0
              const isBusy = busyId === item.id
              return (
                <article key={item.id} className="pk-session-card">
                  <div className="pk-session-card-head">
                    <div>
                      <h3>{item.title}</h3>
                      <p className="pk-session-meta">
                        {item.bank ? `${item.bank.subject} · ${item.bank.title}` : 'Paket Bawaan Mystery Board'}
                        {item.class_name ? ` · ${item.class_name}` : ''}
                      </p>
                    </div>
                    <span className={`pk-status-pill is-${item.status}`}>
                      {STATUS_LABEL[item.status] ?? item.status}
                    </span>
                  </div>

                  <div className="pk-session-progress">
                    <div className="pk-session-progress-labels">
                      <span>
                        {item.status === 'ready' ? 'Belum mulai' : `Babak ${Math.min(2, item.round)}`}
                      </span>
                      <span>
                        {item.turns_played}/{item.total_tiles} giliran
                      </span>
                    </div>
                    <div className="pk-session-progress-bar">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="pk-session-stats">
                    <span>{item.team_count} kelompok</span>
                    <span>{item.total_tiles} petak total</span>
                    {item.winner_names.length > 0 && (
                      <span className="pk-session-winner">Juara: {item.winner_names.join(', ')}</span>
                    )}
                  </div>

                  <footer className="pk-session-actions">
                    <button
                      type="button"
                      className={`pk-btn ${item.status === 'ready' ? 'pk-btn-lime' : 'pk-btn-soft'}`}
                      disabled={isBusy}
                      onClick={() => void openOrPlay(item)}
                    >
                      {item.status === 'ready' ? 'Mainkan' : item.status === 'finished' ? 'Buka Papan' : 'Lanjutkan'}
                    </button>

                    {item.status === 'ready' && (
                      <button type="button" className="pk-btn pk-btn-outline" disabled={isBusy} onClick={() => void openEdit(item)}>
                        Edit
                      </button>
                    )}

                    {(item.status === 'finished' || item.turns_played > 0) && (
                      <button
                        type="button"
                        className="pk-btn pk-btn-outline"
                        disabled={isBusy}
                        onClick={() => setReportMatchId(item.id)}
                      >
                        Hasil
                      </button>
                    )}

                    <button type="button" className="pk-btn pk-btn-outline" disabled={isBusy} onClick={() => void handleDuplicate(item)}>
                      Duplikat
                    </button>

                    {item.status !== 'ready' && (
                      <button type="button" className="pk-btn pk-btn-outline" disabled={isBusy} onClick={() => void handleReset(item)}>
                        Reset
                      </button>
                    )}

                    <button
                      type="button"
                      className="pk-btn pk-btn-outline pk-btn-danger-ghost"
                      disabled={isBusy}
                      aria-label={`Hapus ${item.title}`}
                      onClick={() => void handleDelete(item)}
                    >
                      Hapus
                    </button>
                  </footer>
                </article>
              )
            })}
          </div>
        )}

        {reportMatchId && <MysteryBoardReportModal matchId={reportMatchId} onClose={() => setReportMatchId(null)} />}
      </section>
    )
  }

  return <div className="pk-stage arcade-scrollbar">{content}</div>
}
