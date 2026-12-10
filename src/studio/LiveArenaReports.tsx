import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { liveApi, liveReportPath, type LiveReportDetail, type LiveReportFilters, type LiveReportParticipant, type LiveReportRoom } from '../services/live-api'
import { StudioArchiveActions } from './StudioArchiveActions'
import { Icon } from '../ui/Icon'
import { reportDate } from './tournament-report-model'
import './tournament-reports.css'
import './live-reports.css'

const MODE_LABELS: Record<string, string> = {
  'live-quiz': 'Live Quiz',
  'battle-private': 'Battle Privat',
  'battle-public': 'Battle Publik',
  'arcade-race': 'Arcade Race',
  'battle-royale': 'Battle Royale',
  'boss-raid': 'Boss Raid',
}

const STATUS_LABELS: Record<string, string> = {
  lobby: 'Lobby',
  countdown: 'Hitung mundur',
  active: 'Berlangsung',
  paused: 'Dijeda',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
  expired: 'Berakhir',
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua status' },
  { value: 'live', label: 'Sedang berlangsung' },
  { value: 'finished', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'expired', label: 'Berakhir' },
  { value: 'archived', label: 'Arsip' },
]

const MODE_OPTIONS = [
  { value: '', label: 'Semua mode' },
  { value: 'live-quiz', label: 'Live Quiz' },
  { value: 'battle-private', label: 'Battle Privat' },
  { value: 'battle-public', label: 'Battle Publik' },
  { value: 'arcade-race', label: 'Arcade Race' },
  { value: 'battle-royale', label: 'Battle Royale' },
  { value: 'boss-raid', label: 'Boss Raid' },
]

const points = (value: number | null | undefined) => (value ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function modeLabel(mode: string): string {
  return MODE_LABELS[mode] ?? mode
}

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status
}

function outcomeLabel(room: { mode: string; status: string; winner_names: string[]; outcome?: { reason: string; winners: string[]; team_won?: boolean } | null }): string {
  if (room.status === 'cancelled') return 'Dibatalkan'
  if (room.status === 'expired') return 'Waktu habis'
  if (room.status !== 'finished') return 'Belum selesai'
  if (room.mode === 'boss-raid') {
    return room.outcome?.team_won ? 'Kelas menang' : 'Boss bertahan'
  }
  if (room.winner_names.length === 0) return 'Tanpa pemenang'
  return room.winner_names.join(', ')
}

export function LiveArenaReports({ canAuthor }: { canAuthor: boolean }) {
  const params = new URLSearchParams(window.location.search)
  const roomId = params.get('report')
  if (!canAuthor) {
    return (
      <section className="studio-panel">
        <h2>Laporan Live Arena &amp; Battle</h2>
        <p>Laporan tersedia di Studio untuk guru yang menjadi host sesi.</p>
      </section>
    )
  }
  return roomId ? <LiveReportDetailView key={roomId} roomId={roomId} /> : <LiveReportList />
}

