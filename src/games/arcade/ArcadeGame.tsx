import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { AppHeader } from '../../ui/AppHeader'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { StudioLink } from '../../auth/StudioLink'
import { canAccessStudio } from '../../auth/studio-access'
import { playApi, playLoginUrl } from '../../services/play-api'
import { ArcadeAudioProvider } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { ArcadeLobby } from './ArcadeLobby'
import { AnswerReview, ArcadeReview } from './ArcadeReview'
import { GameDialog } from '../shared/GameDialog'
import { sharedArcadeTime, FLOW_LABELS } from './engine'
import { ArcadeOnline } from './ArcadeOnline'
import { ArcadePlayLayout } from './ArcadePlayLayout'
import { GameViewport } from '../shared/GameViewport'
import { usePracticeNavigation } from './use-practice-navigation'
import { loadArcadeDrafts } from './drafts'
import { QUESTION_LABELS, SAMPLE_ARCADE_PACK, SAMPLE_MIXED_PACK, SAMPLE_TRUE_FALSE_PACK, applyChallenge, createArcadeRun, instructions, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, startArcadeRound, tickArcade, totalUnits, unitLabel, type ArcadePack, type ArcadeRun, type ChallengeCommand } from './engine'
import { fireArcadeConfetti } from './arcade-fx'
import '../word-search/word-search.css'
import '../../landing/landing.css'
import './arcade-mode.css'
import './arcade-lobby.css'

type Action = { type: 'start' | 'tick' | 'pause' | 'resume' | 'next'; now: number } | { type: 'challenge'; now: number; command: ChallengeCommand }
type ViewState = { run: ArcadeRun; now: number; message: string }
function reducer(state: ViewState, action: Action): ViewState {
  const { run } = state
  let next = run
  let message = state.message
  switch (action.type) {
    case 'start': next = startArcadeRound(run, action.now); break
    case 'tick': next = tickArcade(run, action.now); if (next.index !== run.index) message = instructions(next.pack.questions[next.index], next.pack.flow); break
    case 'pause': next = pauseArcade(run, action.now); break
    case 'resume': next = resumeArcade(run, action.now); break
    case 'next': next = nextArcadeRound(run, action.now); message = instructions(next.pack.questions[next.index], next.pack.flow); break
    case 'challenge': {
      next = applyChallenge(run, action.command, action.now)
      const question = run.pack.questions[run.index]
      if (next.powerUpsUsed > run.powerUpsUsed) {
        message = question.type === 'word-search' ? `Huruf awal ${next.wordHint?.word} ditandai. Temukan kata itu!` : question.type === 'memory' ? 'Intip aktif. Ingat letak kartu; waktu tetap berjalan.' : question.type === 'matching' ? 'Satu pasangan dibantu. Waktu tetap berjalan.' : '50:50 aktif. Pilih dari dua jawaban yang tersisa.'
      } else if (next.found.length > run.found.length) {
        if (sharedArcadeTime(run)) message = 'Benar! Teruskan.'
        else message = question.type === 'word-search' ? `${next.found.at(-1)} ditemukan! +10 detik.` : question.type === 'memory' ? 'Pasangan ditemukan! +5 detik.' : question.type === 'matching' ? 'Pasangan benar! +3 detik.' : 'Benar! Lanjutkan tantangannya.'
      } else if (next.events.at(-1)?.type === 'miss') message = 'Belum tepat. Periksa lagi dan coba susunan atau pasangan lain.'
      else if (action.command.kind === 'hint') message = 'Clue dibuka. Hasil soal ini dikurangi 50 poin, minimal 0.'
      else if (action.command.kind === 'word') message = 'Pilih kata yang belum ditemukan, dalam satu garis lurus.'
      else message = instructions(question, run.pack.flow)
      break
    }
  }
  return { run: next, now: action.now, message }
}

export function ArcadeGame(props: { previewPack?: ArcadePack; onExit?: () => void }) {
  return <ArcadeAudioProvider>{props.previewPack ? <GameViewport className="game-preview" label="Preview Arcade"><ArcadePractice {...props} /></GameViewport> : <ArcadePage />}</ArcadeAudioProvider>
}

