import { useEffect, useRef, useState } from 'react'
import { AppHeader } from '../../ui/AppHeader'
import { Icon } from '../../ui/Icon'
import { canAccessStudio } from '../../auth/studio-access'
import { playApi, playLoginUrl, PlayApiError, type PlaySession } from '../../services/play-api'
import { labApi, labError, LAB_LABELS, LAB_DIFFICULTIES, type LabAttempt, type LabCatalog, type LabCatalogPage, type LabPage, type LabRun, type LabSource, type LabSummary } from '../../services/language-lab-api'
import { usePhoneLayout } from '../shared/use-phone-layout'
import { GameViewport } from '../shared/GameViewport'
import { GameDialog } from '../shared/GameDialog'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import { useLabSpeech } from './use-lab-speech'
import '../../landing/landing.css'
import './language-lab.css'

const skillLabels = { speaking: 'Speaking', listening: 'Listening', typing: 'Latihan ketik', reading: 'Dengan teks bantuan' }
const readRoute = () => { const p = new URLSearchParams(window.location.search); const page = Number(p.get('page')); return { run: p.get('run'), history: p.get('history') === '1', pack: p.get('pack'), page: Number.isInteger(page) && page > 0 && page <= 10000 ? page : 1 } }
export function LanguageLabPage() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => { const pop = () => setRoute(readRoute()); window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop) }, [])
  useEffect(() => { document.querySelector('.ll-shell')?.scrollTo(0, 0) }, [route.pack, route.run, route.history, route.page])
  const destinationFor = (run: string | null = null, history = false, pack = route.pack, page = route.page) => {
    const url = new URL(window.location.href)
    url.searchParams.delete('run'); url.searchParams.delete('history'); url.searchParams.delete('pack'); url.searchParams.delete('page'); url.hash = ''
    if (run) url.searchParams.set('run', run)
    if (history) url.searchParams.set('history', '1')
    if (pack) url.searchParams.set('pack', pack)
    if (page > 1) url.searchParams.set('page', String(page))
    return url.pathname + url.search
  }
  const navigate = (run: string | null = null, history = false, pack = route.pack, page = route.page) => {
    const destination = destinationFor(run, history, pack, page)
    const previous = window.location.pathname + window.location.search
    window.history.pushState({ ...(window.history.state ?? {}), llPrevious: previous }, '', destination)
    setRoute({ run, history, pack, page })
  }
  const navigateBack = (run: string | null = null, history = false, pack = route.pack, page = route.page) => {
    const destination = destinationFor(run, history, pack, page)
    if (window.history.state?.llPrevious === destination) {
      window.history.back()
      return
    }
    window.history.replaceState(window.history.state ?? {}, '', destination)
    setRoute({ run, history, pack, page })
  }
  return <div className="ll-shell lobby-shell arcade-scrollbar"><AppHeader current="games" backToGames /><main className={'ll-main' + (route.run || route.history ? ' ll-width ll-inner-page' : '')}>
    {route.run ? <LabSession key={route.run} id={route.run} onExit={() => navigateBack(null, true)} onCatalog={pack => navigateBack(null, false, pack)} /> :
      route.history ? <LabHistory onOpen={id => navigate(id)} onBack={() => navigateBack(null, false)} /> :
        <LabCatalogView key={(route.pack ?? 'lobby') + ':' + route.page} packId={route.pack} page={route.page} onPack={id => navigate(null, false, id)} onPage={page => navigate(null, false, null, page)} onBack={() => navigateBack(null, false, null)} onStart={(id, pack) => navigate(id, false, pack)} onHistory={() => navigate(null, true)} />}
  </main></div>
}