function LiveReportList() {
  const [rooms, setRooms] = useState<LiveReportRoom[]>([])
  const [meta, setMeta] = useState({ page: 1, last_page: 1, total: 0, classes: [] as string[] })
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('all')
  const [mode, setMode] = useState('')
  const [className, setClassName] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const requestVersion = useRef(0)

  useEffect(() => {
    const version = ++requestVersion.current
    const filters: LiveReportFilters = {
      page,
      status,
      mode: mode || undefined,
      class_name: className || undefined,
      q: query || undefined,
      from: from || undefined,
      to: to || undefined,
    }
    void liveApi
      .reports(filters)
      .then((result) => {
        if (version !== requestVersion.current) return
        setRooms(result.data)
        setMeta(result.meta)
        setError('')
      })
      .catch((problem) => {
        if (version === requestVersion.current) {
          setError(errorMessage(problem, 'Daftar laporan Live Arena & Battle belum dapat dimuat.'))
        }
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false)
      })
    return () => {
      requestVersion.current = version + 1
    }
  }, [page, status, mode, className, from, to, query, attempt])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setPage(1)
    if (query === search.trim()) setAttempt((value) => value + 1)
    else setQuery(search.trim())
  }

  const resetFilters = () => {
    setLoading(true)
    setError('')
    setPage(1)
    setStatus('all')
    setMode('')
    setClassName('')
    setFrom('')
    setTo('')
    setSearch('')
    setQuery('')
    setAttempt((value) => value + 1)
  }

  const hasFilters = status !== 'all' || mode !== '' || className !== '' || from !== '' || to !== '' || query !== ''

  return (
    <div className="tr-page">
      <section className="studio-panel tr-library">
        <div className="tr-section-heading">
          <div>
            <h2>Riwayat Live Arena &amp; Battle</h2>
            <p>Lihat peserta, skor, dan pemenang dari sesi yang Anda host.</p>
          </div>
          <a className="studio-button" href="/?view=monitor" target="_blank" rel="noopener"><Icon name="monitor" />Monitor kelas</a>
        </div>

        <form className="tr-filters" onSubmit={submit}>
          <label>
            <span>Cari judul sesi, guru, atau siswa</span>
            <input
              type="search"
              maxLength={120}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Misalnya: Budi, Kuis IPA…"
            />
          </label>
          <label>
            <span>Status</span>
            <select
              value={status}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setStatus(event.target.value)
              }}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Mode</span>
            <select
              value={mode}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setMode(event.target.value)
              }}
            >
              {MODE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Kelas</span>
            <select
              value={className}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setClassName(event.target.value)
              }}
            >
              <option value="">Semua kelas</option>
              {meta.classes.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Dari tanggal (WITA)</span>
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setFrom(event.target.value)
              }}
            />
          </label>
          <label>
            <span>Sampai tanggal (WITA)</span>
            <input
              type="date"
              value={to}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setTo(event.target.value)
              }}
            />
          </label>
          <button className="studio-button" type="submit">
            <Icon name="search" />
            Cari
          </button>
          {hasFilters && (
            <button className="studio-button" type="button" onClick={resetFilters}>
              <Icon name="refresh" />
              Reset
            </button>
          )}
        </form>

        {error && (
          <p className="studio-error" role="alert">
            {error}{' '}
            <button
              type="button"
              className="studio-button"
              onClick={() => {
                setLoading(true)
                setAttempt((value) => value + 1)
              }}
            >
              Coba lagi
            </button>
          </p>
        )}

        {!loading && !error && rooms.length === 0 && (
          <div className="tr-empty">
            <Icon name="trophy" />
            <h3>Belum ada sesi yang cocok</h3>
            <p>Sesi Live Arena dan Battle yang dimainkan siswa akan muncul di sini. Coba ubah filter atau mulai sesi baru.</p>
            <a className="studio-button" href="/?game=live-arena">
              Buka Live Arena
            </a>
          </div>
        )}

        <div className="tr-sessions">
          {rooms.map((room) => (
            <article className="tr-session" key={room.id}>
              <span className="tr-session-icon">
                <Icon name={room.mode.startsWith('battle-') ? 'trophy' : room.mode === 'arcade-race' ? 'rocket' : 'game'} />
              </span>
              <div>
                <div className="tr-badges">
                  <span className={'tr-badge' + (room.status === 'finished' ? ' is-complete' : '') + (room.is_live ? ' lr-badge-live' : '')}>
                    {room.is_live ? 'Berlangsung' : statusLabel(room.status)}
                  </span>
                  <span className="tr-badge">{modeLabel(room.mode)}</span>
                  <span className="tr-badge">{room.question_count} soal</span>
                  {room.class_names.map((name) => (
                    <span className="tr-badge" key={name}>{name}</span>
                  ))}
                </div>
                <h3>
                  <a href={liveReportPath(room.id)}>{room.title || 'Sesi tanpa judul'}</a>
                </h3>
                <p>
                  Host {room.host_name}
                  {['finished', 'cancelled', 'expired'].includes(room.status) ? ` · Hasil: ${outcomeLabel(room)}` : ''}
                </p>
                <small>
                  {room.created_at ? `Dibuat ${reportDate(room.created_at)}` : ''}
                  {room.finished_at ? ` · Selesai ${reportDate(room.finished_at)}` : ''}
                </small>
              </div>
              <div className="tr-session-numbers">
                <strong>
                  {room.participant_count}
                  <small>peserta</small>
                </strong>
                <strong>
                  {room.student_count}
                  <small>siswa</small>
                </strong>
                <strong>
                  {points(room.top_score)}
                  <small>skor tertinggi</small>
                </strong>
              </div>
              <div className="studio-archive-actions">
                <a className="studio-button" href={liveReportPath(room.id)}>Lihat laporan<Icon name="arrowRight" /></a>
                {room.is_host && <StudioArchiveActions title={room.title} archived={!!room.archived_at} disabled={loading} canDelete={!room.is_live}
                  archiveMessage={room.is_live ? 'akan dipindahkan ke Arsip Laporan. Sesi tetap berjalan dan bisa dihapus setelah berakhir.' : undefined}
                  deleteMessage="beserta peserta, jawaban, dan hasil sesi akan dihapus permanen."
                  onArchive={value => liveApi.setReportArchive(room.id, value)}
                  onDelete={() => liveApi.deleteReport(room.id)}
                  onChanged={() => { setPage(1); setLoading(true); setAttempt(value => value + 1) }} />}
              </div>
            </article>
          ))}
        </div>

        {loading && <p role="status">Memuat laporan Live Arena &amp; Battle…</p>}

        {meta.last_page > 1 && (
          <nav className="lr-pagination" aria-label="Halaman laporan Live Arena & Battle">
            <button
              type="button"
              className="studio-button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true)
                setPage((current) => current - 1)
              }}
            >
              <Icon name="arrowLeft" />
              Sebelumnya
            </button>
            <span>
              Halaman {meta.page} / {meta.last_page} · {meta.total} sesi
            </span>
            <button
              type="button"
              className="studio-button"
              disabled={page >= meta.last_page || loading}
              onClick={() => {
                setLoading(true)
                setPage((current) => current + 1)
              }}
            >
              Berikutnya
              <Icon name="arrowRight" />
            </button>
          </nav>
        )}
      </section>
    </div>
  )
}

