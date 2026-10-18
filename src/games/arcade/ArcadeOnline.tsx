import { useCallback, useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeSnapshot } from '../../services/arcade-api'
import { PlayApiError, playLoginUrl } from '../../services/play-api'
import { Icon } from '../../ui/Icon'
import { ArcadeChallenge } from './ArcadeChallenge'
import { ArcadePowerUps } from './ArcadePowerUps'
import { ArcadeLeaderboard } from './ArcadeLeaderboard'
import { ArcadeSoundButton } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { ARCADE_RULESET, instructions, QUESTION_LABELS, type ArcadeRun, type ChallengeCommand } from './engine'
import { formatTime } from '../word-search/engine'

type Pending = { run: ArcadeSnapshot; action: 'start' | 'next' | 'challenge'; id: string; command?: ChallengeCommand }
export function ArcadeOnline({ runId, onLobby, onStart }: { runId: string; onLobby: () => void; onStart: (id: string) => void }) {
  const [snapshot, setSnapshot] = useState<ArcadeSnapshot | null>(null)
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [clock, setClock] = useState({ server: 0, received: 0 })
  const [elapsed, setElapsed] = useState(0)
  const [pending, setPending] = useState<Pending | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const active = useRef(true)
  const inFlight = useRef(false)
  const latest = useRef<ArcadeSnapshot | null>(null)
  const replayId = useRef(crypto.randomUUID())
  const audio = useArcadeAudio()
  const heading = useRef<HTMLHeadingElement>(null)
  const previousPower = useRef<{ used: number; charges: number } | null>(null)
  const apply = useCallback((next: ArcadeSnapshot) => {
    const previous = latest.current
    if (!active.current || previous && (next.sequence < previous.sequence || next.sequence === previous.sequence && next.server_now < previous.server_now)) return
    latest.current = next
    setSnapshot(next); setClock({ server: next.server_now, received: performance.now() }); setElapsed(0)
  }, [])
  const refresh = useCallback(async () => {
    try { const next = await arcadeApi.snapshot(runId); apply(next); if (!inFlight.current && !pendingRef.current) setError('') }
    catch (problem) {
      if (!active.current) return
      if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
      setError(problem instanceof Error ? problem.message : 'Progres belum tersambung. Waktu soal tetap berjalan.')
    }
  }, [runId, apply])
  useEffect(() => {
    active.current = true
    void refresh()
    const poll = window.setInterval(() => { if (!inFlight.current && !document.hidden) void refresh() }, 2000)
    const visibility = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', visibility)
    return () => { active.current = false; window.clearInterval(poll); document.removeEventListener('visibilitychange', visibility) }
  }, [refresh])
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.max(0, performance.now() - clock.received)), 100)
    return () => window.clearInterval(timer)
  }, [clock])
  useEffect(() => {
    if (snapshot?.phase === 'playing') audio.controls.start()
    else audio.controls.lobby()
    return () => audio.controls.pause()
  }, [snapshot?.phase, audio.controls])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [snapshot?.phase, snapshot?.index])
  useEffect(() => {
    if (!snapshot) return
    const deadlines = [snapshot.revealUntil, snapshot.peekUntil].filter((value): value is number => typeof value === 'number' && value > snapshot.server_now)
    if (!deadlines.length) return
    const timer = window.setTimeout(() => { void refresh() }, Math.max(0, Math.min(...deadlines) - snapshot.server_now) + 30)
    return () => window.clearTimeout(timer)
  }, [snapshot, refresh])
  useEffect(() => {
    if (!snapshot) return
    const previous = previousPower.current
    const current = { used: snapshot.powerUpsUsed ?? 0, charges: snapshot.charges ?? 0 }
    previousPower.current = current
    if (previous && current.charges > previous.charges) audio.controls.playStreak()
    else if (previous && current.used > previous.used) audio.controls.playPowerUp()
  }, [snapshot, audio.controls])
  const send = async (input: Pending) => {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setPending(input); pendingRef.current = input; setError('')
    try {
      const next = await arcadeApi.command(input.run, input.action, input.id, input.command)
      if (!active.current) return
      apply(next); setPending(null); pendingRef.current = null
      if ((next.powerUpsUsed ?? 0) > (input.run.powerUpsUsed ?? 0) || (next.charges ?? 0) > (input.run.charges ?? 0)) { /* Dedicated cue follows the confirmed state change. */ }
      else if (next.feedback === 'found') audio.controls.playFound()
      else if (next.feedback === 'complete' || next.feedback === 'finish') audio.controls.playFinish()
      else if (next.feedback === 'miss' || next.feedback === 'incorrect') audio.controls.playWrong()
      else if (next.feedback === 'start') audio.controls.playStart()
      else audio.controls.playClick()
    } catch (problem) {
      if (!active.current) return
      if (problem instanceof PlayApiError && problem.status === 409) {
        const payload = problem.payload as { data?: ArcadeSnapshot; message?: string }
        if (payload.data) apply(payload.data)
        setPending(null); pendingRef.current = null; setError('Progres sudah disinkronkan. Coba tindakanmu lagi.')
      } else {
        if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
        if (problem instanceof PlayApiError && problem.status >= 400 && problem.status < 500) { setPending(null); pendingRef.current = null }
        setError(problem instanceof Error ? problem.message : 'Tindakan belum terkonfirmasi. Sambungkan kembali untuk mencoba ulang.')
      }
    } finally { inFlight.current = false; if (active.current) setBusy(false) }
  }
  const command = (action: Pending['action'], value?: ChallengeCommand) => {
    if (!snapshot || pending || busy) return
    void send({ run: snapshot, action, command: value, id: crypto.randomUUID() })
  }
  const remaining = snapshot?.deadline === null || !snapshot ? 0 : Math.max(0, snapshot.deadline - (clock.server + elapsed))
  const beepSecond = useRef<number | null>(null)
  useEffect(() => {
    const second = Math.ceil(remaining / 1000)
    if (snapshot?.phase === 'playing' && second > 0 && second <= 5 && second !== beepSecond.current) audio.controls.playBeep()
    beepSecond.current = second
  }, [remaining, snapshot?.phase, audio.controls])
  const replay = async () => {
    if (!snapshot || retrying) return
    setRetrying(true)
    try { const next = await arcadeApi.createRun(snapshot.pack_id, replayId.current, snapshot.version); onStart(next.id) }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'Putaran baru belum tersedia.') }
    finally { setRetrying(false) }
  }
  const q = snapshot?.question
  const viewNow = clock.received + elapsed
  const viewDeadline = (value: number | null | undefined) => value == null || !snapshot ? null : clock.received + value - snapshot.server_now
  const revealUntil = viewDeadline(snapshot?.revealUntil)
  const peekUntil = viewDeadline(snapshot?.peekUntil)
  const powerUpsEnabled = !!snapshot && snapshot.ruleset.endsWith('.v2')
  const run: ArcadeRun | null = snapshot ? {
    pack: { id: snapshot.pack_id, revision: snapshot.version, title: snapshot.title, description: '', questions: [snapshot.question] },
    seed: 0, ruleset: ARCADE_RULESET, puzzles: [snapshot.puzzle], decks: [snapshot.deck], orders: [snapshot.order],
    phase: snapshot.phase === 'expired' ? 'finished' : snapshot.phase, index: 0, found: snapshot.found, remainingMs: remaining, deadline: snapshot.deadline,
    results: snapshot.results, events: [], opened: revealUntil !== null && revealUntil <= viewNow ? [] : snapshot.opened, revealUntil, arrangement: snapshot.arrangement, fill: snapshot.fill, hintUsed: snapshot.hintUsed,
    streak: snapshot.streak ?? 0, charges: snapshot.charges ?? 0, powerUpsUsed: snapshot.powerUpsUsed ?? 0, roundPowerUpsUsed: snapshot.roundPowerUpsUsed ?? 0,
    wordHint: snapshot.wordHint ?? null, peekUntil, eliminatedChoices: snapshot.eliminatedChoices ?? [],
  } : null
  return <>
    <div className="am-topline"><span className="am-practice"><Icon name="game" />Kejar Rekor · {snapshot ? 'v' + snapshot.version : 'Arcade'}</span><div className="am-actions"><ArcadeSoundButton /><button type="button" className="ui-button" onClick={onLobby}><Icon name="arrowLeft" />Kembali ke lobby</button></div></div>
    {error && <div className="am-network" role="alert"><p>{error}</p>{login ? <a className="ui-button" href={playLoginUrl()}>Masuk kembali</a> : <button type="button" className="ui-button" disabled={busy} onClick={() => { if (pending) void send(pending); else void refresh() }}>{pending ? 'Kirim ulang tindakan' : 'Sambungkan kembali'}</button>}</div>}
    {!snapshot || !q || !run ? <p role="status">Memuat putaran tersimpan…</p> : snapshot.phase === 'ready' ? <section className="am-card am-intro"><div><span className="ws-eyebrow">Putaran siap · hasil tercatat</span><h1 ref={heading} tabIndex={-1}>{snapshot.title}</h1><p>{snapshot.count} soal berurutan. Waktu dimulai ketika kamu menekan mulai. Timer terus berjalan saat kamu meninggalkan tab.</p><p>{instructions(q)}</p><button type="button" className="ui-button ui-button-primary" disabled={busy || !!pending} onClick={() => command('start')}>Mulai putaran</button></div></section>
      : snapshot.phase === 'finished' || snapshot.phase === 'expired' ? <>
        <section className="am-card am-summary"><span className="ws-eyebrow">{snapshot.phase === 'finished' ? 'Hasil tersimpan' : 'Putaran kedaluwarsa'}</span><h1 ref={heading} tabIndex={-1}>{snapshot.phase === 'finished' ? 'Rekormu sudah tercatat!' : 'Mulai tantangan baru, yuk.'}</h1><p>{snapshot.title} · versi {snapshot.version}</p><strong className="am-final-score">{snapshot.score.toLocaleString('id-ID')}<small>{snapshot.phase === 'finished' ? 'POIN PUTARAN' : 'POIN SEMENTARA · TIDAK DIPERINGKATKAN'}</small></strong>{powerUpsEnabled && <p className="am-result-power">{run.powerUpsUsed} power-up dipakai · {run.charges} charge tersisa</p>}<ol className="am-round-list" aria-label="Hasil setiap soal">{snapshot.results.map((result, index) => <li key={result.questionId}><span className="am-number">{index + 1}</span><div><strong>{result.title}</strong><p>{QUESTION_LABELS[result.questionType]} · {result.found}/{result.total} tuntas{result.powerUpsUsed ? ` · ${result.powerUpsUsed} bantuan` : ''}</p></div><strong>+{result.score}</strong></li>)}</ol><button type="button" className="ui-button ui-button-primary" disabled={retrying} onClick={() => { void replay() }}>{retrying ? 'Menyiapkan…' : 'Main lagi, kejar rekor'}</button></section>
        {snapshot.phase === 'finished' && <ArcadeLeaderboard packId={snapshot.pack_id} title={snapshot.title} version={snapshot.version} />}
      </> : snapshot.phase === 'round-result' ? <section className="am-card am-summary"><span className="ws-eyebrow">Soal {snapshot.index + 1} / {snapshot.count}</span><h1 ref={heading} tabIndex={-1}>{snapshot.results.at(-1)?.status === 'complete' ? 'Tantangan ditaklukkan!' : snapshot.results.at(-1)?.status === 'timeout' ? 'Waktu habis. Terus berjuang!' : 'Belum tepat. Lanjutkan!'}</h1><p>{q.title}</p><strong className="am-final-score">+{snapshot.results.at(-1)?.score}<small>POIN SOAL INI</small></strong>
        {(q.type === 'multiple-choice' || q.type === 'image-quiz') && <p>Jawaban benar: <strong>{q.options[q.answer]}</strong></p>}
        {powerUpsEnabled && <p className="am-result-power">Streak {run.streak}/3 · {run.charges}/3 charge · {snapshot.results.at(-1)?.powerUpsUsed ?? 0} bantuan pada soal ini</p>}
        <p>Total sementara: {snapshot.score.toLocaleString('id-ID')} poin. Waktu soal berikutnya dimulai setelah lanjut.</p><button type="button" className="ui-button ui-button-primary" disabled={busy || !!pending} onClick={() => command('next')}>{snapshot.index + 1 < snapshot.count ? 'Lanjut ke soal ' + (snapshot.index + 2) : 'Simpan dan lihat hasil'}</button>
      </section> : <>
        <div className="ws-round-heading"><div><span className="ws-eyebrow">Soal {snapshot.index + 1} / {snapshot.count} · {QUESTION_LABELS[q.type]}</span><h1 ref={heading} tabIndex={-1}>{q.title}</h1></div><strong className="am-score">{snapshot.score}<small>POIN TERKUMPUL</small></strong></div>
        <section className="ws-board-panel am-online-board"><div className="ws-board-toolbar"><span className={'ws-timer' + (remaining <= 10_000 ? ' am-timer-urgent' : '')} aria-label={'Sisa waktu ' + Math.ceil(remaining / 1000) + ' detik'}><Icon name="clock" />{formatTime(Math.ceil(remaining / 1000) * 1000)}</span><span className="ws-counter">{snapshot.found.length} / {snapshot.units} tuntas</span></div><p id="arcade-board-help">{instructions(q)}</p><ArcadePowerUps run={run} now={viewNow} enabled={powerUpsEnabled} disabled={busy || !!pending || remaining === 0} onUse={() => command('challenge', { kind: 'power-up' })} />
          {q.type === 'word-search' && <ul className="ws-word-list am-online-words" aria-label="Daftar kata">{q.words.map((word) => <li key={word} className={snapshot.found.includes(word) ? 'is-found' : ''}><span>{word}</span><Icon name={snapshot.found.includes(word) ? 'check' : 'search'} /><span className="ws-sr-only">{snapshot.found.includes(word) ? 'Ditemukan' : 'Belum ditemukan'}</span></li>)}</ul>}
          <fieldset className="am-online-input" disabled={busy || !!pending || remaining === 0} aria-busy={busy}><ArcadeChallenge key={q.id} run={run} now={viewNow} presentation={snapshot.presentation} onAction={(value) => command('challenge', value)} /></fieldset><p className="ws-feedback" role="status">{pending && !busy ? 'Tindakan menunggu konfirmasi. Coba kirim ulang.' : busy ? 'Memeriksa…' : remaining === 0 ? 'Menyinkronkan hasil waktu habis…' : snapshot.feedback === 'found' ? 'Benar! Teruskan.' : snapshot.feedback === 'miss' ? 'Belum tepat, coba lagi.' : snapshot.feedback === 'hint' ? 'Clue terbuka · hasil soal dikurangi 50 poin.' : snapshot.feedback === 'power-up' ? 'Bantuan aktif. Waktu tetap berjalan.' : 'Ayo kejar waktunya!'}</p></section>
      </>}
  </>
}
