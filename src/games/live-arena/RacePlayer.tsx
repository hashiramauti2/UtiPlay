import { useEffect, useRef, useState, type ReactNode } from 'react'
import { liveApi, liveImageUrl, type LiveSnapshot, type RaceMutation } from '../../services/live-api'
import { PlayApiError, playLoginUrl } from '../../services/play-api'
import { ArcadePlayLayout } from '../arcade/ArcadePlayLayout'
import { ArcadeAudioProvider } from '../arcade/ArcadeAudio'
import { ReadMore } from '../arcade/ArenaContent'
import { ARCADE_RULESET, type ArcadeRun, type ChallengeCommand } from '../arcade/engine'
import { GameDialog } from '../shared/GameDialog'
import '../word-search/word-search.css'
import '../arcade/arcade-mode.css'

type Props = { snapshot: LiveSnapshot; connected: boolean; accept: (snapshot: LiveSnapshot) => void; refresh: () => Promise<void>; serverNow: (now?: number) => number; connectionMessage: ReactNode }

export function RacePlayer({ snapshot, connected, accept, refresh, serverNow, connectionMessage }: Props) {
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ranking, setRanking] = useState(false)
  const [pending, setPending] = useState<RaceMutation | null>(null)
  const sending = useRef(false)
  const state = snapshot.race!
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(timer) }, [])
  useEffect(() => {
    const at = state.autoAdvanceAt ?? state.revealUntil
    if (at == null || at <= state.server_now) return
    const timer = setTimeout(() => { void refresh() }, Math.max(0, at - serverNow()) + 30)
    return () => clearTimeout(timer)
  }, [state.autoAdvanceAt, state.revealUntil, state.server_now, refresh, serverNow])
  const send = async (body: RaceMutation) => {
    if (sending.current || !connected) return
    sending.current = true; setBusy(true); setError(''); setPending(body)
    try { accept(await liveApi.raceCommand(snapshot.id, body)); setPending(null) }
    catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Tindakan belum terkonfirmasi.')
      if (problem instanceof PlayApiError && problem.status >= 400 && problem.status < 500) setPending(null)
      await refresh()
    } finally { sending.current = false; setBusy(false) }
  }
  const action = (command: ChallengeCommand) => {
    if (!busy && !pending && connected) void send({ command_id: crypto.randomUUID(), sequence: state.sequence, round: state.index, action: 'challenge', command })
  }
  const current = serverNow(now)
  const remaining = Math.max(0, Math.min(state.deadline ?? current, snapshot.deadline ?? current) - current)
  const question = { ...state.question }
  if ('imageUrl' in question && question.imageUrl) question.imageUrl = liveImageUrl(question.imageUrl)
  const run: ArcadeRun = {
    pack: { id: snapshot.id, revision: 1, title: snapshot.title, description: '', questions: [question] },
    seed: 0, ruleset: ARCADE_RULESET, puzzles: [state.puzzle], decks: [state.deck], orders: [state.order],
    phase: state.phase === 'expired' || state.phase === 'abandoned' ? 'finished' : state.phase, index: 0, found: state.found, remainingMs: remaining, deadline: state.deadline,
    results: state.results, events: [], opened: state.opened, revealUntil: state.revealUntil, arrangement: state.arrangement, fill: state.fill, hintUsed: state.hintUsed,
    streak: state.streak ?? 0, charges: state.charges ?? 0, powerUpsUsed: state.powerUpsUsed ?? 0, roundPowerUpsUsed: state.roundPowerUpsUsed ?? 0, mistakes: 0, memoryPenalty: false,
    budgetSeconds: state.timer_seconds ?? undefined, autoAdvanceAt: state.autoAdvanceAt, wordHint: state.wordHint ?? null, peekUntil: state.peekUntil ?? null, eliminatedChoices: state.eliminatedChoices ?? [],
  }
  const roundResult = state.phase === 'round-result'
  const power = ['arcade.competitive.v2', 'arcade.competitive.v3', 'arcade.competitive.v4', 'arcade.competitive.v5'].includes(state.ruleset)
  const result = roundResult ? <div className="am-summary"><h1>{state.results.at(-1)?.status === 'complete' ? 'Tantangan ditaklukkan!' : state.results.at(-1)?.status === 'timeout' ? 'Waktu soal habis' : 'Belum tepat'}</h1><strong className="am-final-score">+{state.results.at(-1)?.score}<small>POIN RACE</small></strong><p>Soal berikutnya dimulai otomatis. Batas sesi tetap berjalan.</p></div> : undefined
  return <ArcadeAudioProvider>
    <ArcadePlayLayout competitive modeLabel="Arcade Race" confirmExit={false} run={run} now={current} remaining={remaining} score={state.score} index={state.index} count={snapshot.count} presentation={state.presentation} powerEnabled={power} blocked={busy || !!pending || !connected} onAction={action} onExit={() => setRanking(true)} exitLabel="Ranking sesi" result={result} resultAction={result ? <button className="ui-button" onClick={() => setRanking(true)}>Ranking sesi</button> : undefined}
      feedback={busy ? 'Memeriksa…' : state.feedback === 'found' ? 'Benar! Teruskan.' : state.feedback === 'miss' ? 'Belum tepat, coba lagi.' : `Sisa sesi ${Math.max(0, Math.ceil(((snapshot.deadline ?? current) - current) / 1000))} detik · Tanpa jeda individual`}
      network={error || !connected || pending ? <><ReadMore title="Status koneksi Race" label="Status koneksi"><p>{error}</p>{connectionMessage}</ReadMore>{pending && <button className="ui-button" disabled={busy || !connected} onClick={() => { void send(pending) }}>Kirim ulang tindakan</button>}{!connected && <><button className="ui-button" onClick={() => { void refresh() }}>Hubungkan ulang</button><a href={playLoginUrl()}>Masuk ke akun</a></>}</> : undefined} />
    {ranking && <GameDialog title="Ranking sesi Race" onClose={() => setRanking(false)}><p>Timer soal dan sesi tetap berjalan. Hasil ini terpisah dari leaderboard solo.</p><ol>{snapshot.participants.map(player => <li key={player.id}>#{player.rank} {player.name}{player.is_me ? ' (Kamu)' : ''} · {player.score} poin · {player.completed ?? 0}/{snapshot.count} soal · {player.finished ? 'Selesai' : 'Bermain'}</li>)}</ol></GameDialog>}
  </ArcadeAudioProvider>
}