function LiveReportDetailView({ roomId }: { roomId: string }) {
  const [report, setReport] = useState<LiveReportDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const requestVersion = useRef(0)

  useEffect(() => {
    const version = ++requestVersion.current
    setLoading(true)
    void liveApi
      .report(roomId)
      .then((data) => {
        if (version !== requestVersion.current) return
        setReport(data)
        setError('')
      })
      .catch((problem) => {
        if (version === requestVersion.current) {
          setError(errorMessage(problem, 'Laporan sesi belum dapat dimuat.'))
        }
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false)
      })
    return () => {
      requestVersion.current = version + 1
    }
  }, [roomId, attempt])

  const participants = useMemo(() => report?.participants ?? [], [report])
  const podium = useMemo(() => participants.filter((participant) => participant.rank !== null && participant.rank <= 3).slice(0, 3), [participants])

  if (loading && !report) {
    return (
      <div className="tr-page">
        <p role="status">Memuat laporan sesi…</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="tr-page">
        <section className="studio-panel">
          <a className="tr-back" href={liveReportPath()}>
            <Icon name="arrowLeft" />
            Kembali ke daftar
          </a>
          <p className="studio-error" role="alert" style={{ marginTop: 16 }}>
            {error || 'Laporan sesi tidak ditemukan.'}{' '}
            <button
              type="button"
              className="studio-button"
              onClick={() => {
                setLoading(true)
                setAttempt((value) => value + 1)
              }}
            >
              Coba lagi
            </button>
          </p>
        </section>
      </div>
    )
  }

  const room = report.room

  return (
    <div className="tr-page">
      <section className="studio-panel">
        <a className="tr-back" href={liveReportPath()}>
          <Icon name="arrowLeft" />
          Kembali ke daftar
        </a>
        <div className="tr-report-heading" style={{ marginTop: 16 }}>
          <div>
            <div className="tr-badges">
              <span className={'tr-badge' + (room.status === 'finished' ? ' is-complete' : '') + (room.is_live ? ' lr-badge-live' : '')}>
                {room.is_live ? 'Berlangsung' : statusLabel(room.status)}
              </span>
              <span className="tr-badge">{modeLabel(room.mode)}</span>
              <span className="tr-badge">{room.question_count} soal</span>
              {room.class_names.map((name) => (
                <span className="tr-badge" key={name}>{name}</span>
              ))}
            </div>
            <h2>{room.title || 'Sesi tanpa judul'}</h2>
            <p>
              Host {room.host_name}
              {room.created_at ? ` · Dibuat ${reportDate(room.created_at)}` : ''}
              {room.finished_at ? ` · Selesai ${reportDate(room.finished_at)}` : ''}
            </p>
          </div>
          {room.is_live && (
            <div className="tr-heading-actions">
              <span className="lr-live-note">
                <Icon name="clock" />
                Ronde {room.current_round}/{room.question_count || '—'}
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="tr-metrics" aria-label="Ringkasan sesi">
        <article>
          <Icon name="users" />
          <strong>{room.participant_count}<small> peserta</small></strong>
          <span>{room.student_count} akun siswa terdeteksi</span>
        </article>
        <article>
          <Icon name="trophy" />
          <strong>{points(room.top_score)}<small> poin</small></strong>
          <span>Skor tertinggi sesi ini</span>
        </article>
        <article>
          <Icon name="star" />
          <strong className="lr-outcome">{outcomeLabel(room)}</strong>
          <span>Hasil akhir</span>
        </article>
        <article>
          <Icon name="layers" />
          <strong>{room.question_count}<small> soal</small></strong>
          <span>{room.is_live ? `Ronde ${room.current_round} sedang berjalan` : 'Total soal sesi'}</span>
        </article>
      </section>

      {podium.length > 0 && room.mode !== 'boss-raid' && (
        <section className="tr-podium" aria-label="Tiga besar">
          {podium.map((participant) => (
            <article key={participant.id}>
              <span className="tr-medal">
                <Icon name={participant.rank === 1 ? 'crown' : 'trophy'} />
                <b>#{participant.rank}</b>
              </span>
              <h3>{participant.name}</h3>
              <p>{participant.class_name ?? 'Tanpa kelas'}</p>
              <strong>{points(participant.score)} <small>poin</small></strong>
              <small>{participant.correct}/{participant.total} benar · {participant.answered} dijawab</small>
            </article>
          ))}
        </section>
      )}

      <section className="studio-panel">
        <div className="tr-section-heading">
          <div>
            <h2>Peserta &amp; hasil</h2>
            <p>Ringkasan jawaban benar, skor, dan status pemenang. Kunci jawaban dan isi soal tidak ditampilkan.</p>
          </div>
        </div>

        {participants.length === 0 ? (
          <div className="tr-empty">
            <Icon name="users" />
            <h3>Belum ada peserta</h3>
            <p>Sesi ini belum memiliki peserta yang bergabung.</p>
          </div>
        ) : (
          <div className="tr-table-scroll">
            <table className="tr-table lr-table">
              <thead>
                <tr>
                  <th scope="col">Peringkat</th>
                  <th scope="col">Peserta</th>
                  <th scope="col">Skor</th>
                  <th scope="col">Benar</th>
                  <th scope="col">Dijawab</th>
                  {room.mode === 'battle-royale' && <th scope="col">Nyawa</th>}
                  {room.mode === 'boss-raid' && <th scope="col">Damage</th>}
                  {room.mode === 'arcade-race' && <th scope="col">Selesai</th>}
                  <th scope="col">Status</th>
                  {room.status !== 'lobby' && room.status !== 'countdown' && <th scope="col">Rincian</th>}
                </tr>
              </thead>
              <tbody>
                {participants.map((participant) => (
                  <tr key={participant.id}>
                    <td>
                      {participant.rank === null ? <span className="tr-rank">—</span> : <span className="tr-rank">#{participant.rank}</span>}
                    </td>
                    <th scope="row">
                      <strong>{participant.name}</strong>
                      <small>
                        {participant.class_name ?? 'Tanpa kelas'}
                        {participant.is_student ? '' : ' · Akun non-siswa'}
                      </small>
                    </th>
                    <td><strong>{points(participant.score)}</strong></td>
                    <td className="tr-correct">{participant.correct}/{participant.total}</td>
                    <td>{participant.answered}/{participant.total}</td>
                    {room.mode === 'battle-royale' && <td>{participant.lives ?? '—'}/3</td>}
                    {room.mode === 'boss-raid' && <td>{points(participant.contribution)}</td>}
                    {room.mode === 'arcade-race' && <td>{participant.completed ?? 0}/{participant.total}</td>}
                    <td>
                      {participant.is_winner
                        ? <span className="tr-badge is-complete">Pemenang</span>
                        : room.status === 'finished'
                          ? <span className="tr-badge">Peserta</span>
                          : <span className="tr-badge">{statusLabel(room.status)}</span>}
                    </td>
                    {room.status !== 'lobby' && room.status !== 'countdown' && (
                      <td>
                        <ParticipantRounds participant={participant} mode={room.mode} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function ParticipantRounds({ participant, mode }: { participant: LiveReportParticipant; mode: string }) {
  if (participant.rounds.length === 0) {
    return <span className="lr-muted">Belum ada ronde</span>
  }
  const correct = participant.rounds.filter((round) => round.correct).length
  return (
    <details className="lr-rounds">
      <summary>
        {correct}/{participant.rounds.length} benar
        <Icon name="chevronDown" />
      </summary>
      <ol>
        {participant.rounds.map((round) => (
          <li key={round.round} className={round.correct ? 'is-correct' : round.answered ? 'is-wrong' : 'is-empty'}>
            <span>R{round.round}</span>
            <small>
              {round.correct ? 'Benar' : round.answered ? 'Salah' : 'Kosong'}
              {mode === 'arcade-race' ? '' : ` · ${points(round.points)} poin`}
            </small>
          </li>
        ))}
      </ol>
    </details>
  )
}
