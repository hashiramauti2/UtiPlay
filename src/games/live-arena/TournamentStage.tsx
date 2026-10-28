import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Brand } from '../../ui/Brand'
import { competitionCsvUrl, competitionMedia, type TournamentCommand, type TournamentParticipant, type TournamentResults, type TournamentSnapshot } from '../../services/tournament-api'
import './tournament-stage.css'

type Props = {
  snapshot: TournamentSnapshot; results: TournamentResults | null; remaining: number; busy: boolean; connected: boolean; error: string; qr: string
  fullscreen: { active: boolean; error: string; toggle: () => Promise<void> }
  execute: (action: string, extra?: Partial<TournamentCommand>) => Promise<boolean | undefined>
  answer: (choice: number) => Promise<void>; refresh: () => Promise<void>
}

function percent(value: number, total: number) { return total > 0 ? Math.round(value / total * 100) : 0 }

function visiblePlayers() {
  if (window.innerWidth >= 1800 && window.innerHeight >= 1040) return 54
  if (window.innerWidth >= 1000 && window.innerHeight >= 700) return 24
  if (window.innerWidth >= 650) return 12
  return 6
}

export function PlayerAvatar({ id }: { id: string }) {
  const seed = Array.from(id).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
  const colors = ['#46d9d1', '#a89aff', '#ffc857', '#ff91b6', '#83d879', '#64b9ff']
  return <svg className="ts-avatar" viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="7" width="54" height="52" rx={seed % 2 ? 20 : 14} fill={colors[seed % colors.length]} /><path d="M32 7V2M28 2h8" stroke={colors[seed % colors.length]} strokeWidth="3" strokeLinecap="round" /><rect x="12" y="21" width="40" height="23" rx="10" fill="#102440" /><circle cx="24" cy="32" r="4" fill="#fff" /><circle cx="40" cy="32" r="4" fill="#fff" /><path d={seed % 3 ? 'M26 50q6 5 12 0' : 'M26 50h12'} stroke="#102440" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>
}

function StageDialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (open && !ref.current?.open) ref.current?.showModal(); else if (!open) ref.current?.close() }, [open])
  return <dialog ref={ref} className="ts-dialog" onClose={onClose} aria-label={title}><header><h2>{title}</h2><button className="ts-button" onClick={onClose} aria-label={'Tutup ' + title}>Tutup ✕</button></header>{children}</dialog>
}

function PlayerCard({ player }: { player: TournamentParticipant }) {
  return <article className="ts-player"><PlayerAvatar id={player.id} /><div><strong title={player.name}>{player.name}</strong><small>{player.class_name}</small></div><span className={'ts-presence' + (player.connected ? ' is-online' : '')} title={player.connected ? 'Terhubung' : 'Menyambung kembali'} /></article>
}

