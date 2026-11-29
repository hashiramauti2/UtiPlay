import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  mysteryBoardApi,
  mysteryBoardError,
  type MysteryBoardSnapshot,
} from '../../services/mystery-board-api'
import { formatRemainingSeconds } from './engine'
import { TEAM_THEMES } from './QuizBoard'
import { MysteryBoardReportModal } from './MysteryBoardReportModal'
import { useQuizBoardAudio } from './use-quiz-board-audio'

type Props = {
  initialSnapshot: MysteryBoardSnapshot
  onExitToHub: () => void
}

export function MysteryBoardServerStage({ initialSnapshot, onExitToHub }: Props) {
  const [match, setMatch] = useState<MysteryBoardSnapshot>(initialSnapshot)
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showReport, setShowReport] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const autoTimeoutFiredRef = useRef<string | null>(null)
  const lastSeqRef = useRef<number>(initialSnapshot.sequence)

  const [syncedAtMs, setSyncedAtMs] = useState(() => Date.now())
  const [nowMs, setNowMs] = useState(() => Date.now())

  const { muted, toggle: toggleSound, controls: audio } = useQuizBoardAudio()

  const applySnapshot = useCallback((next: MysteryBoardSnapshot) => {
    setMatch(next)
    lastSeqRef.current = next.sequence
    const now = Date.now()
    setSyncedAtMs(now)
    setNowMs(now)
    if (next.phase !== 'question' && next.phase !== 'sudden_death_question') {
      setSelectedChoice(null)
      autoTimeoutFiredRef.current = null
    }
  }, [])

  // Smooth countdown clock anchored to server remaining_ms
  useEffect(() => {
    if (match.status !== 'active' || match.remaining_ms === null) return
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return

    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 100)
    return () => window.clearInterval(interval)
  }, [match.status, match.phase, match.remaining_ms, match.sequence])

  const liveRemainingMs = useMemo(() => {
    if (match.remaining_ms === null) return null
    if (match.status === 'paused') return match.remaining_ms
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return match.remaining_ms
    return Math.max(0, match.remaining_ms - Math.max(0, nowMs - syncedAtMs))
  }, [match.remaining_ms, match.status, match.phase, nowMs, syncedAtMs])

  const sendCommand = useCallback(
    async (
      action:
        | 'start'
        | 'draw'
        | 'bomb_choice'
        | 'answer'
        | 'next_round'
        | 'open_sudden_death'
        | 'pause'
        | 'resume'
        | 'finish_ceremony'
        | 'end',
      extra: { tile_id?: number; target_team?: number; choice?: number | null; timed_out?: boolean } = {},
    ) => {
      setBusy(true)
      setError('')
      try {
        const next = await mysteryBoardApi.command(match.id, {
          command_id: crypto.randomUUID(),
          sequence: lastSeqRef.current,
          action,
          ...extra,
        })
        if (action === 'draw') audio.cue(next.phase === 'bomb_choice' || next.active_was_bomb ? 'reveal-bomb' : 'reveal-normal')
        if (action === 'answer') {
          if (next.last_result?.was_bomb) {
            audio.cue(next.last_result.is_correct ? 'bomb-defused' : 'bomb-blast')
          } else {
            audio.cue(next.last_result?.is_correct ? 'correct' : next.last_result?.timed_out ? 'timeout' : 'wrong')
          }
        }
        if (next.phase === 'ceremony') audio.cue('podium-champion')
        applySnapshot(next)
      } catch (err) {
        setError(mysteryBoardError(err))
        try {
          const synced = await mysteryBoardApi.get(match.id)
          applySnapshot(synced)
        } catch {
          // Retain error banner for user retry
        }
      } finally {
        setBusy(false)
      }
    },
    [match.id, audio, applySnapshot],
  )

  // Auto-settle timeout when server timer hits 0
  useEffect(() => {
    if (match.status !== 'active') return
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return
    if (liveRemainingMs === null || liveRemainingMs > 0 || busy) return
    const key = `${match.id}:${match.sequence}`
    if (autoTimeoutFiredRef.current === key) return
    autoTimeoutFiredRef.current = key
    void sendCommand('answer', { timed_out: true })
  }, [match.id, match.status, match.phase, match.sequence, liveRemainingMs, busy, sendCommand])

  // Sync fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (stageRef.current ?? document.documentElement).requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Fullscreen may be blocked in non-interactive frames
    }
  }

  const handleReset = async () => {
    setBusy(true)
    setError('')
    try {
      const fresh = await mysteryBoardApi.reset(match.id)
      const started = await mysteryBoardApi.command(fresh.id, {
        command_id: crypto.randomUUID(),
        sequence: fresh.sequence,
        action: 'start',
      })
      applySnapshot(started)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusy(false)
    }
  }

  const roundTiles = useMemo(
    () => match.tiles.filter((tile) => tile.round === match.round),
    [match.tiles, match.round],
  )

  const activeTurnTeam = match.teams[match.current_turn_index]
  const nextTurnTeamIdx = (match.current_turn_index + 1) % match.teams.length
  const nextTurnTeam = match.teams[nextTurnTeamIdx]
  const answeringTeamIdx = match.active_answering_team ?? match.current_turn_index
  const answeringTeam = match.teams[answeringTeamIdx]
  const answeringTheme = TEAM_THEMES[answeringTeamIdx % TEAM_THEMES.length]
  const pickerTheme = TEAM_THEMES[match.current_turn_index % TEAM_THEMES.length]
  const stakes = match.stakes ?? {
    normal_correct: match.config.points_per_question,
    normal_miss: -match.config.wrong_penalty,
    bomb_keep_correct: match.config.points_per_question + Math.round(match.config.points_per_question * 0.5),
    bomb_thrown_correct: match.config.points_per_question,
    bomb_miss: -Math.round(match.config.points_per_question * 0.5),
  }

  const imageSrc = mysteryBoardApi.mediaUrl(match.active_question?.image_url)

  const handlePickRandom = () => {
    const unopened = roundTiles.filter((t) => !t.opened)
    if (unopened.length === 0 || busy) return
    const chosen = unopened[Math.floor(Math.random() * unopened.length)]
    void sendCommand('draw', { tile_id: chosen.id })
  }

  const timerRatio =
    liveRemainingMs !== null && match.active_question?.seconds
      ? Math.max(0, Math.min(1, liveRemainingMs / (match.active_question.seconds * 1000)))
      : 0

  const topWinner = match.standings[0]
  const secondPlace = match.standings[1]
  const isSharedWin = topWinner?.wins_by === 'shared'
  const getDecidingSdMs = (row?: (typeof match.standings)[number]) =>
    row ? (row.sd_cycle_time_ms ?? match.sd_cycle_time_ms?.[row.index] ?? row.sd_time_ms) : 0
  const winners = isSharedWin
    ? match.standings.filter((s) => s.rank === 1)
    : topWinner
      ? [topWinner]
      : []

  return (
    <div ref={stageRef} className="pk-stage arcade-scrollbar">
      <div className="pk-server-stage">
        {/* Top Bar */}
      <header className="pk-stage-topbar">
        <div className="pk-stage-title-group">
          <button type="button" className="pk-btn pk-btn-outline" onClick={onExitToHub}>
            ← Daftar Sesi
          </button>
          <div>
            <strong>{match.title}</strong>
            <span>
              {match.class_name ? `${match.class_name} · ` : ''}
              {match.round === 3
                ? 'Babak Penentu · Sudden Death'
                : `Babak ${match.round} dari ${match.config.rounds ?? 2}${match.config.risk === 'easy' ? ' · Santai' : ''}`}
              {match.status === 'paused' ? ' · DIJEDA' : ''}
            </span>
          </div>
        </div>

        <div className="pk-stage-controls">
          <button
            type="button"
            className="pk-btn pk-btn-outline"
            onClick={toggleSound}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          >
            {muted ? 'Suara Mati' : 'Suara Aktif'}
          </button>
          <button type="button" className="pk-btn pk-btn-outline" onClick={() => void toggleFullscreen()}>
            {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          </button>
          {match.status === 'active' && (
            <button type="button" className="pk-btn pk-btn-soft" disabled={busy} onClick={() => void sendCommand('pause')}>
              Jeda
            </button>
          )}
          {match.status === 'paused' && (
            <button type="button" className="pk-btn pk-btn-lime" disabled={busy} onClick={() => void sendCommand('resume')}>
              Lanjutkan
            </button>
          )}
          {(match.status === 'active' || match.status === 'paused') && (
            <button
              type="button"
              className="pk-btn pk-btn-outline pk-btn-danger-ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm('Akhiri permainan sekarang dan buka rekap skor?')) {
                  void sendCommand('end')
                }
              }}
            >
              Akhiri
            </button>
          )}
        </div>
      </header>

      {error && (
        <p className="pk-form-alert" role="alert">
          {error}
        </p>
      )}

      {/* Score Rail */}
      <section className="pk-score-rail" aria-label="Papan skor kelompok">
        {match.teams.map((team, idx) => {
          const theme = TEAM_THEMES[idx % TEAM_THEMES.length]
          const isPicker = idx === match.current_turn_index && match.phase === 'pick'
          const isAnswerer = idx === answeringTeamIdx && (match.phase === 'question' || match.phase === 'sudden_death_question')
          return (
            <div
              key={idx}
              className={`pk-score-card ${isPicker || isAnswerer ? 'is-turn' : ''}`}
              style={
                {
                  '--team-soft': theme.soft,
                  '--team-ink': theme.text,
                  '--team-accent': theme.text,
                } as CSSProperties
              }
            >
              <div className="pk-score-card-top">
                <span className="pk-score-dot" />
                <strong>{team.name}</strong>
              </div>
              <div className="pk-score-val">{match.scores[idx] ?? 0}</div>
              <div className="pk-score-sub">
                <span>Lempar: {match.throws_left[idx] ?? 0}×</span>
                {(match.correct_time_ms[idx] ?? 0) > 0 && (
                  <span>{formatRemainingSeconds(match.correct_time_ms[idx])}</span>
                )}
              </div>
            </div>
          )
        })}
      </section>

      {/* Main Content Area by Phase */}
      <main className="pk-server-main">
        {match.status === 'paused' && (
          <section className="pk-paused-overlay">
            <h2>Permainan Sedang Dijeda</h2>
            <p>Timer berhenti sementara pada skor saat ini. Klik Lanjutkan saat kelas siap.</p>
            <button type="button" className="pk-btn pk-btn-lime" disabled={busy} onClick={() => void sendCommand('resume')}>
              Lanjutkan Permainan
            </button>
          </section>
        )}

        {match.phase === 'pick' && (
          <section className="pk-board-wrap" aria-label="Papan permainan">
            <header className="pk-turn-callout" style={{ '--team-soft': pickerTheme.soft, '--team-ink': pickerTheme.text } as CSSProperties}>
              <div>
                <span className="pk-eyebrow">
                  {match.config.risk === 'easy'
                    ? `Babak ${match.round} · Mode Santai (Tanpa Bom)`
                    : match.round === 1
                      ? 'Babak 1 · Sapu Bersih (Bom merata)'
                      : `Babak 2 · Bom Misteri (${match.round2_bomb_count ?? 0} bom tersembunyi)`}
                </span>
                <h2>
                  Giliran <strong>{activeTurnTeam?.name}</strong> memilih petak
                </h2>
              </div>
              <button
                type="button"
                className="pk-btn pk-btn-lime"
                disabled={busy || match.status !== 'active'}
                onClick={handlePickRandom}
              >
                Acak Petak
              </button>
            </header>

            <div className="pk-server-tiles-grid">
              {roundTiles.map((tile) => {
                const ownerTheme = tile.owner_team !== null ? TEAM_THEMES[tile.owner_team % TEAM_THEMES.length] : null
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={tile.opened || busy || match.status !== 'active'}
                    className={`pk-server-tile ${tile.opened ? `is-opened is-${tile.kind ?? 'normal'}` : ''}`}
                    style={
                      ownerTheme
                        ? ({ '--team-soft': ownerTheme.soft, '--team-ink': ownerTheme.text } as CSSProperties)
                        : undefined
                    }
                    onClick={() => void sendCommand('draw', { tile_id: tile.id })}
                  >
                    <span className="pk-tile-num">{String(tile.number).padStart(2, '0')}</span>
                    {tile.opened && (
                      <span className="pk-tile-badge">
                        {tile.kind === 'bomb' ? 'BOM' : 'POIN'} ·{' '}
                        {(tile.points_delta ?? 0) >= 0 ? `+${tile.points_delta ?? 0}` : tile.points_delta}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {match.phase === 'bomb_choice' && (
          <section className="pk-bomb-choice-card" role="region" aria-label="Pilihan Kartu Bom">
            <span className="pk-bomb-pill">KARTU BOM! · BABAK 2</span>
            <h2>
              <strong>{activeTurnTeam?.name}</strong> membuka petak Bom!
            </h2>
            <p>
              Kerjakan sendiri (+{stakes.bomb_keep_correct} / −{Math.abs(stakes.bomb_miss)} poin) atau lempar ke tim berikutnya (<strong>{nextTurnTeam?.name}</strong>, taruhan +{stakes.bomb_thrown_correct} / −{Math.abs(stakes.bomb_miss)} poin). Sisa jatah lempar{' '}
              <strong>{activeTurnTeam?.name}</strong>: <strong>{match.throws_left[match.current_turn_index] ?? 0}×</strong>.
            </p>
            <div className="pk-bomb-actions">
              <button
                type="button"
                className="pk-btn pk-btn-lime"
                disabled={busy}
                onClick={() => void sendCommand('bomb_choice', { target_team: match.current_turn_index })}
              >
                Kerjakan Sendiri ({activeTurnTeam?.name})
              </button>
              {nextTurnTeam && nextTurnTeamIdx !== match.current_turn_index && (
                <button
                  type="button"
                  className="pk-btn pk-btn-soft"
                  disabled={busy || (match.throws_left[match.current_turn_index] ?? 0) <= 0}
                  onClick={() => void sendCommand('bomb_choice', { target_team: nextTurnTeamIdx })}
                >
                  Lempar ke Tim Berikutnya ({nextTurnTeam.name})
                </button>
              )}
            </div>
          </section>
        )}

        {(match.phase === 'question' || match.phase === 'sudden_death_question') && match.active_question && (
          <section className="pk-server-question-card" role="region" aria-label="Soal aktif">
            <header className="pk-q-head">
              <div className="pk-q-badges">
                <span className="pk-team-pill" style={{ background: answeringTheme.soft, color: answeringTheme.text }}>
                  {answeringTeam?.name}
                  {match.active_player_name ? ` · Perwakilan: ${match.active_player_name}` : ''}
                </span>
                <span className={`pk-stakes-pill ${match.active_was_bomb ? 'is-bomb' : ''}`}>
                  {match.phase === 'sudden_death_question'
                    ? 'SUDDEN DEATH · +100 / 0'
                    : match.active_was_bomb
                      ? match.active_bomb_thrown
                        ? `BOM LEMPARAN · +${stakes.bomb_thrown_correct} / −${Math.abs(stakes.bomb_miss)}`
                        : `BOM SENDIRI · +${stakes.bomb_keep_correct} / −${Math.abs(stakes.bomb_miss)}`
                      : `Soal Biasa · +${stakes.normal_correct} poin`}
                </span>
                <span className="pk-topic-pill">
                  {match.active_question.topic} ·{' '}
                  {match.active_question.difficulty === 'hard'
                    ? 'Sulit'
                    : match.active_question.difficulty === 'easy'
                      ? 'Mudah'
                      : 'Sedang'}
                </span>
              </div>

              <div className="pk-q-timer">
                <strong>{liveRemainingMs !== null ? formatRemainingSeconds(liveRemainingMs) : `${match.active_question.seconds} dtk`}</strong>
                <div
                  className="pk-q-progress"
                  role="progressbar"
                  aria-label="Waktu menjawab"
                  aria-valuemin={0}
                  aria-valuemax={match.active_question.seconds}
                  aria-valuenow={Math.ceil((liveRemainingMs ?? 0) / 1000)}
                >
                  <span style={{ width: `${Math.round(timerRatio * 100)}%` }} />
                </div>
              </div>
            </header>

            {imageSrc && (
              <figure className="pk-question-media">
                <img src={imageSrc} alt={match.active_question.image_alt || 'Ilustrasi soal'} />
              </figure>
            )}

            <h2 className="pk-q-prompt">{match.active_question.prompt}</h2>

            <div className="pk-q-options">
              {match.active_question.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || match.status !== 'active'}
                  className={`pk-q-option ${selectedChoice === idx ? 'is-selected' : ''}`}
                  onClick={() => setSelectedChoice(idx)}
                >
                  <span className="pk-q-letter">{String.fromCharCode(65 + idx)}</span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>

            <footer className="pk-q-footer">
              <button
                type="button"
                className="pk-btn pk-btn-outline"
                disabled={busy || match.status !== 'active'}
                onClick={() => void sendCommand('answer', { timed_out: true })}
              >
                Lewati / Waktu Habis
              </button>
              <button
                type="button"
                className="pk-btn pk-btn-lime"
                disabled={busy || selectedChoice === null || match.status !== 'active'}
                onClick={() => {
                  if (selectedChoice === null) return
                  void sendCommand('answer', { choice: selectedChoice })
                }}
              >
                Kirim jawaban
              </button>
            </footer>
          </section>
        )}

        {(match.phase === 'result' || match.phase === 'sudden_death_result') && match.last_result && (
          <section
            className={`pk-server-result-card ${match.last_result.is_correct ? 'is-correct' : 'is-wrong'}`}
            role="region"
            aria-label="Hasil giliran"
          >
            <div className="pk-result-hero">
              <span className="pk-result-badge">
                {match.last_result.is_correct
                  ? 'JAWABAN BENAR!'
                  : match.last_result.timed_out
                    ? 'WAKTU HABIS'
                    : 'JAWABAN KURANG TEPAT'}
              </span>
              <h2>
                {match.teams[match.last_result.answering_team]?.name}
                {match.last_result.player_name ? ` (${match.last_result.player_name})` : ''}:{' '}
                <strong>
                  {match.last_result.points_delta >= 0
                    ? `+${match.last_result.points_delta}`
                    : match.last_result.points_delta}{' '}
                  poin
                </strong>
              </h2>
              <p>
                Waktu tersisa tercatat:{' '}
                <strong>
                  {match.last_result.is_correct ? formatRemainingSeconds(match.last_result.remaining_ms) : '0,0 dtk'}
                </strong>
              </p>
            </div>

            <div className="pk-result-key">
              <p>
                Jawaban benar:{' '}
                <strong>
                  {String.fromCharCode(65 + match.last_result.answer)}.{' '}
                  {match.last_result.options[match.last_result.answer] ?? ''}
                </strong>
              </p>
              {match.last_result.explanation && (
                <p className="pk-result-explanation">
                  <strong>Pembahasan:</strong> {match.last_result.explanation}
                </p>
              )}
            </div>

            <button type="button" className="pk-btn pk-btn-lime" disabled={busy} onClick={() => void sendCommand('next_round')}>
              {match.phase === 'sudden_death_result' ? 'Lanjut Evaluasi Sudden Death' : 'Lanjut Giliran Berikutnya'}
            </button>
          </section>
        )}

        {match.phase === 'sudden_death_intro' && (
          <section className="pk-sd-card" role="region" aria-label="Sudden Death">
            <span className="pk-bomb-pill">SUDDEN DEATH · PENENTU JUARA</span>
            <h2>Skor puncak masih seri — 1 putaran soal penentu!</h2>
            <p>
              Tim bertanding:{' '}
              <strong>
                {match.sd_tied_teams.map((idx) => match.teams[idx]?.name).filter(Boolean).join(', ')}
              </strong>{' '}
              · Sisa cadangan: <strong>{match.reserve_remaining} soal</strong>.
            </p>
            {match.sd_cycle_queue[match.sd_cycle_cursor] !== undefined && (
              <p className="pk-sd-next-team">
                Giliran penjawab berikutnya:{' '}
                <strong>{match.teams[match.sd_cycle_queue[match.sd_cycle_cursor]]?.name}</strong>
              </p>
            )}
            <button
              type="button"
              className="pk-btn pk-btn-lime"
              disabled={busy}
              onClick={() => void sendCommand('open_sudden_death')}
            >
              Buka Soal Penentu
            </button>
          </section>
        )}

        {(match.phase === 'ceremony' || match.phase === 'finished') && (
          <section className="pk-server-finish-card" role="region" aria-label="Podium pemenang">
            <span className="pk-finish-eyebrow">
              {match.tie_resolution === 'incomplete'
                ? 'Sesi Diakhiri'
                : isSharedWin
                  ? 'Juara Bersama'
                  : 'Juara Mystery Board'}
            </span>
            <h2>
              {winners.map((w) => w.team.name).join(' & ')}
              {topWinner ? ` — ${topWinner.score} poin` : ''}
            </h2>
            {match.tie_resolution === 'incomplete' && (
              <p className="pk-finish-reason">Permainan diakhiri sebelum seluruh petak selesai.</p>
            )}
            {topWinner?.wins_by === 'score' && match.tie_resolution !== 'incomplete' && (
              <p className="pk-finish-reason">
                {match.sd_tied_teams.length > 0
                  ? 'Unggul skor akhir pada putaran Sudden Death.'
                  : 'Unggul skor akhir pada babak utama.'}
              </p>
            )}
            {topWinner?.wins_by === 'sudden-death-time' && secondPlace && (
              <p className="pk-finish-reason">
                Skor Sudden Death imbang; unggul sisa waktu menjawab benar ({formatRemainingSeconds(getDecidingSdMs(topWinner))} vs{' '}
                {formatRemainingSeconds(getDecidingSdMs(secondPlace))}).
              </p>
            )}
            {topWinner?.wins_by === 'total-time' && secondPlace && (
              <p className="pk-finish-reason">
                Skor dan Sudden Death imbang; unggul akumulasi sisa waktu benar dari babak utama ({formatRemainingSeconds(topWinner.correct_time_ms)} vs{' '}
                {formatRemainingSeconds(secondPlace.correct_time_ms)}).
              </p>
            )}
            {isSharedWin && (
              <p className="pk-finish-reason">Skor dan seluruh catatan sisa waktu benar identik — ditetapkan juara bersama.</p>
            )}

            <ol className="pk-recap-list" aria-label="Peringkat akhir semua tim">
              {match.standings.map((row) => {
                const theme = TEAM_THEMES[row.index % TEAM_THEMES.length]
                const isSdTimeWin =
                  topWinner?.wins_by === 'sudden-death-time' || match.tie_resolution === 'sudden-death-time'
                const sdDisplayMs = isSdTimeWin ? getDecidingSdMs(row) : row.sd_time_ms
                const showSd = isSdTimeWin
                  ? sdDisplayMs > 0 || match.sd_tied_teams.includes(row.index)
                  : match.tie_resolution !== 'total-time' && row.sd_time_ms > 0
                return (
                  <li
                    key={row.index}
                    style={{ '--team-soft': theme.soft, '--team-ink': theme.text } as CSSProperties}
                  >
                    <span>{String(row.rank).padStart(2, '0')}</span>
                    <strong>{row.team.name}</strong>
                    <span>
                      <b>{row.score}</b> poin ·{' '}
                      {showSd
                        ? `SD ${formatRemainingSeconds(sdDisplayMs)} · Utama ${formatRemainingSeconds(row.correct_time_ms)}`
                        : formatRemainingSeconds(row.correct_time_ms)}
                    </span>
                  </li>
                )
              })}
            </ol>

            <div className="pk-finish-actions">
              <button type="button" className="pk-btn pk-btn-lime" onClick={() => setShowReport(true)}>
                Lihat Rekap & Unduh CSV
              </button>
              <button type="button" className="pk-btn pk-btn-soft" disabled={busy} onClick={() => void handleReset()}>
                Reset & Main Lagi
              </button>
              <button type="button" className="pk-btn pk-btn-outline" onClick={onExitToHub}>
                Kembali ke Daftar Sesi
              </button>
            </div>
          </section>
        )}
      </main>

        {showReport && <MysteryBoardReportModal matchId={match.id} onClose={() => setShowReport(false)} />}
      </div>
    </div>
  )
}
