import { FormEvent, useEffect, useState } from 'react'
import { createSubmissionId, UtiPlayApiError, utiplayApi } from '../../services/utiplay-api'
import { OnlinePromptImage } from './OnlinePromptImage'
import { TEAM_MASCOTS } from './mascots'
import { useAudioPreference } from './use-audio-preference'
import { useOnlineMatch } from './use-online-match'

export function WordPullOnlineController({
  matchId,
  requestedTeam,
}: {
  matchId: string
  requestedTeam?: 'aurora' | 'solar'
}) {
  const [selectedTeam, setSelectedTeam] = useState<'aurora' | 'solar' | undefined>(requestedTeam)
  const [joining, setJoining] = useState(false)
  const [answer, setAnswer] = useState('')
  const [joined, setJoined] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('Menyiapkan controller…')
  const [joinError, setJoinError] = useState<string | null>(null)
  const online = useOnlineMatch(matchId)
  const { muted, toggleMuted, playCue } = useAudioPreference()
  const snapshot = online.snapshot

  // If viewer is already authoritative controller for a team, use that team
  const viewerAssignedTeam = snapshot?.viewer.role === 'controller' ? snapshot.viewer.team : undefined
  const activeTeam = viewerAssignedTeam || selectedTeam

  const currentTeam = snapshot?.teams.find((item) => item.team === activeTeam)
  const round = snapshot?.round
  const lastResolution = snapshot?.last_resolution
  const pullPosition = snapshot?.match.pull_position ?? 0
  const pullProgress = Math.abs(pullPosition)
  const pullDirection = pullPosition < 0 ? 'Aurora' : pullPosition > 0 ? 'Solar' : 'Tengah'
  const expired = Boolean(snapshot && new Date(snapshot.match.expires_at).getTime() <= Date.now())
  const statusLabel = snapshot?.match.status === 'paused'
    ? 'PAUSED'
    : snapshot?.match.status === 'cancelled' ? expired ? 'EXPIRED' : 'ENDED'
      : round?.status === 'active' ? 'LIVE' : snapshot?.match.status.toUpperCase()
  const utiClassUrl = import.meta.env.VITE_UTICLASS_URL || 'http://uticlass.test'
  const loginUrl = `${utiClassUrl}/utiplay/launch?return_to=${encodeURIComponent(window.location.href)}`

  // Automatic join when an explicit requestedTeam is provided
  useEffect(() => {
    if (joined || !matchId || !online.authReady || !requestedTeam) return

    if (snapshot?.viewer.role === 'controller' && snapshot.viewer.team === requestedTeam) {
      setJoined(true)
      setMessage(snapshot.match.status === 'lobby' ? 'Tekan Ready saat tim siap.' : 'Controller tersambung kembali.')
      return
    }

    if (snapshot?.viewer.team && snapshot.viewer.team !== requestedTeam) {
      setMessage(`Akun ini sudah mengendalikan Tim ${snapshot.viewer.team === 'aurora' ? 'Aurora' : 'Solar'}.`)
      return
    }

    const pin = new URL(window.location.href).searchParams.get('pin') || snapshot?.join?.pin || ''
    if (!pin) return

    setJoining(true)
    setJoinError(null)
    void utiplayApi.join(matchId, requestedTeam, pin)
      .then((newSnapshot) => {
        online.hydrateSnapshot(newSnapshot)
        setJoined(true)
        setSelectedTeam(requestedTeam)
        setMessage('Tekan Ready saat tim siap.')
      })
      .catch((error: unknown) => {
        const msg = error instanceof Error ? error.message : 'Tidak dapat bergabung ke tim.'
        setMessage(msg)
        setJoinError(msg)
      })
      .finally(() => setJoining(false))
  }, [joined, matchId, online, requestedTeam, snapshot])

  useEffect(() => {
    if (lastResolution?.status === 'resolved_timeout') {
      setMessage(`Waktu ronde ${lastResolution.round_sequence} habis. Jawaban: ${lastResolution.answer.toUpperCase()}.`)
    }
  }, [lastResolution?.answer, lastResolution?.round_sequence, lastResolution?.status])

  async function handleSelectTeam(teamToJoin: 'aurora' | 'solar') {
    const pin = new URL(window.location.href).searchParams.get('pin') || snapshot?.join?.pin || ''
    if (!pin) {
      setJoinError('PIN pertandingan tidak ditemukan di URL.')
      return
    }

    setJoining(true)
    setJoinError(null)
    try {
      const newSnapshot = await utiplayApi.join(matchId, teamToJoin, pin)
      online.hydrateSnapshot(newSnapshot)
      setSelectedTeam(teamToJoin)
      setJoined(true)
      setMessage('Tekan Ready saat tim siap.')
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Slot tim tidak dapat diambil.'
      setJoinError(msg)
      setMessage(msg)
    } finally {
      setJoining(false)
    }
  }

  async function ready() {
    if (!activeTeam) return
    try {
      const next = await utiplayApi.ready(matchId, !currentTeam?.is_ready)
      if (next) setMessage(next.teams.find((item) => item.team === activeTeam)?.is_ready ? 'Tim kamu Ready. Tunggu Host.' : 'Ready dibatalkan.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Status Ready tidak dapat diperbarui.')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || !round || round.status !== 'active' || !answer.trim()) return
    const submissionId = createSubmissionId()
    setSubmitting(true)
    try {
      let result
      try {
        result = await utiplayApi.attempt(matchId, round.id, round.sequence, answer, submissionId)
      } catch (error) {
        if (!(error instanceof UtiPlayApiError) || error.status !== 0) throw error
        result = await utiplayApi.attempt(matchId, round.id, round.sequence, answer, submissionId)
      }
      setAnswer('')
      if (result?.attempt.result === 'accepted') {
        playCue('pull')
        setMessage('Benar! Word Star tertarik satu langkah.')
      } else if (result?.attempt.result === 'wrong') {
        playCue('wrong')
        setMessage('Belum tepat. Tunggu cooldown dua detik.')
      } else {
        setMessage('Ronde sudah dimenangkan tim lain.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Jawaban tidak dapat dikirim.')
    } finally {
      setSubmitting(false)
    }
  }

  // Not logged in to UtiClass
  if (online.status === 'guest') {
    return (
      <main className="game-shell controller-view online-view">
        <header className="topbar">
          <div className="runtime-brand-lockup">
            <a className="wordmark" href="/">Uti<span>Play</span></a>
            <span>Duel Rasi</span>
          </div>
          <span className="runtime-role-badge">Team Controller</span>
        </header>
        <section className="controller-card online-state-card">
          <span className="state-icon" aria-hidden="true">↗</span>
          <p className="eyebrow">DUEL RASI · TEAM CONTROLLER</p>
          <h1>Masuk untuk bergabung</h1>
          <p>Gunakan akun siswa UtiClass agar ponsel ini terhubung ke tim yang benar.</p>
          <div className="online-actions">
            <a className="primary-button" href={loginUrl}>Masuk UtiClass</a>
          </div>
        </section>
      </main>
    )
  }

  // Loading state before session is ready
  if (online.status === 'loading' && !online.authReady) {
    return (
      <main className="game-shell controller-view online-view">
        <header className="topbar">
          <div className="runtime-brand-lockup">
            <a className="wordmark" href="/">Uti<span>Play</span></a>
            <span>Duel Rasi</span>
          </div>
          <span className="runtime-role-badge">Team Controller</span>
        </header>
        <section className="controller-card online-state-card" aria-busy="true">
          <span className="state-spinner" aria-hidden="true" />
          <p className="eyebrow">TEAM CONTROLLER · ONLINE</p>
          <h1>Menghubungkan controller…</h1>
          <p>Memeriksa sesi akun siswa UtiClass.</p>
        </section>
      </main>
    )
  }

  // If user hasn't joined any team, render the Team Selection Screen
  if (!activeTeam || (!joined && !viewerAssignedTeam)) {
    const auroraTeam = snapshot?.teams.find((t) => t.team === 'aurora')
    const solarTeam = snapshot?.teams.find((t) => t.team === 'solar')

    return (
      <main className="game-shell controller-view online-view">
        <header className="topbar">
          <div className="runtime-brand-lockup">
            <a className="wordmark" href="/">Uti<span>Play</span></a>
            <span>Duel Rasi</span>
          </div>
          <span className="runtime-role-badge">Pilih tim</span>
          <div className="topbar-actions">
            <span className="connection-chip"><i /> Tersambung</span>
          </div>
        </header>

        <section className="controller-card team-select-card">
          <p className="eyebrow">DUEL RASI · WORD PULL</p>
          <h1>Pilih Tim Tanding</h1>
          <p className="subcopy">Pilih salah satu penjaga rasi yang masih tersedia untuk mulai bertanding di HP kamu.</p>

          <div className="team-select-grid">
            {/* Aurora Button */}
            <button
              type="button"
              className="team-select-box aurora"
              disabled={auroraTeam?.occupied || joining}
              onClick={() => void handleSelectTeam('aurora')}
            >
              <img src={TEAM_MASCOTS.aurora.src} alt="" />
              <div>
                <strong>Tim Aurora</strong>
                <small>{TEAM_MASCOTS.aurora.role}</small>
              </div>
              <span className={`select-badge ${auroraTeam?.occupied ? 'locked' : 'available'}`}>
                {auroraTeam?.occupied ? '🔒 Sudah Terisi' : 'Pilih Aurora ✦'}
              </span>
            </button>

            {/* Solar Button */}
            <button
              type="button"
              className="team-select-box solar"
              disabled={solarTeam?.occupied || joining}
              onClick={() => void handleSelectTeam('solar')}
            >
              <img src={TEAM_MASCOTS.solar.src} alt="" />
              <div>
                <strong>Tim Solar</strong>
                <small>{TEAM_MASCOTS.solar.role}</small>
              </div>
              <span className={`select-badge ${solarTeam?.occupied ? 'locked' : 'available'}`}>
                {solarTeam?.occupied ? '🔒 Sudah Terisi' : 'Pilih Solar ✦'}
              </span>
            </button>
          </div>

          {joining && <p className="controller-message">✦ Menyambungkan ke slot tim…</p>}
          {joinError && <p className="online-error" role="alert">{joinError}</p>}
        </section>
      </main>
    )
  }

  // Active playing or lobby controller screen
  const isPlaying = online.status === 'ready' && snapshot?.match.status === 'playing' && round?.status === 'active'
  const disabled = submitting || !isPlaying || !joined || Boolean(currentTeam?.cooldown_until && new Date(currentTeam.cooldown_until).getTime() > Date.now())
  const headline = snapshot?.match.status === 'countdown' ? 'Mulai sebentar lagi'
    : snapshot?.match.status === 'paused' ? 'Pertandingan dijeda'
      : snapshot?.match.status === 'cancelled' ? expired ? 'Match kedaluwarsa' : 'Pertandingan diakhiri'
        : snapshot?.match.status === 'finished' ? snapshot.match.winner_team === activeTeam ? 'Tim kamu menang!' : 'Tim lawan menang'
          : currentTeam?.is_ready ? 'Ready · tunggu Host' : joined ? 'Belum Ready' : 'Menghubungkan…'

  return (
    <main className={`game-shell controller-view team-${activeTeam} online-view`}>
      <header className="topbar">
        <div className="runtime-brand-lockup">
          <a className="wordmark" href="/">Uti<span>Play</span></a>
          <span>Duel Rasi</span>
        </div>
        <span className="runtime-role-badge">Team Controller</span>
        <div className="topbar-actions">
          <button className={`btn-chip ${!muted ? 'active' : ''}`} type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>
            {muted ? '🔇' : '🔊'} <span className="chip-label">{muted ? 'Suara mati' : 'Suara aktif'}</span>
          </button>
          <span className={`connection-chip ${online.status === 'reconnecting' ? 'warning' : ''}`}>
            <i /> {online.status === 'reconnecting' ? 'Menyambungkan…' : 'Tersambung'}
          </span>
        </div>
      </header>

      <section className="controller-card" aria-busy={submitting}>
        <div className="controller-heading">
          <img src={TEAM_MASCOTS[activeTeam].src} alt={`${TEAM_MASCOTS[activeTeam].name}, ${TEAM_MASCOTS[activeTeam].role}`} />
          <div>
            <p className="eyebrow">TEAM CONTROLLER · ONLINE</p>
            <h1>Tim {TEAM_MASCOTS[activeTeam].name}</h1>
            <p className="subcopy">{TEAM_MASCOTS[activeTeam].role}. Masukkan kata secepat mungkin.</p>
          </div>
        </div>

        {online.status === 'reconnecting' && (
          <div className="connection-banner" role="status">
            Koneksi terputus. Snapshot terakhir tetap ditampilkan; jawaban dikunci sampai tersambung kembali.
          </div>
        )}

        <div className="controller-status">
          <span className={`team-orb ${activeTeam}`} />
          <strong>{headline}</strong>
          <span style={{ marginLeft: 'auto', color: '#ffd369', fontWeight: 800 }}>{statusLabel}</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0.85rem', background: 'rgba(16, 21, 56, 0.5)', borderRadius: '0.75rem', fontSize: '0.76rem', color: 'var(--ink-dim)', margin: '0.5rem 0' }}>
          <span>Posisi Bintang</span>
          <strong style={{ color: '#ffd369', letterSpacing: '0.05em' }}>{pullDirection} ({pullProgress}/{snapshot?.match.target_pulls ?? 5})</strong>
        </div>

        <div className="controller-prompt">
          {round?.prompt ? <OnlinePromptImage assetId={round.prompt.asset_id} src={round.prompt.image_url} alt={round.prompt.alt_text} /> : <span className="controller-emoji">✦</span>}
          <p>{round?.prompt?.alt_text || 'Tunggu Host membuka ronde pertama.'}</p>
        </div>

        {joined && snapshot?.match.status === 'lobby' && (
          <button className="primary-button ready-button" onClick={() => void ready()} disabled={online.status !== 'ready'}>
            {currentTeam?.is_ready ? 'Batalkan Ready' : 'Aku Siap Tanding!'}
          </button>
        )}

        {isPlaying && (
          <form onSubmit={(event) => void submit(event)} className="answer-form">
            <label htmlFor="online-answer">Ketik Jawaban Bahasa Inggris</label>
            <div className="answer-row">
              <input
                id="online-answer"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Ketik kata bahasa Inggris…"
                autoComplete="off"
                enterKeyHint="send"
                disabled={disabled}
              />
              <button className="primary-button" type="submit" disabled={disabled || !answer.trim()}>
                {submitting ? 'Mengirim…' : 'Tarik Bintang! ✦'}
              </button>
            </div>
          </form>
        )}

        <p className="controller-message" role="status" aria-live="polite">✦ {message}</p>
        {online.error && <p className="online-error" role="alert">{online.error}</p>}
      </section>
    </main>
  )
}
