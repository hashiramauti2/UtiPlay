import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  mysteryBoardApi,
  mysteryBoardError,
  type MysteryBoardBank,
  type MysteryBoardMatchSummary,
  type MysteryBoardPreset,
  type MysteryBoardSnapshot,
} from '../../services/mystery-board-api'
import { Icon } from '../../ui/Icon'
import { computeBombCount } from './engine'
import { MysteryBoardCover, type MysteryBoardCoverTeam } from './MysteryBoardCover'
import { MysteryBoardReportModal } from './MysteryBoardReportModal'
import { MysteryBoardSessionForm } from './MysteryBoardSessionForm'

const FEATURED_STORAGE_KEY = 'utiplay.mystery-board.featured-match-id'

const STATUS_LABEL: Record<string, string> = {
  ready: 'Siap dimainkan',
  active: 'Berjalan',
  paused: 'Dijeda',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
}

export type DemoCoverPreview = {
  teams: Array<{ name: string; players: string[] }>
  size: number
  risk: 'easy' | 'medium'
  rounds: 1 | 2
  preferHardBombs: boolean
  bomb1Count: number
  bomb2Count: number
}

type Props = {
  isTeacher: boolean
  userName: string
  preselectedBankId?: string | null
  initialPresetId?: string | null
  initialMatchId?: string | null
  demoPreview: DemoCoverPreview
  onOpenMatch: (snapshot: MysteryBoardSnapshot, options?: { countdown?: boolean }) => void
  onStartDemo: () => void
  onOpenDemoSetup: () => void
  topTools: ReactNode
}

