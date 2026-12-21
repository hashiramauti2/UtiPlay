import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { AppHeader } from '../../ui/AppHeader'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { StudioLink } from '../../auth/StudioLink'
import { GameViewport } from '../shared/GameViewport'
import { GameDialog } from '../shared/GameDialog'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { PagedGrid } from '../arcade/ArenaContent'
import { playApi, playLoginUrl, PlayApiError, type WordSearchPack } from '../../services/play-api'
import { useWordSearchAudio, type WordSearchAudioControls } from './use-word-search-audio'
import { DIFFICULTIES, THEMES, cellKey, createPuzzle, formatTime, matchSelection, parseCustomWords, selectionPath, shuffled, type Cell, type Difficulty, type Placement, type Puzzle } from './engine'
import './word-search.css'
import './word-search-play.css'

type Settings = { theme: string; difficulty: Difficulty; custom: string }
type Round = { puzzle: Puzzle; title: string; difficulty: Difficulty }
const STORAGE_KEY = 'utiplay.word-search.settings.v1'

function readSettings(): Settings {
  const defaults: Settings = { theme: 'nature', difficulty: 'easy', custom: '' }
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!saved || typeof saved !== 'object') return defaults
    const value = saved as Partial<Settings>
    return {
      theme: value.theme === 'custom' || THEMES.some((theme) => theme.id === value.theme) ? value.theme! : defaults.theme,
      difficulty: value.difficulty === 'medium' || value.difficulty === 'hard' ? value.difficulty : 'easy',
      custom: typeof value.custom === 'string' ? value.custom.slice(0, 2000) : '',
    }
  } catch { return defaults }
}

function PreviewBoard() {
  const letters = ['H', 'U', 'T', 'A', 'N', 'L', 'A', 'U', 'T', 'B', 'A', 'W', 'A', 'N', 'U', 'B', 'U', 'M', 'I', 'L', 'H', 'U', 'J', 'A', 'N']
  return <div className="ws-preview" aria-hidden="true"><div className="ws-preview-orbit" /><div className="ws-mini-grid">{letters.map((letter, i) => <span key={i} className={i < 5 ? 'ws-mini-found' : i % 5 === 4 ? 'ws-mini-gold' : ''}>{letter}</span>)}</div><span className="ws-preview-tag"><Icon name="check" />HUTAN ditemukan!</span><span className="ws-preview-spark"><Icon name="spark" /></span></div>
}

