import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { GameViewport } from '../shared/GameViewport'
import { GameDialog } from '../shared/GameDialog'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { usePhoneLayout } from '../shared/use-phone-layout'
import { GameReadingContext } from '../shared/game-reading-context'
import { formatTime } from '../word-search/engine'
import { ArcadeChallenge } from './ArcadeChallenge'
import { ArcadePowerUps } from './ArcadePowerUps'
import { PagedGrid } from './ArenaContent'
import { useArcadeAudio } from './arcade-audio'
import { FLOW_LABELS, instructions, QUESTION_LABELS, totalUnits, type ArcadeRun, type ChallengeCommand } from './engine'
import type { ArcadePresentation } from '../../services/arcade-api'
import './arcade-play.css'
import './multiple-choice.css'
import './image-quiz.css'
import './true-false.css'
import './audio-quiz.css'
import './arcade-phone.css'
import './arcade-board-skin.css'

type Props = {
  run: ArcadeRun; now: number; remaining: number; score: number; index: number; count: number
  competitive?: boolean; powerEnabled?: boolean; assessment?: boolean; blocked?: boolean; sending?: boolean; feedback: string; network?: ReactNode; networkOverlay?: ReactNode
  presentation?: ArcadePresentation; onAction: (command: ChallengeCommand) => void
  onPause?: () => void; onResume?: () => void; onExit: () => void; exitLabel: string
  result?: ReactNode; resultAction?: ReactNode
  modeLabel?: string
  confirmExit?: boolean
  onReleaseAssessment?: () => void
  onRefresh?: () => Promise<void>
}

