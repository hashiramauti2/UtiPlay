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
import { ArcadeOnline } from './ArcadeOnline'
import { formatTime } from '../word-search/engine'
import { ArcadeChallenge } from './ArcadeChallenge'
import { ArcadePowerUps } from './ArcadePowerUps'
import { usePracticeNavigation } from './use-practice-navigation'
import { loadArcadeDrafts } from './drafts'
import { QUESTION_LABELS, SAMPLE_ARCADE_PACK, SAMPLE_MIXED_PACK, applyChallenge, createArcadeRun, instructions, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, startArcadeRound, tickArcade, totalUnits, unitLabel, type ArcadePack, type ArcadeQuestion, type ArcadeRun, type ChallengeCommand } from './engine'
import '../word-search/word-search.css'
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
    case 'tick': next = tickArcade(run, action.now); break
    case 'pause': next = pauseArcade(run, action.now); break
    case 'resume': next = resumeArcade(run, action.now); break
    case 'next': next = nextArcadeRound(run, action.now); message = instructions(next.pack.questions[next.index]); break
    case 'challenge': {
      next = applyChallenge(run, action.command, action.now)
      const question = run.pack.questions[run.index]
      if (next.powerUpsUsed > run.powerUpsUsed) {
        message = question.type === 'word-search' ? `Huruf awal ${next.wordHint?.word} ditandai. Temukan kata itu!` : question.type === 'memory' ? 'Intip aktif. Ingat letak kartu; waktu tetap berjalan.' : question.type === 'matching' ? 'Satu pasangan dibantu. Waktu tetap berjalan.' : '50:50 aktif. Pilih dari dua jawaban yang tersisa.'
      } else if (next.found.length > run.found.length) {
        message = question.type === 'word-search' ? `${next.found.at(-1)} ditemukan! +10 detik.` : question.type === 'memory' ? 'Pasangan ditemukan! +5 detik.' : question.type === 'matching' ? 'Pasangan benar! +3 detik.' : 'Benar! Lanjutkan tantangannya.'
      } else if (next.events.at(-1)?.type === 'miss') message = 'Belum tepat. Periksa lagi dan coba susunan atau pasangan lain.'
      else if (action.command.kind === 'hint') message = 'Clue dibuka. Hasil soal ini dikurangi 50 poin, minimal 0.'
      else if (action.command.kind === 'word') message = 'Pilih kata yang belum ditemukan, dalam satu garis lurus.'
      else message = instructions(question)
      break
    }
  }
  return { run: next, now: action.now, message }
}

export function ArcadeGame(props: { previewPack?: ArcadePack; onExit?: () => void }) {
  return <ArcadeAudioProvider>{props.previewPack ? <ArcadePractice {...props} /> : <ArcadePage />}</ArcadeAudioProvider>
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
  return <div className="ws-shell arcade-scrollbar arcade-mode"><a className="skip-link" href="#arcade-content">Lewati ke permainan</a><AppHeader current="games" /><main className="ws-main" id="arcade-content">
    {route.run ? <ArcadeOnline key={route.run} runId={route.run} onLobby={() => navigate({ run: null, pack: route.pack, practice: false })} onStart={(id) => navigate({ ...route, run: id })} /> : <ArcadeLobby selectedId={route.pack} onStart={(id) => navigate({ ...route, run: id })} onPractice={(sample) => navigate({ run: null, pack: null, practice: true }, sample)} />}
  </main></div>
}

