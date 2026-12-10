import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { competitionApi, competitionError, tournamentReportPath, type TournamentHostReport, type TournamentReportSummary } from '../services/tournament-api'
import { StudioArchiveActions } from './StudioArchiveActions'
import { Icon } from '../ui/Icon'
import { reportAnswer, reportDate, reportStatus, tournamentReportModel, type ReportParticipant } from './tournament-report-model'
import './tournament-reports.css'

const percentage = (value: number | null) => value === null ? '—' : `${Math.round(value * 100)}%`
const points = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 1 })

export function TournamentReports({ canAuthor }: { canAuthor: boolean }) {
  const params = new URLSearchParams(window.location.search)
  if (!canAuthor) return <section className="studio-panel"><h2>Laporan Tournament</h2><p>Laporan kelas tersedia untuk guru yang menjadi host permainan.</p></section>
  return params.get('report') ? <ReportDetail id={params.get('report')!} bankId={params.get('bank') ?? undefined} /> : <ReportList bankId={params.get('bank') ?? undefined} />
}

function ReportList({ bankId }: { bankId?: string }) {
  const [events, setEvents] = useState<TournamentReportSummary[]>([]), [next, setNext] = useState<number | null>(null)
  const [search, setSearch] = useState(''), [query, setQuery] = useState(''), [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [attempt, setAttempt] = useState(0)
  const requestVersion = useRef(0)
  useEffect(() => {
    const version = ++requestVersion.current
    void competitionApi.reports({ bank: bankId, q: query, status }).then(result => {
      if (version !== requestVersion.current) return
      setEvents(result.events); setNext(result.next_before); setError('')
    }).catch(problem => { if (version === requestVersion.current) setError(competitionError(problem)) })
      .finally(() => { if (version === requestVersion.current) setLoading(false) })
    return () => { requestVersion.current = version + 1 }
  }, [bankId, query, status, attempt])
  const more = async () => {
    if (!next || loading) return
    const version = requestVersion.current
    setLoading(true); setError('')
    try {
      const result = await competitionApi.reports({ bank: bankId, q: query, status, before: next })
      if (version === requestVersion.current) { setEvents(current => [...current, ...result.events]); setNext(result.next_before) }
    } catch (problem) { if (version === requestVersion.current) setError(competitionError(problem)) }
    finally { if (version === requestVersion.current) setLoading(false) }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); setLoading(true); setError(''); if (query === search.trim()) setAttempt(value => value + 1); else setQuery(search.trim()) }
  return <div className="tr-page">

    <section className="studio-panel tr-library">
      <div className="tr-section-heading"><div><h2>Riwayat & laporan</h2><p>Hanya sesi yang kamu pandu sebagai host.</p></div>{bankId && <a className="studio-button" href={tournamentReportPath()}>Semua bank soal</a>}</div>
      {bankId && <p className="studio-notice">Menampilkan permainan dari bank soal yang dipilih.</p>}
      <form className="tr-filters" onSubmit={submit}>
        <label><span>Cari permainan atau bank soal</span><input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} placeholder="Misalnya: COC sesi 1" /></label>
        <label><span id="tr-status-label">Status permainan</span><select aria-labelledby="tr-status-label" value={status} onChange={event => { setLoading(true); setStatus(event.target.value) }}><option value="all">Semua status</option><option value="completed">Selesai / berakhir</option><option value="ongoing">Lobby / sedang berlangsung</option><option value="archived">Arsip</option></select></label>
        <button className="studio-button" type="submit"><Icon name="search" />Cari</button>
      </form>
      {error && <p className="studio-error" role="alert">{error} <button className="studio-button" onClick={() => { setLoading(true); setAttempt(value => value + 1) }}>Coba lagi</button></p>}
      {!loading && !error && events.length === 0 && <div className="tr-empty"><Icon name="layers" /><h3>Belum ada permainan yang cocok</h3><p>Hasil Live Tournament akan tersimpan di sini setelah kamu membuka permainan.</p><a className="studio-button" href="/?view=studio&game=question-bank">Buka Bank Soal</a></div>}
      <div className="tr-sessions">{events.map(event => {
        const complete = ['finished', 'expired'].includes(event.status)
        const canDelete = complete || event.status === 'cancelled'
        return <article className="tr-session" key={event.id}>
          <span className="tr-session-icon"><Icon name={complete ? 'trophy' : 'play'} /></span>
          <div><div className="tr-badges"><span className={'tr-badge' + (complete ? ' is-complete' : '')}>{reportStatus[event.status] ?? event.status}</span>{complete && <span className="tr-badge">{event.result_state === 'final' ? 'Hasil final' : 'Hasil sementara'} · r{event.result_revision}</span>}</div><h3>{event.status === 'cancelled' ? event.title : <a href={complete ? tournamentReportPath(event.id, bankId) : '/?game=live-tournament&room=' + event.id}>{event.title}</a>}</h3><p>{event.bank.title} · versi {event.bank.version}</p><small>Dibuat {reportDate(event.created_at)}</small></div>
          <div className="tr-session-numbers"><strong>{event.participants_count}<small>peserta</small></strong><strong>{event.questions_count}<small>soal dibuka</small></strong></div>
          <div className="studio-archive-actions">
            {event.status !== 'cancelled' && <a className="studio-button" href={complete ? tournamentReportPath(event.id, bankId) : '/?game=live-tournament&room=' + event.id}>{complete ? 'Buka laporan' : 'Lanjutkan live'}<Icon name="arrowRight" /></a>}
            <StudioArchiveActions title={event.title} archived={!!event.archived_at} disabled={loading} canDelete={canDelete}
              archiveMessage={canDelete ? undefined : 'akan dipindahkan ke Arsip Laporan. Sesi tetap berjalan dan bisa dihapus setelah berakhir.'}
              deleteMessage="beserta peserta, jawaban, dan hasil sesi akan dihapus permanen."
              onArchive={value => competitionApi.setReportArchive(event.id, value)}
              onDelete={() => competitionApi.deleteReport(event.id)}
              onChanged={() => { setLoading(true); setAttempt(value => value + 1) }} />
          </div>
        </article>
      })}</div>
      {loading && <p role="status">Memuat laporan…</p>}
      {next && <button className="studio-button tr-more" disabled={loading} onClick={() => { void more() }}>Muat permainan sebelumnya</button>}
    </section>
  </div>
}