export function ArcadePlayLayout({ run, now, remaining, score, index, count, competitive = false, powerEnabled = true, assessment = false, blocked = false, sending = false, feedback, network, networkOverlay, presentation, onAction, onPause, onResume, onExit, exitLabel, result, resultAction, modeLabel, confirmExit = true, onReleaseAssessment, onRefresh }: Props) {
  const [menuAt, setMenuAt] = useState<{ question: string; result: boolean } | null>(null)
  const [mediaRevision, setMediaRevision] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const inline = usePhoneLayout()
  const audio = useArcadeAudio()
  const fullscreen = useGameFullscreen()
  const showFullscreen = !assessment || fullscreen.supported
  const { confirm } = useUi()
  const q = run.pack.questions[run.index]
  const paused = run.phase === 'paused'
  const heading = useRef<HTMLHeadingElement>(null)
  const resultStage = useRef<HTMLElement>(null)
  const isResult = Boolean(result)
  const multipleChoice = q.type === 'multiple-choice' || q.type === 'true-false'
  useEffect(() => {
    const target = isResult ? resultStage.current?.querySelector('h1') : heading.current
    if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }) }
  }, [q.id, run.phase, isResult])
  const exit = async () => {
    if (confirmExit && competitive && !result && !await confirm({ title: 'Kembali ke lobby?', message: 'Progres tersimpan. Waktu soal tetap berjalan saat kamu meninggalkan putaran.', confirmLabel: 'Kembali ke lobby', cancelLabel: 'Lanjut bermain' })) return
    onExit()
  }
  const refreshScreen = async () => {
    if (!onRefresh || blocked || refreshing) return
    setRefreshing(true)
    setMediaRevision(Date.now())
    try { await onRefresh() }
    finally { setRefreshing(false) }
  }
  return <GameViewport className={`arcade-play${inline ? ' ap-phone' : ''} ap-type-${q.type}${q.type === 'true-false' ? ' ap-type-multiple-choice' : ''}${result ? ' ap-result-mode' : ''}`} label="Arena Arcade">
    <header className="ap-header">
      <button type="button" className="ws-icon-button" aria-label={exitLabel} onClick={() => { void exit() }}><Icon name="arrowLeft" /></button>
      <Brand variant={multipleChoice ? 'landscape' : 'mark'} className="ap-brand" linked={false} />
      <div className="ap-heading"><span>{modeLabel ?? (run.pack.flow ? FLOW_LABELS[run.pack.flow.mode] : competitive ? 'Kejar Rekor' : 'Latihan Arcade')}{!multipleChoice && ` · ${index + 1}/${count}`}</span><h1 ref={heading} tabIndex={-1} className={multipleChoice ? 'ws-sr-only' : undefined}>{q.title}</h1></div>
      {multipleChoice && <span className="mc-round">{index + 1} / {count}</span>}
      {multipleChoice && !assessment && <strong className="ap-score mc-score"><Icon name="trophy" />{score.toLocaleString('id-ID')}<span> poin</span></strong>}
      {showFullscreen && <button type="button" className="ws-icon-button ap-fullscreen" aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} aria-pressed={fullscreen.active} disabled={fullscreen.pending} onClick={() => { void fullscreen.toggle() }}><Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} /></button>}
      {onRefresh && <button type="button" className="ws-icon-button ap-refresh" aria-label="Muat ulang layar" title="Muat ulang layar" aria-busy={refreshing} disabled={blocked || refreshing} onClick={() => { void refreshScreen() }}><Icon name="refresh" /></button>}
      <button type="button" className="ws-icon-button" aria-label="Menu dan cara main" onClick={() => { if (!competitive && !paused && !result) onPause?.(); setMenuAt({ question: q.id, result: isResult }) }}><Icon name="help" /></button>
    </header>
    <div className="ap-hud">
      <span className={`ws-timer${remaining <= 10_000 && !result ? ' am-timer-urgent' : ''}`} aria-label={`Sisa waktu ${Math.ceil(remaining / 1000)} detik`}><Icon name="clock" />{formatTime(Math.ceil(remaining / 1000) * 1000)}</span>
      {!assessment && <span className="ap-unit">{run.found.length}/{totalUnits(q)}<span> tuntas</span></span>}
      {!multipleChoice && !assessment && <strong className="ap-score">{q.type === 'image-quiz' && <Icon name="trophy" />}{score.toLocaleString('id-ID')}<span> poin</span></strong>}
      <div className="ap-time-track" aria-hidden="true"><span style={{ width: `${Math.min(100, remaining / ((run.budgetSeconds ?? (run.pack.flow && run.pack.flow.mode !== 'learn' ? q.stageSeconds ?? run.pack.flow.seconds : q.seconds)) * 1000) * 100)}%` }} /></div>
    </div>
    {result ? <section ref={resultStage} className="ap-stage ap-result arcade-scrollbar">{result}</section> : <section className={`ap-stage${q.type === 'word-search' ? ' ap-stage-word' : ''}`} aria-label={`Tantangan ${QUESTION_LABELS[q.type]}`}>
      <fieldset key={q.id} className="ap-input arcade-scrollbar" disabled={blocked || paused || remaining <= 0} aria-busy={blocked} inert={paused} aria-hidden={paused || undefined}>
        <GameReadingContext.Provider value={{ inline, allowed: !paused && !blocked && remaining > 0, clock: competitive ? `Waktu tetap berjalan · ${formatTime(Math.ceil(remaining / 1000) * 1000)}` : '', mediaRevision }}>
          <ArcadeChallenge run={run} now={now} presentation={presentation} onAction={onAction} />
        </GameReadingContext.Provider>
      </fieldset>
      {q.type === 'word-search' && <aside className="ap-targets" inert={paused} aria-hidden={paused || undefined}><h2>Kata incaranmu</h2><div className="ws-word-list" role="list" aria-label="Daftar kata"><PagedGrid sideControls="wide" label="daftar kata" minWidth={q.words.some((word) => word.length > 8) ? 160 : 88} rowHeight={30} maxColumns={3} items={q.words.map((word) => ({ key: word, content: <div role="listitem" className={run.found.includes(word) ? 'is-found' : ''}><span>{word}</span><Icon name={run.found.includes(word) ? 'check' : 'search'} /><span className="ws-sr-only">{run.found.includes(word) ? 'Ditemukan' : 'Belum ditemukan'}</span></div> }))} /></div></aside>}
      {paused && <div className="ap-pause"><Icon name="pause" /><h2>Tarik napas sebentar.</h2><p>Latihan dijeda. Waktu dan progresmu tetap aman.</p><button type="button" className="ui-button ui-button-primary" onClick={() => { audio.controls.start(); onResume?.() }}>Lanjut bermain</button></div>}
    </section>}
    {sending && !networkOverlay && <div className="ap-sending-pill" role="status">Mengirim jawaban ke server…</div>}
    {networkOverlay && <div className="ap-network-overlay">{networkOverlay}</div>}
    <footer className={`ap-footer${network ? ' has-network' : ''}`}>
      {network && <div className="ap-network">{network}</div>}
      <p className={`ws-feedback${q.type === 'image-quiz' && !paused && !fullscreen.error && feedback === instructions(q, run.pack.flow, run.accuracyScoring) ? ' iq-default-feedback' : ''}`} role="status">{fullscreen.error || (paused ? 'Permainan dijeda.' : refreshing && !blocked ? 'Memuat ulang layar…' : feedback)}</p>
      {resultAction ?? (assessment ? null : <div className="ap-controls"><ArcadePowerUps compact run={run} now={now} enabled={powerEnabled} disabled={blocked || remaining <= 0} onUse={() => onAction({ kind: 'power-up' })} />{onPause && <button type="button" className="ws-icon-button" aria-label={paused ? 'Lanjutkan permainan' : 'Jeda permainan'} onClick={paused ? onResume : onPause}><Icon name={paused ? 'play' : 'pause'} /></button>}</div>)}
    </footer>
    <p className="ws-sr-only" id="arcade-board-help">{q.type === 'word-search' ? 'Seret huruf awal ke akhir, atau ketuk keduanya. Keyboard: panah dan Enter. Esc membatalkan pilihan.' : instructions(q, run.pack.flow, run.accuracyScoring)}</p>
    {menuAt?.question === q.id && menuAt.result === isResult && <GameDialog title="Menu dan cara main" onClose={() => setMenuAt(null)}>
      <p><strong>{q.title}</strong> · {QUESTION_LABELS[q.type]}</p><p>{instructions(q, run.pack.flow, run.accuracyScoring)}</p>
      <p>{feedback}</p>
      <p>{result && run.autoAdvanceAt != null ? 'Soal berikutnya berjalan otomatis. Waktu tetap berjalan.' : result && run.pack.flow && run.pack.flow.mode !== 'learn' ? run.deadline != null ? 'Timer tetap berjalan. Lanjut otomatis.' : 'Babak selesai. Mulai babak berikutnya saat siap.' : result ? 'Soal selesai. Waktu soal berikutnya dimulai setelah menekan lanjut.' : competitive ? `Waktu tetap berjalan · ${formatTime(Math.ceil(remaining / 1000) * 1000)} tersisa.` : 'Latihan dijeda saat membuka menu. Tutup menu, lalu lanjut bermain.'}</p>
      {assessment ? <p>Waktu hanya menentukan posisi di Papan Rekor. Bonus waktu, petunjuk, dan power-up tidak aktif. Pembahasan mengikuti kebijakan guru.</p> : <>{run.pack.flow && run.pack.flow.mode !== 'learn' && <p>Setiap 3 soal tuntas beruntun memberi +{run.pack.flow.bonusSeconds} detik, maksimal +{run.pack.flow.bonusCapSeconds} detik satu putaran. Pembahasan dibuka setelah putaran selesai.</p>}{powerEnabled ? <p>3 soal tuntas berturut-turut = 1 charge. Maksimal 3. Bantuan menghabiskan 1 charge. Petunjuk Cari Kata menandai huruf awal; intip Memory membuka kartu sebentar; Matching menghubungkan satu pasangan; 50:50 menyisakan dua pilihan.</p> : <p>Aturan versi ini belum memakai power-up.</p>}</>}
      <div className="am-actions"><button type="button" className="ui-button" disabled={audio.unavailable} aria-pressed={!audio.muted} onClick={audio.toggle}><Icon name={audio.muted ? 'volumeOff' : 'volume'} />{audio.unavailable ? 'Suara tidak tersedia' : audio.muted ? 'Suara mati' : 'Suara aktif'}</button>{showFullscreen && <button type="button" className="ui-button" disabled={fullscreen.pending} onClick={() => { void fullscreen.toggle() }}><Icon name="fullscreen" />{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</button>}</div>
      {onReleaseAssessment && <button type="button" className="ui-button" disabled={blocked} onClick={onReleaseAssessment}>Lepaskan sesi perangkat ini</button>}
    </GameDialog>}
  </GameViewport>
}