function LabCatalogView({ packId, page, onPack, onPage, onBack, onStart, onHistory }: { packId: string | null; page: number; onPack: (id: string) => void; onPage: (page: number) => void; onBack: () => void; onStart: (id: string, pack: string) => void; onHistory: () => void }) {
  const [data, setData] = useState<LabCatalogPage | null>(null)
  const [session, setSession] = useState<PlaySession | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState('')
  const request = useRef<{ key: string; id: string } | null>(null)
  useEffect(() => {
    let active = true
    void Promise.all([labApi.catalog(page, packId ?? ''), playApi.session()]).then(([result, account]) => {
      if (active) { setData(result); setSession(account); setError('') }
    }).catch(e => { if (active) setError(labError(e)) })
    return () => { active = false }
  }, [page, packId, reload])
  const start = async (pack: string, level: number) => {
    const key = pack + ':' + level
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() }
    setBusy(key); setError('')
    try { const run = await labApi.start(pack, level, request.current.id); onStart(run.id, pack) }
    catch (e) { setError(labError(e)) } finally { setBusy('') }
  }
  const continuing = session ? data?.continue : null
  const recommended = data?.data.find(pack => pack.levels.some(level => level.mastered || level.resume || level.best_score !== null) && !pack.levels.every(level => level.mastered)) ?? data?.data.find(pack => pack.id === 'greetings-introductions' && !pack.levels.every(level => level.mastered)) ?? data?.data.find(pack => !pack.levels.every(level => level.mastered))
  const selected = data?.data.find(pack => pack.id === packId)
  return <>
    {!packId && <section className="ll-hero" aria-labelledby="ll-title">
      <img className="ll-hero-art" src="/assets/language-lab/lobby-hero-v1.webp" alt="" fetchPriority="high" />
      <HeroAtmosphere />
      <div className="ll-width ll-hero-inner"><div className="ll-hero-copy">
        <p className="ll-eyebrow"><span>EN</span> Dengar. Ucapkan. Coba lagi.</p>
        <h1 id="ll-title">Speak<span>Quest</span></h1>
        <p className="ll-hero-description">Pilih misi bahasamu. Dari sapaan pertama sampai percakapan sehari-hari, taklukkan setiap level sesuai ritmemu.</p>
        <div className="ll-hero-tags"><span><Icon name="volume" />Listening</span><span><Icon name="mic" />Speaking</span><span><Icon name="bolt" />Naik level</span></div>
        <div className="ll-actions ll-hero-actions"><a className="ll-button ll-primary" href="#ll-packs"><Icon name="play" />Jelajahi materi<Icon name="arrowRight" /></a><button className="ll-button" onClick={onHistory}><Icon name="clock" />Riwayat latihan</button></div>
        {session && canAccessStudio(session) && <a className="ll-studio-link" href="/?view=studio&game=language-lab"><Icon name="studio" />Kelola materi di Studio<Icon name="arrowUpRight" /></a>}
      </div></div>
    </section>}
    <div className="ll-width ll-content">
    {packId && <div className="ll-heading"><button className="ll-button" onClick={onBack}><Icon name="arrowLeft" />Semua materi</button><button className="ll-button" onClick={onHistory}><Icon name="clock" />Riwayat latihan</button></div>}
    {error && <div className="ll-error" role="alert">{error}<button className="ll-button" onClick={() => setReload(v => v + 1)}>Muat ulang</button></div>}
    {!data && !error && <p role="status">Menyiapkan latihan…</p>}
    {data && !session && <div className="ll-note"><p>Masuk untuk menyimpan hasil, melanjutkan latihan, dan membuka level berikutnya.</p><a className="ll-button ll-primary" href={playLoginUrl()}>Masuk untuk berlatih</a></div>}
    {!packId && data && <>
      {(continuing || recommended) && <section className="ll-continue" aria-label="Rekomendasi latihan"><div className="ll-continue-mark"><Icon name={continuing ? 'play' : 'rocket'} /></div><div className="ll-continue-copy"><p className="ll-kicker">{continuing || recommended?.levels.some(level => level.mastered || level.resume) ? 'Lanjutkan petualanganmu' : 'Petualangan pertamamu'}</p><h2>{continuing?.title ?? recommended?.title}</h2><p>{continuing ? continuing.level_title.replace(/^\d+ · /, '') + ' · ' + continuing.answered + '/' + continuing.count + ' latihan terjawab' : recommended?.levels.some(level => level.mastered) ? 'Level berikutnya menunggumu. Teruskan langkahmu.' : 'Mulai dari level pertama. Dengar contohnya, lalu coba ucapkan.'}</p></div><button className="ll-button ll-primary" onClick={() => continuing ? onStart(continuing.id, continuing.pack_id) : recommended && onPack(recommended.id)}>{continuing ? 'Lanjutkan latihan' : 'Lihat perjalanan'}<Icon name="arrowRight" /></button></section>}
      <section id="ll-packs" aria-label="Pilihan materi SpeakQuest" tabIndex={-1}><div className="ll-heading"><div><p className="ll-kicker">Pilih petualanganmu</p><h2>Mau bisa apa hari ini?</h2><p className="ll-muted">Pilih materi yang kamu butuhkan. Setiap materi punya perjalanan dan progres sendiri.</p></div></div><div className="ll-catalog-grid">{data.data.map(pack => <LabMaterialCard key={pack.id} pack={pack} onOpen={() => onPack(pack.id)} />)}</div>
      {data.data.length === 0 && <div className="ll-empty"><h3>Materi sedang disiapkan.</h3><p>Coba kembali sebentar lagi untuk memulai petualanganmu.</p></div>}
      </section><LabPagination {...data.meta} onPage={onPage} />
    </>}
    {packId && selected && <section className="ll-pack ll-journey" aria-label={'Perjalanan ' + selected.title}><header className="ll-pack-heading"><div className="ll-pack-icon"><Icon name={materialIcon(selected.id)} /></div><div><p className="ll-kicker">Perjalanan belajarmu · {LAB_DIFFICULTIES[selected.difficulty ?? 'dasar']}</p><h1>{selected.title}</h1><p>{selected.description}</p></div><span className="ll-pack-count">{selected.levels.filter(level => level.mastered).length}/{selected.levels.length} level tuntas</span></header>
      <LabProgress pack={selected} />
      <p className="ll-muted">Semua latihan perlu dijawab tepat untuk membuka level berikutnya. Kamu boleh mencoba ulang. Latihan ketik dan teks bantuan dicatat tersendiri.</p>
      {selected.levels.every(level => level.mastered) && <div className="ll-note"><Icon name="trophy" /><p>Semua level tuntas! Kamu bisa melatihnya lagi atau menjelajahi materi berikutnya.</p><button className="ll-button" onClick={onBack}>Jelajahi materi lain</button></div>}
      <ol className="ll-levels ll-journey-levels">{selected.levels.map(level => <li className={'ll-level' + (level.mastered ? ' ll-mastered' : level.unlocked ? ' ll-level-ready' : ' ll-level-locked')} key={level.number} aria-current={level.unlocked && !level.mastered ? 'step' : undefined}>
        <div className="ll-level-top"><div className="ll-level-number">{level.mastered ? <Icon name="check" /> : String(level.number).padStart(2, '0')}</div><span className="ll-level-status"><Icon name={level.mastered ? 'check' : level.unlocked ? 'bolt' : 'shield'} />{level.mastered ? 'Tuntas' : level.unlocked ? 'Siap dicoba' : 'Terkunci'}</span></div>
        <div className="ll-level-copy"><p className="ll-kicker">Level {level.number}</p><h3>{level.title.replace(/^\d+ · /, '')}</h3><p>{level.count} latihan · {level.mastered ? 'Tuntas' : level.best_score !== null ? 'Skor terbaik ' + level.best_score : level.unlocked ? 'Dengar, ucapkan, taklukkan!' : 'Selesaikan level sebelumnya'}</p></div>
        <button className={'ll-button' + (level.unlocked ? ' ll-primary' : '')} disabled={!session || !level.unlocked || !!busy} onClick={() => { if (level.resume) onStart(level.resume, selected.id); else void start(selected.id, level.number) }}>
          {busy === selected.id + ':' + level.number ? 'Menyiapkan…' : !level.unlocked ? 'Terkunci' : level.resume ? 'Lanjutkan' : level.mastered ? 'Ulangi level' : 'Mulai level'}<Icon name={level.unlocked ? 'arrowRight' : 'shield'} />
        </button>
      </li>)}</ol></section>}
    {packId && data && !selected && <div className="ll-empty"><h2>Materi tidak tersedia.</h2><button className="ll-button" onClick={onBack}>Semua materi</button></div>}
    <details className="ll-guide"><summary><Icon name="help" /><span>Tentang latihan & penilaian</span><Icon name="chevronDown" /></summary><p>Latihan bebas jeda, tanpa nyawa atau pengurangan skor saat memutar contoh. Skor speaking mengukur kecocokan kata yang terdeteksi, belum menilai pelafalan. Paket bawaan memakai audio contoh yang sudah disiapkan; teks baru memakai suara bahasa Inggris dari perangkat.</p></details>
    </div>
  </>
}