function ArcadePage() {
  const [route, setRoute] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return { run: params.get('run'), pack: params.get('pack'), practice: params.has('demo') || params.has('draft') }
  })
  const navigate = (values: { run: string | null; pack: string | null; practice: boolean }, demo?: string) => {
    const url = new URL(window.location.href)
    for (const key of ['run', 'pack', 'demo', 'draft']) url.searchParams.delete(key)
    if (values.run) url.searchParams.set('run', values.run)
    if (values.pack) url.searchParams.set('pack', values.pack)
    if (demo) url.searchParams.set('demo', demo)
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    setRoute(values)
  }
  if (route.practice) return <ArcadePractice />
  return <div className={`ws-shell arcade-scrollbar arcade-mode${route.run ? '' : ' am-hub-shell'}`}><a className="skip-link" href="#arcade-content">Lewati ke permainan</a><AppHeader current="games" /><main className={`ws-main${route.run ? '' : ' am-hub-main'}`} id="arcade-content">
    {route.run ? <ArcadeOnline key={route.run} runId={route.run} onLobby={() => navigate({ run: null, pack: route.pack, practice: false })} onStart={(id) => navigate({ ...route, run: id })} /> : <ArcadeLobby selectedId={route.pack} onStart={(id) => navigate({ run: id, pack: new URLSearchParams(window.location.search).get('pack'), practice: false })} onPractice={(sample) => navigate({ run: null, pack: null, practice: true }, sample)} />}
  </main></div>
}