export function TournamentStage({ snapshot: s, results, remaining, busy, connected, error, qr, fullscreen, execute, answer, refresh }: Props) {
  const host = s.role === 'host', projection = s.role === 'projection', participant = s.role === 'participant'
  const [limit, setLimit] = useState(visiblePlayers)
  const [playersOpen, setPlayersOpen] = useState(false), [shareOpen, setShareOpen] = useState(false), [adminOpen, setAdminOpen] = useState(false)
  const [reason, setReason] = useState(''), [detailId, setDetailId] = useState('')
  useEffect(() => { const resize = () => setLimit(visiblePlayers()); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize) }, [])
  const players = s.participants.filter(p => p.joined && !p.revoked)
  const deviceButtons = participant && s.presentation?.display_mode === 'projector'
  const mayAnswer = connected && !busy && s.status === 'active' && s.phase === 'answering' && remaining > 0 && !s.me?.answered && s.me?.can_answer
  const q = s.question, reveal = s.reveal, done = ['finished', 'expired'].includes(s.status)
  const number = s.kind === 'tie' ? s.index + 1 : (s.round - 1) * s.questions_per_round + s.index + 1
  const total = s.kind === 'tie' ? s.count : s.presentation?.total_questions ?? s.count
  const selected = results?.records.find(record => record.id === detailId)
  const meCorrect = reveal && s.me?.answered && s.me.choice === reveal.answer
  const activeRecords = results?.records ?? []
  const allReady = s.ready_count === s.joined_count && s.expected_count === s.joined_count
  const doStart = () => execute('start', allReady ? {} : { confirm_unready: true, reason: 'Guru memeriksa lobby dan memulai permainan.' })

  return <div className={'ts-stage' + (deviceButtons ? ' ts-controller' : '') + (done ? ' ts-finished' : '')}>
    <header className="ts-topbar"><Brand linked={false} className="ts-brand" /><div className="ts-session-title"><span>LIVE TOURNAMENT</span><strong>{s.title}</strong></div><div className="ts-pin"><small>PIN GAME</small><strong>{s.pin}</strong></div><span className="ts-head-count">{s.joined_count}/{s.capacity} pemain</span><button className="ts-icon-button" onClick={() => { void fullscreen.toggle() }} aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} title="Layar penuh">⛶</button></header>
    {(error || !connected || fullscreen.error) && <div className="ts-error" role="alert">{error || fullscreen.error || 'Menyambungkan kembali…'}{!connected && <button onClick={() => { void refresh() }}>Coba lagi</button>}</div>}
    <main className="ts-content">
      {s.status === 'lobby' && <section className="ts-lobby">
        {participant ? <div className="ts-welcome"><PlayerAvatar id={s.me?.id ?? s.id} /><span className="ts-kicker">KAMU SUDAH MASUK</span><h1>{s.me?.name}</h1><p>{s.me?.class_name}</p><div className="ts-waiting-dot" /><h2>Tunggu guru memulai</h2><p>{deviceButtons ? 'Baca soal di LCD, lalu pilih A, B, C, atau D di HP ini.' : 'Soal dan pilihan jawaban akan tampil di HP ini.'}</p></div> : <><div className="ts-lobby-heading"><div><span className="ts-kicker">ARENA SUDAH SIAP</span><h1>Siapa yang siap bermain?</h1><p>Buka <strong>{window.location.host}</strong>, masukkan PIN, lalu nama dan kelasmu.</p></div>{host && <button className="ts-button" onClick={() => setShareOpen(true)}>Bagikan PIN / QR ↗</button>}</div><div className="ts-roster-heading"><h2>Pemain di lobby <span>{s.joined_count}/{s.capacity}</span></h2><span>{s.joined_count === s.capacity ? 'Lobby penuh' : 'Menunggu pemain bergabung'}</span></div><div className="ts-player-grid">{players.slice(0, limit).map(player => <PlayerCard key={player.id} player={player} />)}</div>{!players.length && <div className="ts-empty"><PlayerAvatar id={s.id} /><h2>Tempatmu sudah disiapkan</h2><p>Nama dan avatar pemain akan muncul di sini.</p></div>}{players.length > limit && <button className="ts-more" onClick={() => setPlayersOpen(true)}>+{players.length - limit} lainnya · Lihat semua pemain</button>}</>}
      </section>}

      {s.phase === 'countdown' && s.status === 'active' && <section className="ts-countdown" aria-live="polite"><span className="ts-kicker">SOAL {number} / {total}</span><h1>Bersiap!</h1><strong>{Math.max(1, Math.ceil(remaining / 1000))}</strong><p>{deviceButtons ? 'Lihat soal di LCD. Siapkan tombol jawabanmu.' : 'Semua pemain mulai bersama.'}</p></section>}

      {q && <section className={'ts-question' + (reveal ? ' is-revealed' : '') + (q.prompt.length > 220 || q.options.join('').length > 380 ? ' is-dense' : '')}>
        <div className="ts-question-heading"><span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span><span>{reveal ? 'Jawaban ditutup' : `${s.answered_count}/${s.joined_count} sudah menjawab`}</span><strong className={'ts-timer' + (remaining <= 5000 && !reveal ? ' is-urgent' : '')} role="timer" aria-label="Sisa waktu">{reveal ? '✓' : s.status === 'paused' ? 'Ⅱ' : Math.ceil(remaining / 1000)}<small>{reveal ? 'hasil' : 'detik'}</small></strong></div>
        {deviceButtons ? <div className="ts-phone-prompt"><h1>{reveal ? reveal.void ? 'Soal dibatalkan' : !s.me?.answered ? 'Waktu habis' : meCorrect ? 'Jawabanmu benar!' : 'Belum tepat' : s.me?.answered ? 'Jawaban terkirim!' : 'Lihat soal di LCD'}</h1><p>{reveal ? reveal.void ? 'Soal ini tidak dihitung dalam skor.' : `Jawaban benar: ${'ABCD'[reveal.answer]}` : s.me?.answered ? 'Tunggu hasil jawaban bersama pemain lain.' : 'Pilih tombol yang sesuai dengan jawabanmu.'}</p></div> : <div className={'ts-prompt' + (q.image_url ? ' has-image' : '')}><h1>{q.prompt}</h1>{q.image_url && <img src={competitionMedia(q.image_url)} alt={q.image_alt || 'Ilustrasi pertanyaan'} />}</div>}
        {reveal && !deviceButtons && <div className="ts-answer-chart" aria-label="Statistik pilihan jawaban">{q.options.map((option, i) => <div key={i} className={'ts-result-option ts-color-' + i + (i === reveal.answer && !reveal.void ? ' is-correct' : '')}><div className="ts-bar-track"><div className="ts-bar" style={{ height: `${Math.max(3, reveal.counts[i] / Math.max(1, reveal.total) * 100)}%` }} /><strong>{reveal.counts[i]}</strong></div><span className="ts-answer-letter">{'ABCD'[i]}</span><p>{option}</p><small>{i === reveal.answer && !reveal.void ? `✓ Jawaban benar · ${percent(reveal.counts[i], reveal.total)}%` : `${percent(reveal.counts[i], reveal.total)}% pemain`}</small></div>)}</div>}
        {(!reveal || deviceButtons) && <div className="ts-answers" role="group" aria-label="Pilihan jawaban">{q.options.map((option, i) => participant ? <button key={i} className={'ts-answer ts-color-' + i + (s.me?.choice === i ? ' is-selected' : '') + (reveal && i === reveal.answer && !reveal.void ? ' is-correct' : '')} disabled={!mayAnswer} aria-label={'Pilih ' + 'ABCD'[i]} aria-pressed={s.me?.choice === i} onClick={() => { void answer(i) }}><span className="ts-answer-letter">{'ABCD'[i]}</span>{!deviceButtons && <strong>{option}</strong>}{reveal && i === reveal.answer && !reveal.void && <span>✓</span>}</button> : <div key={i} className={'ts-answer ts-color-' + i}><span className="ts-answer-letter">{'ABCD'[i]}</span><strong>{option}</strong></div>)}</div>}
        {reveal && <div className="ts-explanation" role="status">{reveal.void ? <strong>Soal dibatalkan dari penilaian.</strong> : <><strong>Jawaban benar: {'ABCD'[reveal.answer]}</strong>{reveal.explanation && <span>{reveal.explanation}</span>}</>}<small>{reveal.blank} tidak menjawab · {reveal.total} pemain</small></div>}
        {participant && !reveal && <p className="ts-answer-status" role="status">{busy ? 'Mengirim jawaban…' : !s.me?.can_answer ? 'Babak ini untuk peserta pemecah seri.' : s.me?.answered ? `Jawaban ${'ABCD'[s.me.choice!]} diterima. Menunggu hasil…` : s.status === 'paused' ? 'Permainan dijeda guru.' : 'Jawaban hanya dapat dikirim satu kali.'}</p>}
      </section>}
      {s.status === 'paused' && <div className="ts-paused" role="status"><h2>Permainan dijeda</h2><p>Tunggu guru melanjutkan. Waktu menjawab ikut berhenti.</p></div>}
      {s.phase === 'between-rounds' && <section className="ts-countdown"><h1>Babak selesai</h1><p>Guru akan melanjutkan ke soal berikutnya.</p></section>}

      {done && <section className="ts-results"><span className="ts-kicker">{s.result_state === 'final' ? 'HASIL FINAL' : 'HASIL PERMAINAN · SEMENTARA'}</span><h1>{s.status === 'expired' ? 'Sesi sudah berakhir' : 'Permainan selesai!'}</h1><p>{s.result_state === 'final' ? 'Hasil telah disahkan guru.' : 'Jawaban tersimpan. Guru dapat meninjau dan mengesahkan hasil.'}</p><div className="ts-ranking">{s.ranking.filter(row => row.rank <= 3).map(row => <article key={row.id}><span className="ts-place">#{row.rank}</span><PlayerAvatar id={row.id} /><strong>{row.name}</strong><small>{row.class_name}</small><b>{row.score} poin{row.tie_score > 0 && <small>Seri: {row.tie_score} poin</small>}</b></article>)}</div>{!projection && <><h2>{host ? 'Laporan peserta' : 'Hasilmu'}</h2><p>Benar, salah, dan kosong dihitung dari soal utama yang sah. Soal seri dicatat terpisah.</p>{!results && <p role="status">Memuat rincian jawaban…</p>}<div className="ts-report-list">{(host ? activeRecords : results?.records ?? []).map(record => <button key={record.id} onClick={() => setDetailId(record.id)} className="ts-report-row"><span>#{record.rank ?? '—'}</span><PlayerAvatar id={record.id} /><span><strong>{record.name}</strong><small>{record.class_name}{record.revoked ? ' · Dikeluarkan' : ''}</small><span className="ts-score-bar" aria-label={`Benar ${percent(record.correct ?? 0, (record.correct ?? 0) + (record.wrong ?? 0) + (record.blank ?? 0))}%, salah ${percent(record.wrong ?? 0, (record.correct ?? 0) + (record.wrong ?? 0) + (record.blank ?? 0))}%, kosong ${percent(record.blank ?? 0, (record.correct ?? 0) + (record.wrong ?? 0) + (record.blank ?? 0))}%`}><i style={{ flex: record.correct ?? 0 }} /><i style={{ flex: record.wrong ?? 0 }} /><i style={{ flex: record.blank ?? 0 }} /></span><small>{record.correct ?? 0} benar · {record.wrong ?? 0} salah · {record.blank ?? 0} kosong{record.void ? ` · ${record.void} dibatalkan` : ''}</small></span><b>{record.score}<small>poin{record.tie_score > 0 ? ` · seri ${record.tie_score}` : ''} · rincian ↗</small></b></button>)}</div>{host && <a className="ts-button" href={competitionCsvUrl(s.id)} download>Unduh laporan CSV ↓</a>}</>}</section>}
    </main>
    <footer className="ts-controls"><div>{host ? <button className="ts-quiet" onClick={() => setAdminOpen(true)}>Kelola permainan</button> : <span>{participant ? `${s.me?.name ?? ''} · ${s.me?.class_name ?? ''}` : 'UtiPlay · Dipandu guru'}</span>}<small>{s.status === 'lobby' ? 'Satu perangkat untuk satu pemain' : 'Benar +100 · Salah / kosong 0'}</small></div><div className="ts-primary-controls">
      {host && s.status === 'lobby' && <button className="ts-button ts-primary" disabled={busy || !connected || !s.joined_count} onClick={() => { void doStart() }}>Mulai soal ▶</button>}
      {host && s.status === 'active' && ['answering', 'countdown'].includes(s.phase) && <button className="ts-button" disabled={busy || !connected} onClick={() => { void execute('pause') }}>Jeda Ⅱ</button>}
      {host && s.status === 'active' && s.phase === 'answering' && <button className="ts-button" disabled={busy || !connected} onClick={() => { void execute('lock') }}>Tutup jawaban</button>}
      {host && s.status === 'paused' && <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { void execute('resume') }}>Lanjutkan ▶</button>}
      {host && s.status === 'active' && ['revealed', 'locked'].includes(s.phase) && <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { void execute('next') }}>{s.index + 1 === s.count && (!s.remaining_questions || s.kind === 'tie' || number >= total) ? 'Lihat hasil akhir →' : 'Soal berikutnya →'}</button>}
      {host && s.status === 'active' && s.phase === 'between-rounds' && <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { void execute('draw') }}>Soal berikutnya →</button>}
      {host && done && <a className="ts-button ts-primary" href="/?view=studio&game=question-bank">Kembali ke bank soal</a>}
      {!host && !done && <span className="ts-follow">{s.status === 'lobby' ? 'Menunggu guru memulai' : reveal ? 'Menunggu soal berikutnya' : 'Bermain bersama'}</span>}
    </div></footer>
    <StageDialog open={playersOpen} onClose={() => setPlayersOpen(false)} title="Semua pemain"><p>{s.joined_count}/{s.capacity} pemain masuk</p><div className="ts-all-players">{players.map(player => <PlayerCard key={player.id} player={player} />)}</div></StageDialog>
    <StageDialog open={shareOpen} onClose={() => setShareOpen(false)} title="Gabung permainan"><div className="ts-share"><strong>{s.pin}</strong>{qr && <img src={qr} alt="QR untuk bergabung Tournament" />}<p>Buka {window.location.host} → Gabung dengan PIN</p><a href={'/?game=live-tournament&pin=' + s.pin}>Buka tautan peserta</a></div></StageDialog>
    <StageDialog open={adminOpen} onClose={() => setAdminOpen(false)} title="Kelola permainan"><p>{s.joined_count}/{s.capacity} pemain · {s.identity_mode === 'account' ? 'Login diwajibkan' : 'Tanpa akun'} · {s.presentation?.display_mode === 'projector' ? 'Pakai LCD' : 'Soal di HP'}</p><a className="ts-button" href={`/?game=live-tournament&room=${s.id}&projection=1`} target="_blank" rel="noreferrer">Buka tayangan terpisah ↗</a><a className="ts-button" href={'/?game=live-tournament&room=' + s.id + '&manage=1'} target="_blank" rel="noreferrer">Koreksi, pemecah seri & pemulihan peserta ↗</a><div className="ts-admin-players">{players.map(p => <div key={p.id}><PlayerCard player={p} /><button className="ts-button" disabled={busy || s.result_state === 'final'} onClick={() => { void execute('revoke', { participant_id: p.id }) }}>Keluarkan</button></div>)}</div>{!done && <button className="ts-button ts-danger" disabled={busy} onClick={() => { void execute('end').then(ok => { if (ok) setAdminOpen(false) }) }}>Akhiri permainan</button>}{done && s.result_state === 'provisional' && <button className="ts-button ts-primary" disabled={busy} onClick={() => { void execute('finalize').then(ok => { if (ok) setAdminOpen(false) }) }}>Sahkan hasil final</button>}{done && s.result_state === 'final' && <label className="ts-admin-reason">Alasan amandemen<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} /><button className="ts-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('amend', { reason }) }}>Buka amandemen</button></label>}</StageDialog>
    <StageDialog open={!!selected} onClose={() => setDetailId('')} title={selected ? 'Jawaban ' + selected.name : 'Rincian jawaban'}>{selected && <><p>{selected.class_name} · {selected.score} poin</p>{results?.questions.map((question, i) => { const response = selected.answers[question.id]; const change = question.correction; const correct = change?.answer ?? question.answer; return <article className="ts-answer-review" key={question.id}><h3>{i + 1}. {question.prompt}</h3><p>Jawaban: {response ? `${'ABCD'[response.choice]}. ${question.options[response.choice]}` : 'Tidak menjawab'}</p><p>Kunci: {'ABCD'[correct]}. {question.options[correct]}</p><strong>{change?.void ? 'Dibatalkan dari penilaian' : !response ? 'Kosong' : response.choice === correct ? 'Benar' : 'Salah'}</strong>{question.explanation && <p>{question.explanation}</p>}</article> })}</>}</StageDialog>
  </div>
}