function materialIcon(id: string) {
  return id === 'greetings-introductions' ? 'users' : id === 'daily-activities' ? 'clock' : id === 'asking-directions' ? 'arrowUpRight' : 'layers'
}
function LabProgress({ pack }: { pack: LabCatalog }) {
  const done = pack.levels.filter(level => level.mastered).length
  return <div className="ll-material-progress" role="progressbar" aria-label={'Progres ' + pack.title} aria-valuenow={done} aria-valuemin={0} aria-valuemax={pack.levels.length}><span style={{ width: done / pack.levels.length * 100 + '%' }} /></div>
}
function LabMaterialCard({ pack, onOpen }: { pack: LabCatalog; onOpen: () => void }) {
  const done = pack.levels.filter(level => level.mastered).length
  const started = done > 0 || pack.levels.some(level => level.resume || level.best_score !== null)
  const complete = done === pack.levels.length
  return <article className={'ll-material' + (complete ? ' ll-material-complete' : '')} data-topic={pack.id}>
    <div className="ll-material-cover"><span className="ll-cover-language" aria-hidden="true">EN</span><span className="ll-pack-count">{LAB_DIFFICULTIES[pack.difficulty ?? 'dasar']}</span><div className="ll-cover-art" aria-hidden="true"><span className="ll-cover-orbit" /><span className="ll-cover-mic"><Icon name="mic" /></span><span className="ll-cover-topic"><Icon name={materialIcon(pack.id)} /></span><span className="ll-cover-wave"><i /><i /><i /><i /><i /></span></div></div>
    <div className="ll-material-copy"><p className="ll-kicker">{pack.starter ? 'Misi awal SpeakQuest' : 'Paket latihan'}</p><h3>{pack.title}</h3><p>{pack.description}</p></div>
    <p className="ll-material-meta">{pack.levels.length} level · {pack.levels.reduce((sum, level) => sum + level.count, 0)} latihan · Listening & speaking</p>
    <LabProgress pack={pack} /><p className="ll-muted">{complete ? 'Semua level tuntas!' : done + ' dari ' + pack.levels.length + ' level tuntas'}</p>
    <button className="ll-button" onClick={onOpen} aria-label={(complete ? 'Latih lagi ' : started ? 'Lanjutkan ' : 'Mulai ') + pack.title}>{complete ? 'Latih lagi' : started ? 'Lanjutkan' : 'Mulai petualangan'}<Icon name={complete ? 'check' : 'arrowRight'} /></button>
  </article>
}