function ReportDetail({ id, bankId }: { id: string; bankId?: string }) {
  const [report, setReport] = useState<TournamentHostReport | null>(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0)
  const [exporting, setExporting] = useState(false), [exportError, setExportError] = useState('')
  const [tab, setTab] = useState(() => { const value = new URLSearchParams(window.location.search).get('tab'); return value === 'participants' || value === 'questions' ? value : 'summary' })
  const [search, setSearch] = useState(''), [questionSearch, setQuestionSearch] = useState('')
  const [selected, setSelected] = useState<ReportParticipant | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let alive = true
    void competitionApi.results(id).then(value => {
      if (!alive) return
      if (!value.role || !value.event) throw new Error('Laporan belum dapat ditampilkan. Coba perbarui halaman.')
      if (value.role !== 'host') throw new Error('Laporan kelas hanya tersedia untuk guru yang menjadi host permainan.')
      setReport({ ...value, role: 'host', event: value.event }); setError('')
    }).catch(problem => { if (alive) setError(competitionError(problem)) })
    return () => { alive = false }
  }, [id, attempt])
  const model = useMemo(() => report ? tournamentReportModel(report) : null, [report])
  const download = async () => {
    if (!report || exporting) return
    setExporting(true); setExportError('')
    try { const { downloadTournamentWorkbook } = await import('./tournament-report-download'); await downloadTournamentWorkbook(report) }
    catch (problem) { setExportError(competitionError(problem)) }
    finally { setExporting(false) }
  }
  const switchTab = (value: string) => {
    setTab(value)
    const url = new URL(window.location.href); url.searchParams.set('tab', value)
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }
  if (error || !report || !model) return <section className="studio-panel tr-page"><a className="tr-back" href={tournamentReportPath(undefined, bankId)}>← Semua laporan</a><h2>Laporan permainan</h2><p role={error ? 'alert' : 'status'}>{error || 'Memuat hasil permainan…'}</p>{error && <button className="studio-button" onClick={() => setAttempt(value => value + 1)}>Coba lagi</button>}</section>
  const participants = model.participants.filter(participant => `${participant.name} ${participant.class_name}`.toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id')))
  const questions = model.questions.filter(({ question }) => `${question.prompt} ${question.topic}`.toLocaleLowerCase('id').includes(questionSearch.toLocaleLowerCase('id')))
  return <div className="tr-page">
    <a className="tr-back" href={tournamentReportPath(undefined, bankId)}><Icon name="arrowLeft" />Semua laporan</a>
    <header className="tr-report-heading"><div><div className="tr-badges"><span className="tr-badge">Live Tournament</span><span className={'tr-badge' + (report.result_state === 'final' ? ' is-complete' : '')}>{report.result_state === 'final' ? 'Hasil final' : 'Hasil sementara'} · revisi {report.result_revision}</span></div><h2>{report.event.title}</h2><p>{report.event.bank.title} · versi {report.event.bank.version}<br /><small>Dibuat {reportDate(report.event.created_at)}</small></p></div><div className="tr-heading-actions"><button className="studio-button studio-button-primary" disabled={exporting} onClick={() => { void download() }}><Icon name="layers" />{exporting ? 'Menyiapkan Excel…' : 'Unduh Excel (.xlsx)'}</button><button className="studio-button" onClick={() => setAttempt(value => value + 1)}><Icon name="refresh" />Perbarui laporan</button></div></header>
    {exportError && <p className="studio-error" role="alert">{exportError}</p>}
    {report.result_state !== 'final' && <p className="studio-notice">Hasil sementara. Peringkat dan poin dapat berubah setelah guru mengoreksi atau mengesahkan hasil. Excel mencatat revisi yang sedang ditampilkan.</p>}
    <nav className="tr-tabs" aria-label="Bagian laporan">{[['summary', 'Ringkasan'], ['participants', `Peserta (${model.participants.length})`], ['questions', `Soal (${model.questions.length})`]].map(([value, label]) => <button key={value} className={tab === value ? 'is-active' : ''} aria-pressed={tab === value} onClick={() => switchTab(value)}>{label}</button>)}</nav>
    {tab === 'summary' && <>
      <section className="tr-metrics" aria-label="Ringkasan hasil"><article className="tr-accuracy"><span>Akurasi kelas</span><strong>{percentage(model.accuracy)}</strong><p>{model.correct} benar dari {model.correct + model.wrong + model.blank} kesempatan menjawab soal utama.</p></article><article><Icon name="users" /><strong>{model.ranked.length}</strong><span>Peserta dalam peringkat</span></article><article><Icon name="layers" /><strong>{model.validQuestions}<small> / {model.mainQuestions}</small></strong><span>Soal utama sah / dibuka</span></article><article><Icon name="bolt" /><strong>{points(model.averageScore)}</strong><span>Rata-rata poin utama</span></article></section>
      <section className="studio-panel"><div className="tr-section-heading"><div><span className="section-kicker">Papan juara</span><h2>Urutan teratas</h2><p>Peringkat mengikuti poin utama, lalu poin pemecah seri.</p></div><button className="studio-button" onClick={() => switchTab('participants')}>Semua peserta<Icon name="arrowRight" /></button></div><div className="tr-podium">{model.ranked.slice(0, 3).map(participant => <article key={participant.id}><span className="tr-medal"><Icon name="trophy" /><b>#{participant.rank}</b></span><h3>{participant.name}</h3><p>{participant.class_name}</p><strong>{points(participant.score)}<small> poin</small></strong>{participant.tie_score > 0 && <small>+ {participant.tie_score} poin pemecah seri</small>}</article>)}</div>{!model.ranked.length && <p>Belum ada peserta dalam peringkat.</p>}<p className="tr-note">Menampilkan hingga tiga peserta teratas. Skor seri dapat memiliki peringkat yang sama; soal dibatalkan dan peserta yang dikeluarkan tidak masuk akurasi kelas.</p></section>
      <section className="studio-panel tr-export-info"><Icon name="layers" /><div><h3>Siap dibawa ke Excel</h3><p>Empat lembar: Ringkasan, Peringkat, Soal, dan Jawaban per Soal. Berisi semua peserta dan soal yang dibuka, termasuk keterangan koreksi serta poin pemecah seri.</p></div></section>
    </>}
    {tab === 'participants' && <section className="studio-panel"><div className="tr-section-heading"><div><h2>Peringkat peserta</h2><p>Total poin adalah poin utama. Poin seri ditampilkan terpisah.</p></div><label className="tr-inline-search"><span>Cari nama atau kelas</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label></div><div className="tr-table-scroll" tabIndex={0} role="region" aria-label="Tabel peringkat peserta"><table className="tr-table"><thead><tr><th scope="col">Peringkat</th><th scope="col">Nama & kelas</th><th scope="col">Benar</th><th scope="col">Salah</th><th scope="col">Kosong</th><th scope="col">Total poin</th><th scope="col">Poin seri</th><th scope="col">Rincian</th></tr></thead><tbody>{participants.map(participant => <tr key={participant.id}><td><span className="tr-rank">{participant.rank != null && !participant.revoked ? '#' + participant.rank : '—'}</span></td><th scope="row"><strong>{participant.name}</strong><small>{participant.class_name}{participant.revoked ? ' · Dikeluarkan' : ''}</small></th><td className="tr-correct">{participant.correct ?? 0}</td><td>{participant.wrong ?? 0}</td><td>{participant.blank ?? 0}</td><td><strong>{points(participant.score)}</strong></td><td>{participant.tie_score}</td><td><button className="studio-button" aria-label={'Lihat jawaban ' + participant.name} onClick={() => { setSelected(participant); dialog.current?.showModal() }}>Jawaban<Icon name="arrowUpRight" /></button></td></tr>)}</tbody></table></div>{participants.length === 0 && <p>Tidak ada peserta yang cocok.</p>}</section>}
    {tab === 'questions' && <section className="studio-panel"><div className="tr-section-heading"><div><h2>Analisis per soal</h2><p>Akurasi soal dihitung dari jawaban yang masuk. Kosong dicatat terpisah.</p></div><label className="tr-inline-search"><span>Cari pertanyaan atau topik</span><input type="search" value={questionSearch} onChange={event => setQuestionSearch(event.target.value)} /></label></div><div className="tr-question-list">{questions.map(({ question, number, correct, wrong, answered, blank, accuracy }) => <details className="tr-question" key={question.id}><summary><span className="tr-question-number">{number}</span><span><strong>{question.prompt}</strong><small>Babak {question.round ?? '—'} · {question.kind === 'tie' ? 'Pemecah seri' : 'Utama'}{question.topic ? ' · ' + question.topic : ''}</small></span><span className="tr-question-rate">{question.correction?.void ? 'Dibatalkan' : percentage(accuracy)}<small>{question.correction?.void ? '0 poin' : 'jawaban benar'}</small></span><Icon name="chevronDown" /></summary><div className="tr-question-content"><p>{correct} benar · {wrong} salah · {blank === null ? `${answered} jawaban masuk` : `${blank} kosong`}</p><ol type="A">{question.options.map((option, index) => <li className={index === (question.correction?.answer ?? question.answer) ? 'tr-correct' : ''} key={index}>{option}{index === (question.correction?.answer ?? question.answer) ? ' ✓ Kunci jawaban' : ''}</li>)}</ol>{question.correction && <p className="studio-notice">{question.correction.void ? 'Soal dibatalkan' : 'Kunci dikoreksi'}{question.correction.reason ? ': ' + question.correction.reason : ''}</p>}{question.explanation && <p>{question.explanation}</p>}</div></details>)}</div>{questions.length === 0 && <p>Tidak ada soal yang cocok.</p>}<p className="tr-note">Statistik mengecualikan peserta yang dikeluarkan. Soal seri tidak masuk akurasi kelas; tanpa jawaban seri ditandai — karena tidak semua peserta mengikuti pemecah seri.</p></section>}
    <dialog ref={dialog} className="tr-participant-dialog arcade-scrollbar" aria-labelledby="tr-participant-title" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}><header><div><span className="section-kicker">Rincian jawaban</span><h2 id="tr-participant-title">{selected?.name ?? 'Peserta'}</h2><p>{selected?.class_name} · {selected?.score} poin utama · {selected?.tie_score} poin seri</p></div><button className="studio-button" aria-label="Tutup rincian jawaban" onClick={() => dialog.current?.close()}><Icon name="close" /></button></header>{selected && model.questions.map(({ question, number }) => { const answer = reportAnswer(selected, question); return <article className="tr-answer-detail" key={question.id}><div><span>Soal {number} · {question.kind === 'tie' ? 'Pemecah seri' : 'Utama'}</span><strong className={'tr-answer-state is-' + answer.status.toLowerCase()}>{answer.status}</strong></div><h3>{question.prompt}</h3><p>Jawaban: <strong>{answer.chosen}</strong></p><p>Kunci: {answer.key}</p><small>{answer.mainPoints} poin utama · {answer.tiePoints} poin seri</small></article> })}</dialog>
  </div>
}