function ArcadePractice({ previewPack, onExit }: { previewPack?: ArcadePack; onExit?: () => void }) {
  const params = new URLSearchParams(window.location.search)
  const draftId = previewPack ? null : params.get('draft')
  const [source, setSource] = useState<{ pack: ArcadePack | null; error: string | null; login: boolean }>(() => ({ pack: previewPack ?? (draftId === null ? params.get('demo') === 'words' ? SAMPLE_ARCADE_PACK : SAMPLE_MIXED_PACK : null), error: null, login: false }))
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
    else url.searchParams.delete('demo')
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
  const [{ run, now, message }, dispatch] = useReducer(reducer, pack, (input) => ({ run: createArcadeRun(input), now: Date.now(), message: instructions(input.questions[0]) }))
  const audio = useArcadeAudio()
  const { confirm } = useUi()
  const heading = useRef<HTMLHeadingElement>(null)
  const active = run.phase === 'playing' || run.phase === 'paused'
  const pause = useCallback(() => dispatch({ type: 'pause', now: Date.now() }), [])
  const resume = useCallback(() => dispatch({ type: 'resume', now: Date.now() }), [])
  usePracticeNavigation(!onExit && (active || run.phase === 'round-result'), run.phase === 'playing', pause, resume)
  const question = run.pack.questions[run.index]
  const remainingMs = remainingTime(run, now)
  const totalScore = run.results.reduce((total, result) => total + result.score, 0)
  const lastEvent = run.events.at(-1)
  const previousPower = useRef({ used: run.powerUpsUsed, charges: run.charges })
  useEffect(() => {
    if (run.phase !== 'playing') { if (run.phase === 'paused') audio.controls.pause(); else audio.controls.lobby(); return }
    audio.controls.start()
    const interval = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 100)
    const hide = () => { if (document.hidden) dispatch({ type: 'pause', now: Date.now() }) }
    document.addEventListener('visibilitychange', hide)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', hide) }
  }, [run.phase, audio.controls])
  useEffect(() => {
    const powerUsed = run.powerUpsUsed > previousPower.current.used
    const chargeEarned = run.charges > previousPower.current.charges
    previousPower.current = { used: run.powerUpsUsed, charges: run.charges }
    if (chargeEarned) { audio.controls.playStreak(); return }
    if (powerUsed) { audio.controls.playPowerUp(); return }
    if (lastEvent?.type === 'found') audio.controls.playFound()
    if (lastEvent?.type === 'complete') audio.controls.playFinish()
    if (lastEvent?.type === 'miss' || lastEvent?.type === 'incorrect') audio.controls.playWrong()
  }, [lastEvent, run.powerUpsUsed, run.charges, audio.controls])
  useEffect(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }) }, [run.phase, run.index])
  const start = () => { audio.controls.start(true); audio.controls.playStart(); dispatch({ type: 'start', now: Date.now() }) }
  const exitPreview = async () => {
    const wasPlaying = run.phase === 'playing'
    if (wasPlaying) pause()
    if (!active && run.phase !== 'round-result' || await confirm({ title: 'Keluar dari latihan?', message: 'Progres putaran ini akan hilang. Paketmu tetap tersedia.', confirmLabel: 'Keluar latihan', cancelLabel: 'Lanjut bermain' })) onExit?.()
    else if (wasPlaying) { audio.controls.start(); resume() }
  }
  return <>
    <div className="am-topline"><span className="am-practice"><Icon name="game" />Latihan Arcade</span><div className="am-actions"><button type="button" className="ui-button" disabled={audio.unavailable} aria-pressed={!audio.muted && !audio.unavailable} onClick={audio.toggle}><Icon name={audio.muted ? 'volumeOff' : 'volume'} />{audio.unavailable ? 'Suara tidak tersedia' : audio.muted ? 'Suara mati' : 'Suara aktif'}</button>{onExit ? <button type="button" className="ui-button" onClick={() => { void exitPreview() }}>Kembali ke editor</button> : <a className="ui-button" href="/#games"><Icon name="arrowLeft" />Koleksi game</a>}</div></div>
    {run.phase === 'ready' ? <>
      {onChooseSample && <nav className="am-sample-tabs" aria-label="Paket contoh Arcade"><button type="button" className="ui-button" aria-pressed={pack.id === SAMPLE_MIXED_PACK.id} onClick={() => onChooseSample(SAMPLE_MIXED_PACK)}>Arcade Campuran · 8 jenis</button><button type="button" className="ui-button" aria-pressed={pack.id === SAMPLE_ARCADE_PACK.id} onClick={() => onChooseSample(SAMPLE_ARCADE_PACK)}>Jelajah Kata · 3 papan</button></nav>}
      <section className="am-card am-intro"><div><span className="ws-eyebrow">Satu putaran. Banyak tantangan.</span><h1>{pack.title}</h1><p>{pack.description}</p><div className="am-tags"><span><Icon name="layers" />{pack.questions.length} soal berurutan</span><span><Icon name="user" />Main mandiri</span><span><Icon name="clock" />Kejar waktu</span></div><div className="am-rules"><p><strong>Beragam permainan, satu putaran.</strong> Taklukkan soal, kumpulkan poin, lalu lanjut ke tantangan berikutnya.</p><p>Cari Kata memberi +10 detik per kata, Memory +5 detik per pasangan, dan Matching +3 detik. Progresnya tetap bernilai jika waktu habis.</p></div><button type="button" className="ui-button ui-button-primary am-start" onClick={start}><Icon name="play" />Mulai putaran</button></div><div className="am-intro-art" aria-hidden="true"><Icon name="game" /><strong>{new Set(pack.questions.map((q) => q.type)).size}<span>JENIS GAME</span></strong><span>SATU PUTARAN, BANYAK KESERUAN</span></div></section>
      <ol className="am-round-list" aria-label="Urutan soal">{pack.questions.map((item, index) => <li key={item.id}><span className="am-number">{index + 1}</span><div><strong>{item.title}</strong><p>{QUESTION_LABELS[item.type]} · {totalUnits(item)} {unitLabel(item)} · {item.seconds} detik</p></div></li>)}</ol>
      {!onExit && <StudioLink className="ui-button" href="/?view=studio&game=arcade"><Icon name="studio" />Susun paket Arcade sendiri</StudioLink>}
    </> : run.phase === 'finished' ? <section className="am-card am-summary">
      <span className="am-emblem"><Icon name="spark" /></span><span className="ws-eyebrow">Putaran tuntas</span><h1 ref={heading} tabIndex={-1}>Perjuanganmu bernilai!</h1><p>{pack.title} · {run.results.length} soal</p><strong className="am-final-score">{totalScore}<small>POIN LATIHAN</small></strong>
      <p className="am-result-power">{run.powerUpsUsed} power-up dipakai · {run.charges} charge tersisa</p><ol className="am-round-list" aria-label="Hasil setiap soal">{run.results.map((item, index) => <li key={item.questionId}><span className="am-number">{index + 1}</span><div><strong>{item.title}</strong><p>{QUESTION_LABELS[pack.questions[index].type]} · {item.status === 'complete' ? 'Tuntas' : item.status === 'incorrect' ? 'Belum tepat' : 'Waktu habis'} · {item.found}/{item.total} {unitLabel(pack.questions[index])}{item.powerUpsUsed ? ` · ${item.powerUpsUsed} bantuan` : ''}</p></div><strong>+{item.score}</strong></li>)}</ol>
      <div className="am-actions"><button type="button" className="ui-button ui-button-primary" onClick={onReplay}><Icon name="refresh" />Main lagi</button>{onExit && <button type="button" className="ui-button" onClick={onExit}>Kembali ke editor</button>}</div>
    </section> : run.phase === 'round-result' ? <section className="am-card am-summary">
      <span className="am-emblem"><Icon name={run.results.at(-1)!.status === 'complete' ? 'check' : 'clock'} /></span><span className="ws-eyebrow">Soal {run.index + 1} / {pack.questions.length}</span>
      <h1 ref={heading} tabIndex={-1}>{run.results.at(-1)!.status === 'complete' ? question.type === 'word-search' ? 'Papan ditaklukkan!' : 'Tantangan ditaklukkan!' : run.results.at(-1)!.status === 'incorrect' ? 'Belum tepat. Terus berjuang!' : run.results.at(-1)!.score > 0 ? 'Waktu habis. Tetap dapat poin!' : 'Waktu habis. Terus berjuang!'}</h1>
      <p>{question.title}</p><strong className="am-final-score">+{run.results.at(-1)!.score}<small>POIN SOAL INI</small></strong>
      <dl className="am-result-stats"><div><dt>Bagian tuntas</dt><dd>{run.found.length}/{totalUnits(question)} {unitLabel(question)}</dd></div><div><dt>{run.results.at(-1)!.status === 'complete' ? 'Sisa waktu' : 'Poin soal'}</dt><dd>{run.results.at(-1)!.status === 'complete' ? `${Math.floor(run.results.at(-1)!.remainingMs / 1000)} detik` : `${run.results.at(-1)!.score} poin`}</dd></div><div><dt>Total sementara</dt><dd>{totalScore} poin</dd></div></dl>
      <p className="am-result-power">Streak {run.streak}/3 · {run.charges}/3 charge · {run.results.at(-1)?.powerUpsUsed ?? 0} bantuan pada soal ini</p>
      <AnswerReview question={question} />
      <p>{run.index + 1 < pack.questions.length ? `Berikutnya: ${pack.questions[run.index + 1].title}. Waktu dimulai setelah kamu menekan lanjut.` : 'Semua soal sudah dilewati. Lihat hasil perjuanganmu.'}</p><button type="button" className="ui-button ui-button-primary" onClick={() => { if (run.index + 1 < pack.questions.length) audio.controls.start(true); dispatch({ type: 'next', now: Date.now() }) }}>{run.index + 1 < pack.questions.length ? `Lanjut ke soal ${run.index + 2}` : 'Lihat hasil putaran'}<Icon name="arrowRight" /></button>
    </section> : <>
      <div className="ws-round-heading"><div><span className="ws-eyebrow">Soal {run.index + 1} / {pack.questions.length} · {QUESTION_LABELS[question.type]}</span><h1 ref={heading} tabIndex={-1}>{question.title}</h1></div><strong className="am-score">{totalScore}<small>POIN TERKUMPUL</small></strong></div>
      <div className={`ws-round-layout${question.type === 'word-search' ? '' : ' am-challenge-layout'}`}><section className="ws-board-panel" aria-label={`Tantangan ${QUESTION_LABELS[question.type]}`}>
        <div className="ws-board-toolbar"><span className={`ws-timer${remainingMs <= 10_000 ? ' am-timer-urgent' : ''}`} aria-label={`Sisa waktu ${Math.ceil(remainingMs / 1000)} detik`}><Icon name="clock" />{formatTime(Math.ceil(remainingMs / 1000) * 1000)}</span><span className="ws-counter"><strong>{run.found.length}</strong> / {totalUnits(question)} {unitLabel(question)}</span><button type="button" className="ws-icon-button" aria-label="Jeda permainan" disabled={run.phase === 'paused'} onClick={pause}><Icon name="pause" /></button></div>
        <div className="am-time-track" aria-hidden="true"><span style={{ width: `${Math.min(100, remainingMs / (question.seconds * 1000) * 100)}%` }} /></div>
        <ArcadePowerUps run={run} now={now} disabled={remainingMs <= 0} onUse={() => dispatch({ type: 'challenge', command: { kind: 'power-up' }, now: Date.now() })} />
        {run.phase === 'paused' ? <div className="am-paused"><Icon name="pause" /><h2>Tarik napas sebentar.</h2><p>Latihan dijeda. Waktu dan progresmu tetap aman.</p><button type="button" className="ui-button ui-button-primary" onClick={() => { audio.controls.start(); resume() }}>Lanjut bermain</button></div> : <ArcadeChallenge key={question.id} run={run} now={now} onAction={(command) => dispatch({ type: 'challenge', command, now: Date.now() })} />}
        <p className="ws-feedback" role="status">{run.phase === 'paused' ? 'Permainan dijeda.' : message}</p><p className="ws-board-help" id="arcade-board-help">{question.type === 'word-search' ? 'Seret huruf awal ke akhir, atau ketuk keduanya. Keyboard: panah dan Enter. Esc membatalkan pilihan.' : instructions(question)}</p>
      </section><aside className="ws-word-panel"><div className="ws-word-heading"><h2>{question.type === 'word-search' ? 'Kata incaranmu' : 'Cara main'}</h2>{question.type === 'word-search' && <span className="am-bonus">+10 detik / kata</span>}</div>
        {question.type === 'word-search' && run.phase !== 'paused' && <ul className="ws-word-list" aria-label="Daftar kata">{question.words.map((word) => <li key={word} className={run.found.includes(word) ? 'is-found' : ''}><span>{word}</span><Icon name={run.found.includes(word) ? 'check' : 'search'} /><span className="ws-sr-only">{run.found.includes(word) ? 'Ditemukan' : 'Belum ditemukan'}</span></li>)}</ul>}
        <p className="am-rule-note">{instructions(question)}</p><p className="am-rule-note">Tuntas lebih cepat memberi skor lebih tinggi. Setelah hasil soal ini muncul, tekan lanjut untuk tantangan berikutnya.</p>
      </aside></div>
    </>}
    <p className="am-mode-note">Skor latihan untuk putaran ini. Belum masuk leaderboard dan tidak disimpan ke akun.</p>
  </>
}

function AnswerReview({ question }: { question: ArcadeQuestion }) {
  if (question.type === 'multiple-choice' || question.type === 'image-quiz') return <div className="am-answer-review">{question.type === 'image-quiz' && <img src={question.imageUrl} alt={question.imageAlt} />}<p>Jawaban benar: <strong>{question.options[question.answer]}</strong></p></div>
  if (question.type === 'scramble') return <p className="am-answer-review">Kalimat yang tepat: <strong>{question.tokens.join(' ')}</strong></p>
  if (question.type === 'fill') return <p className="am-answer-review">Kalimat lengkap: <strong>{question.sentence.replace(/\*/g, '')}</strong></p>
  return null
}