function LabPagination({ page, last_page, onPage }: { page: number; last_page: number; onPage: (page: number) => void }) {
  if (last_page < 2) return null
  return <nav className="ll-actions" aria-label="Halaman paket"><button className="ll-button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Sebelumnya</button><span>{page} / {last_page}</span><button className="ll-button" disabled={page >= last_page} onClick={() => onPage(page + 1)}>Berikutnya</button></nav>
}

function LabHistory({ onOpen, onBack }: { onOpen: (id: string) => void; onBack: () => void }) {
  const [data, setData] = useState<LabPage<LabSummary> | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [login, setLogin] = useState(false)
  useEffect(() => {
    let active = true
    void labApi.history(page).then(result => { if (active) { setData(result); setError(''); setLogin(false) } }).catch(e => {
      if (active) { setError(labError(e)); setLogin(e instanceof PlayApiError && e.status === 401) }
    })
    return () => { active = false }
  }, [page, reload])
  return <><div className="ll-heading"><div><p className="ll-kicker">Jejak belajarmu</p><h1>Riwayat SpeakQuest</h1></div><button className="ll-button" onClick={onBack}>Pilih latihan</button></div>
    <p className="ll-muted">Buka kembali jawaban, percobaan, dan pembahasan. Hasil mencatat speaking, listening, serta bantuan yang dipakai.</p>
    {error && <div className="ll-error" role="alert">{login ? 'Masuk untuk melihat riwayat akunmu.' : error}{login ? <a className="ll-button" href={playLoginUrl()}>Masuk</a> : <button className="ll-button" onClick={() => setReload(v => v + 1)}>Coba lagi</button>}</div>}
    {!data && !error && <p role="status">Memuat riwayat…</p>}
    {data?.data.length === 0 && <div className="ll-empty"><h2>Langkah pertamamu menunggu.</h2><p>Setelah mulai berlatih, hasilmu akan tersimpan di sini.</p><button className="ll-button ll-primary" onClick={onBack}>Pilih latihan</button></div>}
    <div className="ll-history">{data?.data.map(run => <article className="ll-history-card" key={run.id}><p className="ll-kicker">{run.phase === 'finished' ? 'Selesai' : run.phase === 'expired' ? 'Waktu simpan sesi berakhir' : 'Sedang berlatih'}</p><h2>{run.title}</h2><p>{run.level_title}</p><p className="ll-muted">{new Date(run.created_at).toLocaleString('id-ID')} · {run.answered}/{run.count} latihan</p><SkillTags skills={run.skills} />
      <div className="ll-heading"><strong>{run.phase === 'finished' ? run.score + '/100' : 'Hasil tersimpan'}</strong><button className="ll-button" onClick={() => onOpen(run.id)}>{run.phase === 'playing' ? 'Lanjutkan' : 'Lihat pembahasan'}</button></div></article>)}</div>
    {data && <LabPagination {...data.meta} onPage={next => { setData(null); setPage(next) }} />}
  </>
}
function SkillTags({ skills }: { skills: LabSummary['skills'] }) {
  return <div className="ll-tags">{Object.entries(skills).map(([skill, count]) => <span key={skill}>{skillLabels[skill as keyof typeof skillLabels]} · {count} percobaan</span>)}</div>
}