export function WordSearchGame() {
  const packId = new URLSearchParams(window.location.search).get('pack')
  const [sourcePack, setSourcePack] = useState<WordSearchPack | null>(null)
  const [packLoading, setPackLoading] = useState(!!packId)
  const [packError, setPackError] = useState<{ message: string; login: boolean } | null>(null)
  const [packAttempt, setPackAttempt] = useState(0)
  const [settings, setSettings] = useState<Settings>(readSettings)
  const [round, setRound] = useState<Round | null>(null)
  const [roundNumber, setRoundNumber] = useState(0)
  const [error, setError] = useState('')
  const [storageNote, setStorageNote] = useState('')
  const audio = useWordSearchAudio()
  const main = useRef<HTMLElement>(null)
  const roundControl = useRef<WordSearchRoundControl | null>(null)
  const roundEntryOpenRef = useRef(false)
  const approvedBack = useRef(false)
  const config = DIFFICULTIES[settings.difficulty]

  useEffect(() => {
    if (!packId) return
    let active = true
    setPackLoading(true)
    setPackError(null)
    void playApi.wordSearchPack(packId).then((pack) => {
      if (!active) return
      parseCustomWords(pack.words.join('\n'), DIFFICULTIES[pack.difficulty].size)
      setSourcePack(pack)
      setSettings({ theme: 'custom', difficulty: pack.difficulty, custom: pack.words.join('\n') })
    }).catch((problem) => {
      if (!active) return
      const login = problem instanceof PlayApiError && problem.status === 401
      setPackError({ login, message: login ? 'Masuk dengan akun pembuat untuk membuka paket pribadi ini.' : problem instanceof PlayApiError && problem.status === 404 ? 'Paket tidak ditemukan atau tidak tersedia untuk akun ini.' : 'Paket belum bisa dimuat. Periksa koneksi lalu coba lagi.' })
    }).finally(() => { if (active) setPackLoading(false) })
    return () => { active = false }
  }, [packId, packAttempt])

  const start = () => {
    try {
      const theme = THEMES.find((item) => item.id === settings.theme) ?? THEMES[0]
      const words = settings.theme === 'custom' ? parseCustomWords(settings.custom, config.size) : shuffled(theme.words).slice(0, config.count)
      const puzzle = createPuzzle(words, settings.difficulty)
      if (!sourcePack) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); setStorageNote('') } catch { setStorageNote('Pengaturan tidak tersimpan di browser ini. Permainan tetap bisa dimainkan.') }
      }
      setError('')
      audio.controls.start(true)
      if (round === null) {
        window.history.pushState({ ...(window.history.state ?? {}), wsRound: true }, '', window.location.href)
        roundEntryOpenRef.current = true
      }
      setRound({ puzzle, title: sourcePack?.name ?? (settings.theme === 'custom' ? 'Kata Pilihanku' : theme.name), difficulty: settings.difficulty })
      setRoundNumber((current) => current + 1)
    } catch (problem) { setError(problem instanceof Error ? problem.message : 'Papan belum bisa dibuat. Coba lagi.') }
  }

  const exitToSetup = useCallback(() => {
    audio.controls.pause()
    setRound(null)
    setRoundNumber((current) => current + 1)
    const leave = roundEntryOpenRef.current && window.history.state?.wsRound
    roundEntryOpenRef.current = false
    if (leave) {
      approvedBack.current = true
      window.history.back()
    }
  }, [audio.controls])

  useEffect(() => {
    const onPopState = () => {
      if (approvedBack.current) {
        approvedBack.current = false
        roundEntryOpenRef.current = false
        return
      }
      const control = roundControl.current
      if (!control) return
      // Keep the current board mounted while the player decides.
      window.history.pushState({ ...(window.history.state ?? {}), wsRound: true }, '', window.location.href)
      roundEntryOpenRef.current = true
      void control.requestLeave().then(approved => {
        if (!approved) return
        exitToSetup()
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [exitToSetup])

  useEffect(() => {
    main.current?.focus({ preventScroll: true })
    main.current?.scrollIntoView({ block: 'start' })
  }, [roundNumber, round])

  return <div className="ws-shell arcade-scrollbar lobby-shell">
    <a className="skip-link" href="#word-search-content">Lewati ke permainan</a>
    <AppHeader current="games" backToGames />
    <main id="word-search-content" className="ws-main" ref={main} tabIndex={-1}>
      {packLoading ? <p role="status">Memuat paket Cari Kata…</p> : packError ? <section className="ws-setup"><h1>Paket belum terbuka</h1><p role="alert">{packError.message}</p><div className="ws-round-actions">{packError.login ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk untuk membuka paket</a> : <button type="button" className="ui-button" onClick={() => setPackAttempt((value) => value + 1)}>Coba lagi</button>}<a className="ui-button" href="/?game=cari-kata&view=play">Pilih tema siap main</a></div></section> : round ? <WordSearchRound key={roundNumber} round={round} audio={audio.controls} control={roundControl} soundButton={<SoundButton muted={audio.muted} unavailable={audio.unavailable} onToggle={audio.toggle} />} onReplay={start} onSetup={exitToSetup} /> : <>
        <div className="ws-setup-toolbar"><a className="ws-back" href="/#games"><Icon name="arrowLeft" />Koleksi game</a><SoundButton muted={audio.muted} unavailable={audio.unavailable} onToggle={audio.toggle} /></div>
        <section className="ws-intro" aria-labelledby="ws-title"><div><span className="ws-eyebrow"><Icon name="search" />Petualangan kosakata</span><h1 id="ws-title">Cari kata.<br /><span>Temukan serunya.</span></h1><p>Di antara huruf-huruf ini, ada kata yang menunggumu. Seberapa jeli matamu?</p><div className="ws-meta"><span><Icon name="user" />1 pemain</span><span><Icon name="monitor" />HP & laptop</span><span><Icon name="clock" />Tanpa batas waktu</span></div></div><PreviewBoard /></section>
        <section className="ws-setup" aria-labelledby="ws-setup-title">
          {sourcePack ? <div className="ws-saved-pack"><span className="ws-eyebrow"><Icon name="studio" />Paket dari Studio</span><h2 id="ws-setup-title">{sourcePack.name}</h2><p>{sourcePack.subject || 'Kosakata'}{sourcePack.grade_level ? ` · Kelas ${sourcePack.grade_level}` : ''} · {sourcePack.words_count} kata</p>{sourcePack.description && <p>{sourcePack.description}</p>}<div className="ws-saved-words" aria-label="Kata dalam paket">{sourcePack.words.map((word) => <span key={word}>{word}</span>)}</div><StudioLink className="ui-button" href={`/?view=studio&game=word-search&pack=${encodeURIComponent(sourcePack.id)}`}>Edit paket di Studio<Icon name="arrowRight" /></StudioLink></div> : <>
          <div className="ws-section-heading"><span className="ws-step">01</span><div><h2 id="ws-setup-title">Pilih petualanganmu</h2><p>Mulai dari tema favorit, atau bawa kata-katamu sendiri.</p></div></div>
          <fieldset className="ws-fieldset"><legend className="ws-sr-only">Tema permainan</legend><div className="ws-theme-grid">{THEMES.map((theme, i) => <label key={theme.id} className={`ws-theme ws-theme-${theme.id}${settings.theme === theme.id ? ' is-selected' : ''}`}><input type="radio" name="word-search-theme" value={theme.id} checked={settings.theme === theme.id} onChange={() => { setSettings({ ...settings, theme: theme.id }); setError('') }} /><span className="ws-theme-icon"><Icon name={i === 0 ? 'spark' : i === 1 ? 'users' : 'bolt'} /></span><span><small>{theme.subject}</small><strong>{theme.name}</strong><span>{theme.description}</span></span><Icon name="check" className="ws-theme-check" /></label>)}<label className={`ws-theme ws-theme-custom${settings.theme === 'custom' ? ' is-selected' : ''}`}><input type="radio" name="word-search-theme" value="custom" checked={settings.theme === 'custom'} onChange={() => { setSettings({ ...settings, theme: 'custom' }); setError('') }} /><span className="ws-theme-icon"><Icon name="plus" /></span><span><small>Bebas berkreasi</small><strong>Kata Pilihanku</strong><span>Gunakan kosakata atau materi pelajaranmu.</span></span><Icon name="check" className="ws-theme-check" /></label></div></fieldset>
          </>}<div className="ws-section-heading ws-difficulty-heading"><span className="ws-step">02</span><div><h2>Pilih tantangannya</h2><p>Tidak perlu terburu-buru. Main dengan ritmemu.</p></div></div>
          <fieldset className="ws-fieldset"><legend className="ws-sr-only">Tingkat kesulitan</legend><div className="ws-difficulty-grid">{(Object.keys(DIFFICULTIES) as Difficulty[]).map((difficulty, i) => { const item = DIFFICULTIES[difficulty]; return <label key={difficulty} className={`ws-difficulty${settings.difficulty === difficulty ? ' is-selected' : ''}`}><input type="radio" name="word-search-difficulty" value={difficulty} checked={settings.difficulty === difficulty} onChange={() => { setSettings({ ...settings, difficulty }); setError('') }} /><span className="ws-level-bars" aria-hidden="true">{[0, 1, 2].map((bar) => <i key={bar} className={bar <= i ? 'is-lit' : ''} />)}</span><strong>{item.label}</strong><span>{item.size} × {item.size} · {settings.theme === 'custom' ? `3–${item.size}` : item.count} kata</span><small>{item.description}</small></label> })}</div></fieldset>
          {!sourcePack && settings.theme === 'custom' && <div className="ws-custom"><label htmlFor="ws-custom-words">Kata yang akan dicari</label><textarea id="ws-custom-words" rows={4} value={settings.custom} maxLength={2000} placeholder={'Contoh: planet, bumi, bulan, bintang'} aria-describedby="ws-custom-help" onChange={(event) => { setSettings({ ...settings, custom: event.target.value }); setError('') }} /><p id="ws-custom-help">Masukkan 3–{config.size} kata, masing-masing 2–{config.size} huruf. Pisahkan dengan koma atau baris baru. Spasi dan tanda hubung tidak masuk papan. Daftar ini disimpan di browser ini setelah mulai bermain.</p></div>}
          {error && <p className="ws-error" role="alert">{error}</p>}
          <div className="ws-start-row"><p><Icon name="help" />Seret dari huruf awal ke akhir, atau ketuk keduanya.</p><button type="button" className="ui-button ui-button-primary ws-start" onClick={start}>Mulai mencari<Icon name="arrowRight" /></button></div>
        </section>
      </>}
      {!packId && <div className="ws-studio-shortcut"><StudioLink className="ui-button" href="/?view=studio&game=word-search"><Icon name="studio" />Buat dan simpan paket sendiri di Studio<Icon name="arrowRight" /></StudioLink></div>}
      {storageNote && <p className="ws-storage-note" role="status">{storageNote}</p>}
    </main>
    <footer className="ws-footer">UtiPlay · Sedikit penasaran, banyak penemuan.</footer>
  </div>
}

function SoundButton({ muted, unavailable, onToggle }: { muted: boolean; unavailable: boolean; onToggle: () => void }) {
  return <button type="button" className="ui-button ws-sound-button" aria-label={unavailable ? 'Suara tidak tersedia' : muted ? 'Aktifkan musik dan efek suara' : 'Matikan musik dan efek suara'} aria-pressed={!muted && !unavailable} title="Musik latar dan efek suara" disabled={unavailable} onClick={onToggle}><Icon name={muted || unavailable ? 'volumeOff' : 'volume'} /><span>{unavailable ? 'Suara tidak tersedia' : muted ? 'Suara mati' : 'Suara aktif'}</span></button>
}

type WordSearchRoundControl = { requestLeave: () => Promise<boolean> }

function WordSearchRound({ round, audio, soundButton, control, onReplay, onSetup }: { round: Round; audio: WordSearchAudioControls; soundButton: ReactNode; control: { current: WordSearchRoundControl | null }; onReplay: () => void; onSetup: () => void }) {
  const { puzzle, title, difficulty } = round
  const { confirm } = useUi()
  const fullscreen = useGameFullscreen()
  const [help, setHelp] = useState(false)
  const [found, setFound] = useState<Placement[]>([])
  const [selection, setSelection] = useState<{ start: Cell; end: Cell } | null>(null)
  const anchor = useRef<Cell | null>(null)
  const gesture = useRef<{ start: Cell; end: Cell; moved: boolean; id: number } | null>(null)
  const [hint, setHint] = useState<Cell | null>(null)
  const [hints, setHints] = useState(0)
  const [message, setMessage] = useState('Temukan kata pertamamu. Kamu pasti bisa!')
  const [clock, setClock] = useState(() => ({ elapsed: 0, since: Date.now() as number | null }))
  const [now, setNow] = useState(() => Date.now())
  const [focusIndex, setFocusIndex] = useState(0)
  const board = useRef<HTMLDivElement>(null)
  const resumeButton = useRef<HTMLButtonElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const finished = found.length === puzzle.placements.length
  const paused = clock.since === null && !finished
  const elapsed = clock.elapsed + (clock.since === null ? 0 : Math.max(0, now - clock.since))
  const highlighted = new Set(selection ? selectionPath(selection.start, selection.end, puzzle.size).map(cellKey) : [])
  const foundCells = new Map(found.flatMap((item, index) => item.cells.map((cell) => [cellKey(cell), index % 4] as const)))

  useEffect(() => {
    if (paused) audio.pause()
    else if (finished) audio.stopMusic()
    else audio.start()
  }, [audio, paused, finished])

  useEffect(() => {
    if (clock.since === null) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [clock.since])

  useEffect(() => {
    const pauseWhenHidden = () => {
      if (!document.hidden) return
      audio.pause()
      setClock((current) => current.since === null ? current : { elapsed: current.elapsed + Math.max(0, Date.now() - current.since), since: null })
      anchor.current = null
      gesture.current = null
      setSelection(null)
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden)
  }, [audio])

  useEffect(() => { if (paused) resumeButton.current?.focus(); if (finished) resultHeading.current?.focus() }, [paused, finished])

  const clearSelection = () => { anchor.current = null; gesture.current = null; setSelection(null) }
  const submit = (start: Cell, end: Cell) => {
    if (paused || finished) return
    const result = matchSelection(puzzle, start, end)
    clearSelection()
    if (!result) { setMessage('Belum cocok. Pilih kata dalam satu garis lurus, lalu coba lagi.'); return }
    if (found.some((item) => item.word === result.word)) { setMessage(`${result.word} sudah ditemukan. Cari kata lainnya, yuk!`); return }
    const next = [...found, result]
    if (next.length === puzzle.placements.length) { audio.stopMusic(); audio.playFinish() }
    else audio.playFound()
    setFound(next)
    setHint(null)
    setMessage(`${result.word} ditemukan! ${next.length} dari ${puzzle.placements.length} kata.`)
    if (next.length === puzzle.placements.length) setClock((current) => ({ elapsed: current.elapsed + (current.since === null ? 0 : Math.max(0, Date.now() - current.since)), since: null }))
  }
  const pick = (cell: Cell) => {
    if (paused || finished) return
    if (anchor.current) {
      if (cellKey(anchor.current) === cellKey(cell)) { clearSelection(); setMessage('Pilihan dibatalkan. Pilih huruf awal yang lain.'); return }
      submit(anchor.current, cell)
    } else { anchor.current = cell; setSelection({ start: cell, end: cell }); setMessage('Sekarang pilih huruf terakhir kata itu.') }
  }
  const cellAt = (x: number, y: number): Cell | null => {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-ws-cell]')
    if (!element || !board.current?.contains(element)) return null
    const [row, col] = element.dataset.wsCell!.split(':').map(Number)
    return { row, col }
  }
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (paused || finished || !event.isPrimary || event.button !== 0) return
    const cell = cellAt(event.clientX, event.clientY)
    if (!cell) return
    gesture.current = { start: cell, end: cell, moved: false, id: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
    setFocusIndex(cell.row * puzzle.size + cell.col)
    setSelection({ start: anchor.current ?? cell, end: cell })
  }
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    const cell = cellAt(event.clientX, event.clientY)
    if (!cell) return
    current.end = cell
    if (cellKey(current.start) !== cellKey(cell)) current.moved = true
    if (current.moved) setSelection({ start: current.start, end: cell })
  }
  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current || current.id !== event.pointerId) return
    const end = cellAt(event.clientX, event.clientY)
    gesture.current = null
    if (!end) { clearSelection(); return }
    if (current.moved || cellKey(current.start) !== cellKey(end)) submit(current.start, end)
    else pick(end)
  }
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, cell: Cell) => {
    if (event.key === 'Escape') { clearSelection(); setMessage('Pilihan dibatalkan.'); return }
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const row = Math.max(0, Math.min(puzzle.size - 1, cell.row + move[0]))
    const col = Math.max(0, Math.min(puzzle.size - 1, cell.col + move[1]))
    setFocusIndex(row * puzzle.size + col)
    board.current?.querySelector<HTMLButtonElement>(`[data-ws-cell="${row}:${col}"]`)?.focus({ preventScroll: true })
    if (anchor.current) setSelection({ start: anchor.current, end: { row, col } })
  }
  const togglePause = () => {
    clearSelection()
    const timestamp = Date.now()
    setNow(timestamp)
    setClock((current) => current.since === null ? { ...current, since: timestamp } : { elapsed: current.elapsed + Math.max(0, timestamp - current.since), since: null })
  }
  const askLeave = async () => {
    if (finished) return true
    const wasRunning = clock.since !== null
    if (wasRunning) togglePause()
    const approved = await confirm({ title: 'Akhiri permainan ini?', message: 'Progres papan ini akan hilang. Kamu bisa memulai papan baru setelahnya.', confirmLabel: 'Akhiri permainan', cancelLabel: 'Lanjut bermain' })
    if (!approved && wasRunning) { const timestamp = Date.now(); setNow(timestamp); setClock((current) => ({ ...current, since: timestamp })) }
    return approved
  }
  useEffect(() => {
    control.current = { requestLeave: askLeave }
    return () => { control.current = null }
  })
  const leave = async (action: () => void) => {
    if (await askLeave()) action()
  }

  return <GameViewport className="solo-play" label="Arena Cari Kata">
    <div className="ws-round-heading"><Brand variant="mark" className="solo-brand" linked={false} /><div><span className="ws-eyebrow"><Icon name="search" />Cari Kata · Mandiri</span><h1>{title}</h1><p>{DIFFICULTIES[difficulty].label} · {puzzle.size} × {puzzle.size} · {DIFFICULTIES[difficulty].description}</p></div><div className="ws-round-actions">{soundButton}<button type="button" className="ws-icon-button" aria-label="Layar penuh" aria-pressed={fullscreen.active} onClick={() => { void fullscreen.toggle() }}><Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} /></button><button type="button" className="ws-icon-button" aria-label="Cara main Cari Kata" onClick={() => { if (!paused && !finished) togglePause(); setHelp(true) }}><Icon name="help" /></button><button type="button" className="ui-button" aria-label="Ganti permainan" onClick={() => { void leave(onSetup) }}><Icon name="settings" /><span>Ganti permainan</span></button></div></div>
    <div className="ws-round-layout">
      <section className="ws-board-panel" aria-label="Permainan Cari Kata">
        <div className="ws-board-toolbar"><span className="ws-timer" aria-label={`Waktu bermain ${formatTime(elapsed)}`}><Icon name="clock" /><span>{formatTime(elapsed)}</span></span><span className="ws-counter"><strong>{found.length}</strong> / {puzzle.placements.length} kata</span><button type="button" className="ws-icon-button" aria-label={paused ? 'Lanjutkan permainan' : 'Jeda permainan'} onClick={togglePause} disabled={finished}><Icon name={paused ? 'play' : 'pause'} /></button></div>
        <div className="ws-board-wrap">
          <div ref={board} className="ws-board" role="group" aria-label={`Papan huruf ${puzzle.size} kali ${puzzle.size}`} aria-describedby="ws-board-help" style={{ '--ws-size': puzzle.size } as CSSProperties} inert={paused || finished} aria-hidden={paused || undefined} data-paused={paused} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={clearSelection} onLostPointerCapture={() => { if (gesture.current) clearSelection() }}>
            {puzzle.grid.flatMap((row, rowIndex) => row.map((letter, col) => { const cell = { row: rowIndex, col }; const key = cellKey(cell); const color = foundCells.get(key); const selected = highlighted.has(key); const hinted = !!hint && cellKey(hint) === key; return <button type="button" key={key} className={`ws-cell${color !== undefined ? ` ws-found ws-found-${color}` : ''}${selected ? ' ws-selected' : ''}${hinted ? ' ws-hinted' : ''}`} data-ws-cell={key} aria-label={`Baris ${rowIndex + 1}, kolom ${col + 1}: ${letter}${color !== undefined ? ', ditemukan' : ''}${hinted ? ', petunjuk' : ''}`} aria-pressed={selected} tabIndex={focusIndex === rowIndex * puzzle.size + col ? 0 : -1} onFocus={() => setFocusIndex(rowIndex * puzzle.size + col)} onKeyDown={(event) => keyDown(event, cell)} onClick={(event) => { if (event.detail === 0) pick(cell) }}>{letter}</button> }))}
          </div>
          {paused && <div className="ws-pause"><span className="ws-pause-icon"><Icon name="pause" /></span><h2>Istirahat sebentar?</h2><p>Waktu berhenti. Lanjut saat kamu siap.</p><button ref={resumeButton} type="button" className="ui-button ui-button-primary" onClick={togglePause}><Icon name="play" />Lanjut bermain</button></div>}
        </div>
        <p className="ws-feedback" role="status" aria-live="polite">{fullscreen.error || (finished ? 'Semua kata ditemukan. Petualangan selesai!' : paused ? 'Permainan dijeda.' : message)}</p>
        <p className="ws-board-help" id="ws-board-help">Seret huruf awal ke akhir, atau ketuk keduanya. Keyboard: gunakan panah dan Enter. Esc untuk membatalkan pilihan.</p>
      </section>
      <aside className="ws-word-panel">
        {finished ? <div className="ws-result"><span className="ws-result-emblem"><Icon name="spark" /></span><span className="ws-eyebrow">Petualangan tuntas</span><h2 ref={resultHeading} tabIndex={-1}>Jeli sekali!</h2><p>Semua {found.length} kata berhasil kamu temukan.</p><dl><div><dt>Waktu bermain</dt><dd>{formatTime(elapsed)}</dd></div><div><dt>Petunjuk dipakai</dt><dd>{hints}</dd></div></dl><button type="button" className="ui-button ui-button-primary" onClick={onReplay}><Icon name="refresh" />Main lagi · papan baru</button><button type="button" className="ui-button" onClick={onSetup}>Pilih tema lain<Icon name="arrowRight" /></button></div> : <><div className="ws-word-heading"><h2>Kata incaranmu</h2><span>{found.length}/{puzzle.placements.length}</span></div><p className="ws-word-subtitle">Cari, tandai, temukan semuanya.</p><progress className="ws-progress" max={puzzle.placements.length} value={found.length} aria-label="Kata ditemukan" /><div className="ws-word-list" role="list" aria-label="Daftar kata" aria-hidden={paused || undefined} data-paused={paused}><PagedGrid sideControls="wide" label="daftar kata mandiri" minWidth={puzzle.placements.some(({ word }) => word.length > 8) ? 160 : 88} rowHeight={30} maxColumns={3} items={puzzle.placements.map(({ word }) => { const complete = found.some((item) => item.word === word); return { key: word, content: <div role="listitem" className={complete ? 'is-found' : ''}><span>{word}</span><Icon name={complete ? 'check' : 'search'} /><span className="ws-sr-only">{complete ? 'Ditemukan' : 'Belum ditemukan'}</span></div> } })} /></div><button type="button" className="ui-button ws-hint-button" disabled={paused || hint !== null} onClick={() => { const next = puzzle.placements.find(({ word }) => !found.some((item) => item.word === word)); if (!next) return; clearSelection(); setHint(next.cells[0]); setHints((current) => current + 1); setMessage(`Petunjuk untuk ${next.word}: mulai dari huruf bercahaya di baris ${next.cells[0].row + 1}, kolom ${next.cells[0].col + 1}.`) }}><Icon name="bolt" />{hint ? 'Petunjuk sedang ditampilkan' : 'Beri aku petunjuk'}</button><p className="ws-hint-note">Petunjuk menandai huruf awal satu kata.</p></>}
      </aside>
    </div>
    {help && <GameDialog title="Cara main Cari Kata" onClose={() => setHelp(false)}><p><strong>{title}</strong> · {DIFFICULTIES[difficulty].label} · {puzzle.size} × {puzzle.size}</p><p>Seret huruf awal ke akhir, atau ketuk keduanya. Keyboard: gunakan panah dan Enter. Esc membatalkan pilihan. Petunjuk menandai huruf awal satu kata.</p><p>Permainan dijeda. Tutup petunjuk lalu lanjut bermain.</p><button type="button" className="ui-button" onClick={() => { void fullscreen.toggle() }}><Icon name="fullscreen" />{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</button></GameDialog>}
  </GameViewport>
}