function readStoredFeaturedId(): string | null {
  try {
    return sessionStorage.getItem(FEATURED_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredFeaturedId(id: string | null) {
  try {
    if (id) sessionStorage.setItem(FEATURED_STORAGE_KEY, id)
    else sessionStorage.removeItem(FEATURED_STORAGE_KEY)
  } catch {
    // Storage may be blocked in sandboxed browsers.
  }
}

function snapshotToSummary(snapshot: MysteryBoardSnapshot): MysteryBoardMatchSummary {
  const totalTiles = snapshot.config.team_count * snapshot.config.tiles_per_team * snapshot.config.rounds
  const winners = snapshot.standings.filter((s) => s.rank === 1).map((s) => s.team.name)
  return {
    id: snapshot.id,
    title: snapshot.title,
    class_name: snapshot.class_name,
    source_type: snapshot.source_type,
    bank: snapshot.bank,
    status: snapshot.status,
    phase: snapshot.phase,
    round: snapshot.round,
    rounds: snapshot.config.rounds,
    risk: snapshot.config.risk,
    sequence: snapshot.sequence,
    team_count: snapshot.config.team_count,
    total_tiles: totalTiles,
    turns_played: snapshot.history.length,
    winner_names: snapshot.status === 'finished' ? winners : [],
    tie_resolution: snapshot.tie_resolution,
    created_at: null,
    updated_at: null,
    started_at: snapshot.started_at,
    finished_at: snapshot.finished_at,
  }
}

function describeFeaturedSession(
  summary: MysteryBoardMatchSummary,
  snapshot: MysteryBoardSnapshot | null,
): string {
  const sourceLabel = summary.bank
    ? summary.bank.title
    : 'Paket Bawaan Mystery Board'
  if (snapshot) {
    if (snapshot.status === 'ready') {
      return `${sourceLabel} · ${snapshot.config.points_per_question} poin/soal · ${snapshot.config.seconds_per_question} detik`
    }
    if (snapshot.status === 'finished') {
      const winnerLabel = summary.winner_names.length > 0 ? `Juara: ${summary.winner_names.join(', ')}` : 'Sesi selesai'
      return `${sourceLabel} · ${summary.turns_played}/${summary.total_tiles} giliran · ${winnerLabel}`
    }
    return `${sourceLabel} · Babak ${Math.min(2, snapshot.round)} · ${summary.turns_played}/${summary.total_tiles} giliran`
  }
  return `${sourceLabel} · ${summary.team_count} kelompok · ${summary.total_tiles} petak total`
}

export function MysteryBoardHub({
  isTeacher,
  userName,
  preselectedBankId,
  initialPresetId,
  initialMatchId,
  demoPreview,
  onOpenMatch,
  onStartDemo,
  onOpenDemoSetup,
  topTools,
}: Props) {
  const [matches, setMatches] = useState<MysteryBoardMatchSummary[]>([])
  const [banks, setBanks] = useState<MysteryBoardBank[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'active' | 'finished'>('all')
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>(() =>
    preselectedBankId || initialPresetId ? 'create' : 'closed',
  )
  const [preset, setPreset] = useState<MysteryBoardPreset | null>(null)
  const [presetPending, setPresetPending] = useState(Boolean(initialPresetId && isTeacher))
  const [presetError, setPresetError] = useState(initialPresetId && !isTeacher ? 'Gunakan akun guru pemilik preset ini.' : '')
  const [editingMatch, setEditingMatch] = useState<MysteryBoardSnapshot | null>(null)
  const [reportMatchId, setReportMatchId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [featuredMatchId, setFeaturedMatchId] = useState<string | null>(readStoredFeaturedId)
  const [featuredSummary, setFeaturedSummary] = useState<MysteryBoardMatchSummary | null>(null)
  const [featuredSnapshot, setFeaturedSnapshot] = useState<MysteryBoardSnapshot | null>(null)
  const [totalMatchesKnown, setTotalMatchesKnown] = useState(0)

  useEffect(() => {
    if (!isTeacher || !initialPresetId) return
    let active = true
    mysteryBoardApi.preset(initialPresetId)
      .then((data) => { if (active) setPreset(data) })
      .catch((err) => { if (active) setPresetError(mysteryBoardError(err)) })
      .finally(() => { if (active) setPresetPending(false) })
    return () => { active = false }
  }, [initialPresetId, isTeacher])

  const clearPreset = () => {
    if (!initialPresetId) return
    setPreset(null)
    setPresetError('')
    const url = new URL(window.location.href)
    url.searchParams.delete('preset')
    window.history.replaceState(window.history.state, '', url)
  }

  const drawerRef = useRef<HTMLElement>(null)
  const featuredIdRef = useRef(featuredMatchId)
  featuredIdRef.current = featuredMatchId
  const featuredSnapshotRef = useRef(featuredSnapshot)
  featuredSnapshotRef.current = featuredSnapshot

  const scrollToStageTop = useCallback(() => {
    const stageEl = drawerRef.current?.closest('.pk-stage')
    stageEl?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const scrollToDrawer = useCallback(() => {
    drawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const applyFeaturedSelection = useCallback((id: string | null, summary: MysteryBoardMatchSummary | null, snapshot: MysteryBoardSnapshot | null = null) => {
    featuredIdRef.current = id
    setFeaturedMatchId(id)
    writeStoredFeaturedId(id)
    setFeaturedSummary(summary)
    if (snapshot !== null) {
      setFeaturedSnapshot(snapshot)
    } else if (!id || featuredSnapshotRef.current?.id !== id) {
      setFeaturedSnapshot(null)
    }
  }, [])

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

      const isUnfiltered = statusFilter === 'all' && search.trim() === ''
      if (isUnfiltered) {
        setTotalMatchesKnown(matchRows.length)
        const currentId = featuredIdRef.current
        const existing = currentId ? matchRows.find((row) => row.id === currentId) : undefined
        const chosen = existing
          ?? matchRows.find((row) => row.status === 'ready' || row.status === 'active' || row.status === 'paused')
          ?? matchRows[0]
          ?? null

        if (chosen) {
          const cachedSnap = featuredSnapshotRef.current?.id === chosen.id && featuredSnapshotRef.current.sequence === chosen.sequence
            ? featuredSnapshotRef.current
            : null
          applyFeaturedSelection(chosen.id, chosen, cachedSnap)
        } else {
          applyFeaturedSelection(null, null, null)
        }
      } else if (featuredIdRef.current) {
        const updatedVisible = matchRows.find((row) => row.id === featuredIdRef.current)
        if (updatedVisible) {
          setFeaturedSummary(updatedVisible)
          if (featuredSnapshotRef.current?.sequence !== updatedVisible.sequence) {
            setFeaturedSnapshot(null)
          }
        }
      }
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search, applyFeaturedSelection])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  useEffect(() => {
    if (!featuredMatchId) return
    if (featuredSnapshot?.id === featuredMatchId && (!featuredSummary || featuredSnapshot.sequence === featuredSummary.sequence)) {
      return
    }
    let active = true
    mysteryBoardApi
      .get(featuredMatchId)
      .then((snap) => {
        if (!active || featuredIdRef.current !== featuredMatchId) return
        setFeaturedSnapshot(snap)
        setFeaturedSummary((prev) => (prev?.id === snap.id ? prev : snapshotToSummary(snap)))
      })
      .catch(() => {
        // Cover still keeps summary metadata cleanly if detail fetch fails transiently.
      })
    return () => {
      active = false
    }
  }, [featuredMatchId, featuredSummary, featuredSnapshot])

  useEffect(() => {
    if (!initialMatchId) return
    mysteryBoardApi
      .get(initialMatchId)
      .then((snap) => onOpenMatch(snap, { countdown: false }))
      .catch((err) => setError(mysteryBoardError(err)))
  }, [initialMatchId, onOpenMatch])

  const openOrPlayById = async (matchId: string, options?: { countdown?: boolean }) => {
    setBusyId(matchId)
    setError('')
    try {
      let snap = await mysteryBoardApi.get(matchId)
      const shouldCountdown = Boolean(options?.countdown && snap.status === 'ready')
      if (snap.status === 'ready') {
        snap = await mysteryBoardApi.command(snap.id, {
          command_id: crypto.randomUUID(),
          sequence: snap.sequence,
          action: 'start',
        })
      }
      applyFeaturedSelection(snap.id, snapshotToSummary(snap), snap)
      onOpenMatch(snap, { countdown: shouldCountdown })
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const openEditById = async (matchId: string) => {
    setBusyId(matchId)
    setError('')
    try {
      const snap = await mysteryBoardApi.get(matchId)
      setEditingMatch(snap)
      setFormMode('edit')
      scrollToStageTop()
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const openCreateForm = () => {
    setEditingMatch(null)
    setFormMode('create')
    scrollToStageTop()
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
      if (featuredIdRef.current === fresh.id) {
        applyFeaturedSelection(fresh.id, snapshotToSummary(fresh), fresh)
      }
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
      if (featuredIdRef.current === summary.id) {
        applyFeaturedSelection(null, null, null)
      }
      setNotice(`Sesi "${summary.title}" dihapus.`)
      await refreshData()
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusyId(null)
    }
  }

  const handleFeatureCard = (summary: MysteryBoardMatchSummary) => {
    const cachedSnap = featuredSnapshotRef.current?.id === summary.id && featuredSnapshotRef.current.sequence === summary.sequence
      ? featuredSnapshotRef.current
      : null
    applyFeaturedSelection(summary.id, summary, cachedSnap)
    scrollToStageTop()
  }

  const activeFeaturedSummary = featuredSummary
  const activeFeaturedSnap = featuredSnapshot && activeFeaturedSummary && featuredSnapshot.id === activeFeaturedSummary.id
    ? featuredSnapshot
    : null

  const modeRoleLabel = isTeacher ? 'Mode Guru UtiClass' : 'Mode Member Utiverse'

  let coverNode: ReactNode = null
  if (activeFeaturedSummary) {
    const eyebrow = [
      activeFeaturedSummary.bank ? activeFeaturedSummary.bank.subject : 'Paket Bawaan',
      activeFeaturedSummary.class_name,
    ].filter(Boolean).join(' · ') || modeRoleLabel

    const coverRounds = activeFeaturedSnap?.config.rounds ?? activeFeaturedSummary.rounds ?? 2
    const coverRisk = activeFeaturedSnap?.config.risk ?? activeFeaturedSummary.risk ?? 'medium'
    const coverTilesPerRound = activeFeaturedSnap
      ? activeFeaturedSnap.config.team_count * activeFeaturedSnap.config.tiles_per_team
      : Math.max(1, Math.round(activeFeaturedSummary.total_tiles / coverRounds))
    const coverTeams: MysteryBoardCoverTeam[] = activeFeaturedSnap
      ? activeFeaturedSnap.teams.map((t) => ({ name: t.name, memberCount: t.members.length }))
      : Array.from({ length: Math.max(1, activeFeaturedSummary.team_count) }, (_, idx) => ({
          name: `Tim ${idx + 1}`,
          memberCount: null,
        }))
    const coverNormalPoints = activeFeaturedSnap?.config.points_per_question ?? 100
    const coverBomb1Count = activeFeaturedSnap
      ? (coverRisk === 'medium' ? activeFeaturedSnap.config.bombs_per_team * activeFeaturedSnap.config.team_count : 0)
      : (coverRisk === 'medium' ? activeFeaturedSummary.team_count : 0)
    const coverBomb2Count = activeFeaturedSnap
      ? activeFeaturedSnap.round2_bomb_count
      : computeBombCount(coverTilesPerRound, Math.max(1, activeFeaturedSummary.team_count), coverRisk, 2)
    const coverPreferHardBombs = activeFeaturedSnap?.config.prefer_hard_bombs ?? true

    const isPrimaryBusy = busyId === activeFeaturedSummary.id
    const heroPrimaryLabel = activeFeaturedSummary.status === 'ready'
      ? 'Mulai permainan'
      : activeFeaturedSummary.status === 'finished'
        ? 'Buka Papan & Rekap'
        : 'Lanjutkan permainan'

    coverNode = (
      <MysteryBoardCover
        eyebrow={eyebrow}
        title={activeFeaturedSummary.title}
        description={describeFeaturedSession(activeFeaturedSummary, activeFeaturedSnap)}
        statusBadge={{
          label: STATUS_LABEL[activeFeaturedSummary.status] ?? activeFeaturedSummary.status,
          status: activeFeaturedSummary.status,
        }}
        teams={coverTeams}
        rounds={coverRounds}
        risk={coverRisk}
        tilesPerRound={coverTilesPerRound}
        normalPoints={coverNormalPoints}
        bomb1Count={coverBomb1Count}
        bomb2Count={coverBomb2Count}
        preferHardBombs={coverPreferHardBombs}
        actions={
          <>
            <button
              type="button"
              className="pk-btn pk-btn-lime pk-btn-hero"
              disabled={isPrimaryBusy}
              onClick={() => void openOrPlayById(activeFeaturedSummary.id, { countdown: activeFeaturedSummary.status === 'ready' })}
            >
              <Icon name="play" /> {heroPrimaryLabel}
            </button>
            <button type="button" className="pk-btn pk-btn-outline" onClick={openCreateForm}>
              + Buat Permainan
            </button>
            {activeFeaturedSummary.status === 'ready' && (
              <button
                type="button"
                className="pk-btn pk-btn-soft"
                disabled={isPrimaryBusy}
                onClick={() => void openEditById(activeFeaturedSummary.id)}
              >
                <Icon name="settings" /> Edit Sesi
              </button>
            )}
            <button type="button" className="pk-btn pk-btn-soft" onClick={scrollToDrawer}>
              <Icon name="trophy" /> {totalMatchesKnown > 1 ? `Pilih Sesi Lain (${totalMatchesKnown})` : 'Daftar Sesi'}
            </button>
          </>
        }
      />
    )
  } else {
    coverNode = (
      <MysteryBoardCover
        eyebrow={`${modeRoleLabel} · ${userName}`}
        title="Mystery Board"
        description={
          isTeacher
            ? 'Pilih Bank Soal terbit atau paket bawaan, atur tim dari Direktori Kelas Utiverse, lalu tampilkan sampul lomba & papan di proyektor.'
            : 'Buat sesi lomba atau kuis dari Bank Soal publik atau paket bawaan, atur tim secara manual, lalu tampilkan di proyektor.'
        }
        teams={demoPreview.teams.map((t) => ({ name: t.name, memberCount: t.players.length }))}
        rounds={demoPreview.rounds}
        risk={demoPreview.risk}
        tilesPerRound={demoPreview.size}
        normalPoints={100}
        bomb1Count={demoPreview.bomb1Count}
        bomb2Count={demoPreview.bomb2Count}
        preferHardBombs={demoPreview.preferHardBombs}
        actions={
          <>
            <button type="button" className="pk-btn pk-btn-lime pk-btn-hero" onClick={openCreateForm}>
              + Buat Permainan
            </button>
            <button type="button" className="pk-btn pk-btn-outline" onClick={onStartDemo}>
              <Icon name="play" /> Demo Tanpa Simpan
            </button>
            <button type="button" className="pk-btn pk-btn-soft" onClick={onOpenDemoSetup}>
              <Icon name="settings" /> Atur Demo
            </button>
          </>
        }
      />
    )
  }

  return (
    <div className={formMode !== 'closed' ? 'pk-intro pk-intro-session-setup' : 'pk-intro'}>
      {topTools}

      {formMode !== 'closed' ? (
        <section className="pk-hub-shell pk-intro-form-shell" aria-label="Formulir sesi Mystery Board">
          {presetError ? (
            <div className="pk-form-alert" role="alert">
              <p>Preset belum bisa dibuka. {presetError}</p>
              <button type="button" className="pk-btn pk-btn-outline" onClick={clearPreset}>Buat sesi tanpa preset</button>
            </div>
          ) : presetPending || (loading && (preselectedBankId || preset) && formMode === 'create') ? (
            <p className="pk-hub-empty" role="status">Menyiapkan pengaturan sesi…</p>
          ) : (
            <MysteryBoardSessionForm
              isTeacher={isTeacher}
              banks={banks}
              loadingBanks={loading}
              initialMatch={formMode === 'edit' ? editingMatch : null}
              initialPreset={formMode === 'create' ? preset : null}
              preselectedBankId={preselectedBankId}
              onCancel={() => {
                clearPreset()
                setFormMode('closed')
                setEditingMatch(null)
              }}
              onSaved={(saved) => {
                clearPreset()
                setFormMode('closed')
                setEditingMatch(null)
                setTotalMatchesKnown((prev) => Math.max(1, prev))
                applyFeaturedSelection(saved.id, snapshotToSummary(saved), saved)
                setNotice(`Sesi "${saved.title}" ditampilkan di sampul utama. Klik Mulai permainan untuk membuka papan di proyektor.`)
                scrollToStageTop()
                void refreshData()
              }}
            />
          )}
        </section>
      ) : (
        <>
          <div className="pk-intro-first-screen">
            <main className="pk-intro-content">{coverNode}</main>
          </div>

          <section
            ref={drawerRef}
            id="pk-session-drawer"
            className="pk-hub-shell pk-intro-sessions"
            aria-label="Daftar sesi Mystery Board"
          >
            <header className="pk-hub-header">
              <div>
                <p className="pk-hub-eyebrow">
                  {modeRoleLabel} · {userName}
                </p>
                <h2>Daftar Sesi Lomba &amp; Ujian</h2>
                <p className="pk-hub-desc">
                  {isTeacher
                    ? 'Pilih sesi untuk ditampilkan sebagai sampul utama proyektor, duplikat untuk kelas lain, atau buka rekap nilainya.'
                    : 'Kelola sesi tersimpan untuk ditampilkan di sampul utama proyektor, duplikat, atau lihat rekap nilainya.'}
                </p>
              </div>
              <div className="pk-hub-top-actions">
                {activeFeaturedSummary && (
                  <>
                    <button type="button" className="pk-btn pk-btn-outline" onClick={onOpenDemoSetup}>
                      Atur Demo
                    </button>
                    <button type="button" className="pk-btn pk-btn-outline" onClick={onStartDemo}>
                      Demo Tanpa Simpan
                    </button>
                  </>
                )}
                {isTeacher && (
                  <a className="pk-btn pk-btn-soft" href="/?view=studio&game=question-bank">
                    Kelola Bank Soal
                  </a>
                )}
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
                  Klik <strong>+ Buat Permainan</strong> untuk menyiapkan sampul lomba &amp; papan 2 babak dari{' '}
                  {isTeacher ? 'Bank Soal terbit Anda, Bank Publik, atau Paket Bawaan' : 'Bank Soal Publik atau Paket Bawaan'}.
                </p>
                <button type="button" className="pk-btn pk-btn-lime" onClick={openCreateForm}>
                  + Buat Permainan Pertama
                </button>
              </div>
            ) : (
              <div className="pk-hub-grid">
                {matches.map((item) => {
                  const pct = item.total_tiles > 0 ? Math.min(100, Math.round((item.turns_played / item.total_tiles) * 100)) : 0
                  const isBusy = busyId === item.id
                  const isFeatured = activeFeaturedSummary?.id === item.id
                  return (
                    <article key={item.id} className={`pk-session-card ${isFeatured ? 'is-featured' : ''}`}>
                      <div className="pk-session-card-head">
                        <div>
                          <h3>{item.title}</h3>
                          <p className="pk-session-meta">
                            {item.bank ? `${item.bank.subject} · ${item.bank.title}` : 'Paket Bawaan Mystery Board'}
                            {item.class_name ? ` · ${item.class_name}` : ''}
                          </p>
                        </div>
                        <div className="pk-session-badges">
                          {isFeatured && <span className="pk-featured-pill">Sampul utama</span>}
                          <span className={`pk-status-pill is-${item.status}`}>
                            {STATUS_LABEL[item.status] ?? item.status}
                          </span>
                        </div>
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
                          onClick={() => void openOrPlayById(item.id, { countdown: false })}
                        >
                          {item.status === 'ready' ? 'Mainkan' : item.status === 'finished' ? 'Buka Papan' : 'Lanjutkan'}
                        </button>

                        {!isFeatured && (
                          <button
                            type="button"
                            className="pk-btn pk-btn-outline"
                            disabled={isBusy}
                            aria-label={`Tampilkan ${item.title} di sampul`}
                            onClick={() => handleFeatureCard(item)}
                          >
                            Sampul
                          </button>
                        )}

                        {item.status === 'ready' && (
                          <button
                            type="button"
                            className="pk-btn pk-btn-outline"
                            disabled={isBusy}
                            onClick={() => void openEditById(item.id)}
                          >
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
        </>
      )}
    </div>
  )
}