function LabSession({ id, onExit, onCatalog }: { id: string; onExit: () => void; onCatalog: (pack: string) => void }) {
  const [run, setRun] = useState<LabRun | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [failed, setFailed] = useState<{ run: LabRun; input: { action: 'answer' | 'next'; answer?: string; source?: LabSource }; id: string } | null>(null)
  useEffect(() => {
    let active = true
    void labApi.run(id).then(value => { if (active) { setRun(value); setError(''); setFailed(null) } }).catch(e => { if (active) setError(labError(e)) })
    return () => { active = false }
  }, [id, reload])
  const send = async (input: { action: 'answer' | 'next'; answer?: string; source?: LabSource }) => {
    if (!run || busy) return
    const request = failed ?? { run, input, id: crypto.randomUUID() }
    setBusy(true); setError('')
    try { setRun(await labApi.command(request.run, request.input, request.id)); setFailed(null) }
    catch (e) {
      setError(labError(e))
      if (e instanceof PlayApiError && e.status === 409) setReload(v => v + 1)
      else setFailed(request)
    } finally { setBusy(false) }
  }
  if (!run) return <div className="ll-empty">{error ? <><p role="alert">{error}</p><div className="ll-actions"><button className="ll-button" onClick={() => setReload(v => v + 1)}>Coba lagi</button><a className="ll-button" href={playLoginUrl()}>Masuk</a><button className="ll-button" onClick={onExit}>Riwayat</button></div></> : <p role="status">Membuka latihan…</p>}</div>
  if (run.phase !== 'playing') return <LabReview run={run} onExit={onExit} onCatalog={() => onCatalog(run.pack_id)} />
  return <GameViewport className="ll-active" label="Latihan SpeakQuest"><div className="ll-play-shell">
    <header className="ll-play-header"><button className="ll-button" onClick={onExit} disabled={busy}><Icon name="arrowLeft" />Keluar latihan</button><div><strong>SpeakQuest</strong><p>{run.level_title}</p></div><span className="ll-counter">{run.index + 1}/{run.count}</span></header>
    <div className="ll-progress" role="progressbar" aria-label="Progres level" aria-valuemin={0} aria-valuemax={run.count} aria-valuenow={run.index}><i style={{ width: (run.index / run.count * 100) + '%' }} /></div>
    <LabExercise key={run.id + ':' + run.index} run={run} busy={busy || !!failed} onAnswer={(answer, source) => { void send({ action: 'answer', answer, source }) }} onNext={() => { void send({ action: 'next' }) }} />
    {error && <div className="ll-error ll-request-error" role="alert"><p>{error}</p>{failed && <button className="ll-button" disabled={busy} onClick={() => { void send(failed.input) }}>Kirim ulang jawaban</button>}<button className="ll-button" disabled={busy} onClick={() => { setError(''); setReload(v => v + 1) }}>Muat sesi tersimpan</button></div>}
    <p className="ll-save-note">Jawaban terkirim tersimpan otomatis.</p>
  </div></GameViewport>
}