function ArcadePractice({ previewPack, onExit }: { previewPack?: ArcadePack; onExit?: () => void }) {
  const params = new URLSearchParams(window.location.search)
  const draftId = previewPack ? null : params.get('draft')
  const [source, setSource] = useState<{ pack: ArcadePack | null; error: string | null; login: boolean }>(() => ({ pack: previewPack ?? (draftId === null ? params.get('demo') === 'words' ? SAMPLE_ARCADE_PACK : params.get('demo') === 'truth' ? SAMPLE_TRUE_FALSE_PACK : SAMPLE_MIXED_PACK : null), error: null, login: false }))
  const [attempt, setAttempt] = useState(0)
  const [replay, setReplay] = useState(0)
  useEffect(() => {
    if (draftId === null) return
    let active = true
    void playApi.session().then((session) => {
      if (!active) return
      if (!canAccessStudio(session)) { setSource({ pack: null, error: 'Masuk dengan akun pembuat yang memiliki akses Studio untuk membuka draf ini.', login: !session }); return }
      const pack = loadArcadeDrafts(session!.id).find((item) => item.id === draftId)
      setSource({ pack: pack ?? null, error: pack ? null : 'Draf tidak ditemukan pada akun dan browser ini. Buka dari Studio tempat draf dibuat.', login: false })
    }).catch(() => { if (active) setSource({ pack: null, error: 'Draf belum dapat dibuka. Periksa layanan akun dan penyimpanan browser, lalu coba lagi.', login: false }) })
    return () => { active = false }
  }, [draftId, attempt])
  const chooseSample = (pack: ArcadePack) => {
    setSource({ pack, error: null, login: false })
    const url = new URL(window.location.href)
    if (pack.id === SAMPLE_ARCADE_PACK.id) url.searchParams.set('demo', 'words')
    else if (pack.id === SAMPLE_TRUE_FALSE_PACK.id) url.searchParams.set('demo', 'truth')
    else url.searchParams.set('demo', 'mixed')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
  }
  return <div className={`ws-shell arcade-scrollbar arcade-mode${previewPack ? ' arcade-mode-embedded' : ''}`}>
    {!previewPack && <><a className="skip-link" href="#arcade-content">Lewati ke permainan</a><AppHeader current="games" /></>}
    <main className="ws-main" id="arcade-content">
      {source.pack
        ? <ArcadeSession key={`${source.pack.id}-${source.pack.revision}-${replay}`} pack={source.pack} onExit={onExit} onReplay={() => setReplay((value) => value + 1)} onChooseSample={!previewPack && draftId === null ? chooseSample : undefined} />
        : <section className="am-card am-intro"><h1>{source.error ? 'Draf belum terbuka' : 'Memuat draf Arcade…'}</h1>{source.error && <><p role="alert">{source.error}</p><div className="am-actions">{source.login ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk ke UtiPlay</a> : <button type="button" className="ui-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button>}<a className="ui-button" href="/?view=studio&game=arcade">Buka Studio Arcade</a></div></>}</section>}
    </main>
  </div>
}

function ArcadeSession({ pack, onExit, onReplay, onChooseSample }: { pack: ArcadePack; onExit?: () => void; onReplay: () => void; onChooseSample?: (pack: ArcadePack) => void }) {
  const [{ run, now, message }, dispatch] = useReducer(reducer, pack, (input) => ({ run: createArcadeRun(input), now: Date.now(), message: instructions(input.questions[0], input.flow) }))
  const audio = useArcadeAudio()
  const [reviewOpen, setReviewOpen] = useState(false)
  const { confirm, leavePage } = useUi()
  const heading = useRef<HTMLHeadingElement>(null)
  const active = run.phase === 'playing' || run.phase === 'paused'
  const pause = useCallback(() => dispatch({ type: 'pause', now: Date.now() }), [])
  const resume = useCallback(() => dispatch({ type: 'resume', now: Date.now() }), [])
  const approveNavigation = usePracticeNavigation(!onExit && (active || run.phase === 'round-result'), run.phase === 'playing', pause, resume)
  const question = run.pack.questions[run.index]
  const remainingMs = remainingTime(run, now)
  const totalScore = run.results.reduce((total, result) => total + result.score, 0)
  const lastEvent = run.events.at(-1)
  const previousPower = useRef({ used: run.powerUpsUsed, charges: run.charges })
  useEffect(() => {
    if (run.phase !== 'playing' && !(run.phase === 'round-result' && run.autoAdvanceAt != null)) {
      if (run.phase === 'paused' || run.phase === 'finished') audio.controls.pause()
      else if (run.phase === 'round-result') audio.controls.start()
      else audio.controls.lobby()
      return
    }
    audio.controls.start()
    const interval = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 100)
    const hide = () => { if (document.hidden) dispatch({ type: 'pause', now: Date.now() }) }
    document.addEventListener('visibilitychange', hide)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', hide) }
  }, [run.phase, run.autoAdvanceAt, audio.controls])
  useEffect(() => {
    const powerUsed = run.powerUpsUsed > previousPower.current.used
    const chargeEarned = run.charges > previousPower.current.charges
    previousPower.current = { used: run.powerUpsUsed, charges: run.charges }
    if (chargeEarned) { audio.controls.playStreak(); fireArcadeConfetti('streak'); return }
    if (powerUsed) { audio.controls.playPowerUp(); return }
    if (lastEvent?.type === 'found') audio.controls.playFound()
    if (lastEvent?.type === 'complete') { audio.controls.playFound(); fireArcadeConfetti('round') }
    if (lastEvent?.type === 'miss' || lastEvent?.type === 'incorrect') audio.controls.playWrong()
  }, [lastEvent, run.powerUpsUsed, run.charges, audio.controls])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (run.phase === 'finished') {
      audio.controls.playFinish()
      fireArcadeConfetti('finish')
      heading.current?.scrollIntoView({ block: 'start' })
    }
  }, [run.phase, run.index, audio.controls])
  const start = () => { audio.controls.start(true); audio.controls.playStart(); dispatch({ type: 'start', now: Date.now() }) }
  const exitPreview = async () => {
    const wasPlaying = run.phase === 'playing'
    if (wasPlaying) pause()
    if (!active && run.phase !== 'round-result' || await confirm({ title: 'Keluar dari latihan?', message: 'Progres putaran ini akan hilang. Paketmu tetap tersedia.', confirmLabel: 'Keluar latihan', cancelLabel: 'Lanjut bermain' })) {
      if (onExit) onExit()
      else { approveNavigation(); leavePage('/#games') }
    }
    else if (wasPlaying) { audio.controls.start(); resume() }
  }
  if (active || run.phase === 'round-result') {
    const last = run.results.at(-1)
    const result = run.phase === 'round-result' && last ? <div className="am-summary">
      <span className="ws-eyebrow">{pack.flow ? FLOW_LABELS[pack.flow.mode] + ' · ' : ''}Soal {run.index + 1} / {pack.questions.length}</span>
      <h1>{last.status === 'complete' ? question.type === 'word-search' ? 'Papan ditaklukkan!' : 'Tantangan ditaklukkan!' : last.status === 'incorrect' ? 'Belum tepat. Terus berjuang!' : last.score > 0 ? 'Waktu habis. Tetap dapat poin!' : 'Waktu habis. Terus berjuang!'}</h1>
      <strong className="am-final-score">+{last.score}<small>POIN SOAL INI</small></strong>
      <dl className="am-result-stats"><div><dt>Bagian tuntas</dt><dd>{run.found.length}/{totalUnits(question)} {unitLabel(question)}</dd></div><div><dt>Sisa waktu</dt><dd>{Math.floor(last.remainingMs / 1000)} detik</dd></div><div><dt>Total sementara</dt><dd>{totalScore} poin</dd></div></dl>
      <p className="am-result-power">Streak {run.streak}/3 · {run.charges}/3 charge · {last.powerUpsUsed ?? 0} bantuan pada soal ini</p>{!sharedArcadeTime(run) && <AnswerReview question={question} />}
    </div> : undefined
    return <ArcadePlayLayout run={run} now={now} remaining={remainingMs} score={totalScore} index={run.index} count={pack.questions.length} feedback={message} onAction={(command) => dispatch({ type: 'challenge', command, now: Date.now() })} onPause={pause} onResume={() => { audio.controls.start(); resume() }} onExit={() => { void exitPreview() }} exitLabel={onExit ? 'Kembali ke editor' : 'Koleksi game'} result={result}
      resultAction={result && run.autoAdvanceAt != null ? <span role="status">Lanjut otomatis…</span> : result ? <button type="button" className="ui-button ui-button-primary" onClick={() => dispatch({ type: 'next', now: Date.now() })}>{pack.flow?.mode === 'staged' && run.index + 1 < pack.questions.length ? 'Mulai babak berikutnya' : run.index + 1 < pack.questions.length ? 'Lanjut ke soal ' + (run.index + 2) : 'Lihat hasil putaran'}<Icon name="arrowRight" /></button> : undefined} />
  }
  return <>
    <div className="am-topline"><span className="am-practice"><Icon name="game" />Latihan Arcade</span><div className="am-actions"><button type="button" className="ui-button" disabled={audio.unavailable} aria-pressed={!audio.muted && !audio.unavailable} onClick={audio.toggle}><Icon name={audio.muted ? 'volumeOff' : 'volume'} />{audio.unavailable ? 'Suara tidak tersedia' : audio.muted ? 'Suara mati' : 'Suara aktif'}</button>{onExit ? <button type="button" className="ui-button" onClick={() => { void exitPreview() }}>Kembali ke editor</button> : <a className="ui-button" href="/#games"><Icon name="arrowLeft" />Koleksi game</a>}</div></div>
    {run.phase === 'ready' ? <>
      {onChooseSample && <nav className="am-sample-tabs" aria-label="Paket contoh Arcade"><button type="button" className="ui-button" aria-pressed={pack.id === SAMPLE_MIXED_PACK.id} onClick={() => onChooseSample(SAMPLE_MIXED_PACK)}>Arcade Campuran · 8 jenis</button><button type="button" className="ui-button" aria-pressed={pack.id === SAMPLE_ARCADE_PACK.id} onClick={() => onChooseSample(SAMPLE_ARCADE_PACK)}>Jelajah Kata · 3 papan</button><button type="button" className="ui-button" aria-pressed={pack.id === SAMPLE_TRUE_FALSE_PACK.id} onClick={() => onChooseSample(SAMPLE_TRUE_FALSE_PACK)}>Benar atau Salah · 3 soal</button></nav>}
      <section className="am-card am-intro"><div><span className="ws-eyebrow">Satu putaran. Banyak tantangan.</span><h1>{pack.title}</h1><p>{pack.description}</p><div className="am-tags"><span><Icon name="layers" />{pack.questions.length} soal berurutan</span><span><Icon name="user" />Main mandiri</span><span><Icon name="clock" />Kejar waktu</span></div><div className="am-rules">{pack.flow && pack.flow.mode !== 'learn' ? <p>{FLOW_LABELS[pack.flow.mode]} · {pack.flow.seconds} detik{pack.flow.mode === 'staged' ? ' per babak' : ' total'}. Setiap 3 soal tuntas beruntun memberi +{pack.flow.bonusSeconds} detik, maksimal +{pack.flow.bonusCapSeconds} detik. Pembahasan dibuka di akhir.</p> : <><p><strong>Beragam permainan, satu putaran.</strong> Taklukkan soal, kumpulkan poin, lalu lanjut ke tantangan berikutnya.</p><p>Cari Kata memberi +10 detik per kata, Memory +5 detik per pasangan, dan Matching +3 detik. Progresnya tetap bernilai jika waktu habis.</p></>}</div><button type="button" className="ui-button ui-button-primary am-start" onClick={start}><Icon name="play" />Mulai putaran</button></div><div className="am-intro-art" aria-hidden="true"><Icon name="game" /><strong>{new Set(pack.questions.map((q) => q.type)).size}<span>JENIS GAME</span></strong><span>SATU PUTARAN, BANYAK KESERUAN</span></div></section>
      <ol className="am-round-list" aria-label="Urutan soal">{pack.questions.map((item, index) => <li key={item.id}><span className="am-number">{index + 1}</span><div><strong>{item.title}</strong><p>{QUESTION_LABELS[item.type]} · {totalUnits(item)} {unitLabel(item)} · {item.seconds} detik</p></div></li>)}</ol>
      {!onExit && <StudioLink className="ui-button" href="/?view=studio&game=arcade"><Icon name="studio" />Susun paket Arcade sendiri</StudioLink>}
    </> : run.phase === 'finished' ? <section className="am-card am-summary">
      <span className="am-emblem"><Icon name="spark" /></span><span className="ws-eyebrow">Putaran tuntas</span><h1 ref={heading} tabIndex={-1}>Perjuanganmu bernilai!</h1><p>{pack.title} · {run.results.length} soal</p><strong className="am-final-score">{totalScore}<small>POIN LATIHAN</small></strong>
      <button type="button" className="ui-button" onClick={() => setReviewOpen(true)}>Lihat pembahasan</button>{reviewOpen && <GameDialog title="Pembahasan putaran" onClose={() => setReviewOpen(false)}><ArcadeReview questions={pack.questions} results={run.results} /></GameDialog>}<p className="am-result-power">{run.powerUpsUsed} power-up dipakai · {run.charges} charge tersisa</p><ol className="am-round-list" aria-label="Hasil setiap soal">{run.results.map((item, index) => <li key={item.questionId}><span className="am-number">{index + 1}</span><div><strong>{item.title}</strong><p>{QUESTION_LABELS[pack.questions[index].type]} · {item.status === 'complete' ? 'Tuntas' : item.status === 'incorrect' ? 'Belum tepat' : 'Waktu habis'} · {item.found}/{item.total} {unitLabel(pack.questions[index])}{item.powerUpsUsed ? ` · ${item.powerUpsUsed} bantuan` : ''}</p></div><strong>+{item.score}</strong></li>)}</ol>
      <div className="am-actions"><button type="button" className="ui-button ui-button-primary" onClick={onReplay}><Icon name="refresh" />Main lagi</button>{onExit && <button type="button" className="ui-button" onClick={onExit}>Kembali ke editor</button>}</div>
    </section> : null}
    <p className="am-mode-note">Skor latihan untuk putaran ini. Belum masuk leaderboard dan tidak disimpan ke akun.</p>
  </>
}