function LabExercise({ run, busy, onAnswer, onNext }: { run: LabRun; busy: boolean; onAnswer: (answer: string, source: LabSource) => void; onNext: () => void }) {
  const inline = usePhoneLayout()
  const task = run.task!
  const speech = useLabSpeech()
  const speaking = task.kind.startsWith('speak-')
  const [typing, setTyping] = useState(false)
  const [answer, setAnswer] = useState('')
  const [ordered, setOrdered] = useState<number[]>([])
  const [help, setHelp] = useState(false)
  const [detail, setDetail] = useState(false)
  const [reading, setReading] = useState(false)
  const [context, setContext] = useState(false)
  const latest = run.attempts.at(-1)
  const correct = run.attempts.some(a => a.correct)
  const canAnswer = !busy && !correct && run.attempts.length < 3
  const value = task.kind === 'listen-order' ? ordered.map(i => task.words[i]).join(' ') : speaking && !typing ? speech.transcript : answer
  const source: LabSource = speaking ? (typing ? 'typing' : 'microphone') : help ? 'reading' : task.kind === 'listen-choice' ? 'choice' : task.kind === 'listen-order' ? 'order' : 'typing'
  const submit = () => { speech.stopAudio(); onAnswer(value, source) }
  return <section className={inline ? "ll-exercise ll-phone" : "ll-exercise"}><div className="ll-task-intro"><p className="ll-kicker">{LAB_LABELS[task.kind]}</p><h1>{!inline && task.prompt.length > 180 ? 'Ikuti petunjuk latihan ini.' : task.prompt}</h1>
    {!inline && task.prompt.length > 180 && <button className="ll-button" onClick={() => setContext(true)}>Buka instruksi lengkap</button>}
    {task.text && (!inline && task.text.length > 90 ? <button className="ll-button" onClick={() => setReading(true)}>Buka teks bacaan</button> : <p className="ll-target" lang="en">{task.text}</p>)}
    {task.speech_text && <div className="ll-actions"><button className="ll-button ll-audio" disabled={speech.listening || busy} onClick={() => speech.playing ? speech.stopAudio() : speech.speak(task.speech_text, false, task.audio_url)}><Icon name={speech.playing ? 'pause' : 'play'} />{speech.playing ? 'Hentikan contoh' : 'Dengarkan contoh'}</button><button className="ll-button" disabled={speech.listening || busy} onClick={() => speech.speak(task.speech_text, true, task.audio_url)}>Lebih lambat</button>
      {!task.text && !speaking && <button className="ll-link" onClick={() => setHelp(true)}>Teks bantuan</button>}</div>}
    {help && <p className="ll-help-text" lang="en">{!inline && task.speech_text.length > 90 ? <button className="ll-button" onClick={() => setReading(true)}>Buka teks bantuan</button> : task.speech_text}<small>Dicatat sebagai latihan dengan teks bantuan.</small></p>}
    {speaking && <p className="ll-muted ll-speech-note">Ucapkan dalam bahasa Inggris. Periksa hasil deteksi sebelum mengirim. Skor mengukur kecocokan kata, belum pelafalan.</p>}
  </div><div className="ll-answer-area">
    {speaking && !typing ? <div className="ll-speaking"><button className={'ll-mic' + (speech.listening ? ' ll-recording' : '')} disabled={!canAnswer || !speech.supported} onClick={() => speech.listening ? speech.stop() : speech.start()}><Icon name="mic" /><span>{speech.listening ? 'Selesai bicara' : 'Mulai bicara'}</span></button>
      <p className="ll-transcript" aria-live="polite" lang="en">{speech.transcript || (speech.listening ? 'Mendengarkan…' : 'Hasil deteksi suaramu muncul di sini.')}</p>
      {!speech.supported && <p className="ll-muted">Pengenalan suara tidak tersedia di browser ini.</p>}
      <button className="ll-link" disabled={busy} onClick={() => { speech.reset(); setTyping(true); setAnswer('') }}>Gunakan latihan ketik</button>
    </div> : task.kind === 'listen-choice' ? <div className="ll-choices">{task.choices.map(choice => <button key={choice} lang="en" className={'ll-button' + (answer === choice ? ' ll-selected' : '')} aria-pressed={answer === choice} disabled={!canAnswer} onClick={() => setAnswer(choice)}>{choice}</button>)}</div> :
      task.kind === 'listen-order' ? <div className="ll-order"><div className="ll-arrangement" aria-label="Susunan jawaban">{ordered.length === 0 && <span>Klik kata sesuai urutannya</span>}{ordered.map((index, position) => <button className="ll-button ll-selected" key={index} disabled={!canAnswer} onClick={() => setOrdered(v => v.filter((_, i) => i !== position))}>{task.words[index]}</button>)}</div>{ordered.length < task.words.length && <div className="ll-word-bank">{task.words.map((word, index) => ordered.includes(index) ? null : <button className="ll-button" lang="en" key={index} disabled={!canAnswer} onClick={() => setOrdered(v => [...v, index])}>{word}</button>)}</div>}</div> :
        <label className="ll-input-label">{speaking ? 'Latihan ketik · tidak dicatat sebagai speaking' : 'Yang kamu dengar'}<textarea lang="en" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={500} rows={2} value={answer} disabled={!canAnswer} onChange={e => setAnswer(e.target.value)} />{speaking && speech.supported && <button type="button" className="ll-link" disabled={busy} onClick={() => { setTyping(false); setAnswer(''); speech.reset() }}>Kembali ke mikrofon</button>}</label>}
    {speech.error && <p className="ll-speech-error" role="alert">{speech.error}</p>}
  </div><footer className="ll-task-footer">
    {latest && <div className={'ll-feedback' + (correct ? ' ll-correct' : '')} role="status"><strong>{correct ? 'Tepat!' : 'Belum tepat'} · {latest.score}/100</strong><span>Percobaan {run.attempts.length}/3</span><button className="ll-link" onClick={() => setDetail(true)}>Lihat pembahasan</button></div>}
    <div className="ll-actions">{canAnswer && <button className="ll-button ll-primary" disabled={!value.trim() || speech.listening || busy || (task.kind === 'listen-order' && ordered.length !== task.words.length)} onClick={submit}>{busy ? 'Menyimpan…' : latest ? 'Coba jawaban lagi' : 'Kirim jawaban'}</button>}
      {latest && <button className={'ll-button' + (correct || !canAnswer ? ' ll-primary' : '')} disabled={busy || speech.listening} onClick={() => { speech.reset(); onNext() }}>{run.index + 1 === run.count ? 'Lihat hasil level' : 'Latihan berikutnya'}<Icon name="arrowRight" /></button>}</div>
  </footer>{detail && latest && <GameDialog title="Pembahasan latihan" onClose={() => setDetail(false)}><p>Jawabanmu: {latest.answer}</p><p>Contoh jawaban: {latest.target}</p><p>{latest.explanation}</p><p>{skillLabels[latest.skill]} · {latest.score}/100</p></GameDialog>}
    {reading && <GameDialog title="Teks bacaan" onClose={() => setReading(false)}><p lang="en">{task.text ?? task.speech_text}</p></GameDialog>}
    {context && <GameDialog title="Instruksi latihan" onClose={() => setContext(false)}><p>{task.prompt}</p></GameDialog>}
  </section>
}

function LabReview({ run, onExit, onCatalog }: { run: LabRun; onExit: () => void; onCatalog: () => void }) {
  return <><section className="ll-result"><p className="ll-kicker">{run.phase === 'expired' ? 'Sesi berakhir' : run.mastered ? 'Level tuntas!' : 'Terus berlatih'}</p><h1>{run.level_title}</h1>{run.phase === 'finished' && <strong className="ll-score">{run.score}<small>/100</small></strong>}<p>{run.mastered ? 'Semua latihan terjawab tepat. Level berikutnya siap dibuka.' : 'Ulangi level dan jawab semua latihan dengan tepat untuk membuka level berikutnya.'}</p><SkillTags skills={run.skills} /><div className="ll-actions"><button className="ll-button ll-primary" onClick={onCatalog}>Pilih level</button><button className="ll-button" onClick={onExit}>Riwayat latihan</button></div><p className="ll-muted">Nilai memakai percobaan terbaik tiap latihan. Speaking dinilai dari kata yang terdeteksi, bukan pelafalan. Bantuan tercatat di setiap percobaan.</p></section>
    <h2>Pembahasan & percobaan</h2><div className="ll-review">{run.review?.map((item, i) => <details key={i}><summary><span>{i + 1}. {LAB_LABELS[item.kind]}</span><span>{item.attempts.some(a => a.correct) ? 'Tepat' : item.attempts.length ? 'Perlu latihan' : 'Belum dijawab'}</span></summary><div><p>{item.prompt}</p><p lang="en"><strong>Contoh jawaban:</strong> {item.target}</p><p>{item.explanation}</p>{item.attempts.map((attempt: LabAttempt, n) => <div className="ll-attempt" key={n}><span>{n + 1} · {skillLabels[attempt.skill]} · {attempt.score}/100</span><p lang="en">{attempt.answer}</p></div>)}</div></details>)}</div></>
}
