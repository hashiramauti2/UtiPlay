import { useEffect, useState } from 'react'
import { mysteryBoardApi, mysteryBoardError, type MysteryBoardReport } from '../../services/mystery-board-api'
import { formatRemainingSeconds } from './engine'

const RESOLUTION_LABELS: Record<string, string> = {
  score: 'Unggul poin akhir',
  'sudden-death-time': 'Tercepat saat Sudden Death',
  'total-time': 'Akumulasi waktu menjawab benar tercepat',
  shared: 'Juara bersama (skor & waktu imbang)',
  incomplete: 'Diakhiri sebelum seluruh petak selesai',
}

type Props = {
  matchId: string
  onClose: () => void
  embedded?: boolean
}

export function MysteryBoardReportModal({ matchId, onClose, embedded = false }: Props) {
  const [report, setReport] = useState<MysteryBoardReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    mysteryBoardApi
      .report(matchId)
      .then((data) => {
        if (active) setReport(data)
      })
      .catch((err) => {
        if (active) setError(mysteryBoardError(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [matchId])

  const [downloadingCsv, setDownloadingCsv] = useState(false)

  const handleDownloadCsv = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    setDownloadingCsv(true)
    setError('')
    try {
      const response = await fetch(mysteryBoardApi.reportCsvUrl(matchId), {
        credentials: 'include',
        headers: { Accept: 'text/csv, application/json' },
      })
      if (!response.ok) {
        throw new Error(`Gagal mengunduh CSV (HTTP ${response.status}).`)
      }
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = `hasil-mystery-board-${matchId}.csv`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setDownloadingCsv(false)
    }
  }

  return (
    <div className="pk-dialog-backdrop" role="presentation" onClick={onClose}>
      <section
        className="pk-dialog pk-report-dialog"
        role={embedded ? undefined : 'dialog'}
        aria-modal={embedded ? undefined : true}
        aria-labelledby={embedded ? undefined : 'pk-report-title'}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="pk-report-head">
          <div>
            <p className="pk-report-eyebrow">Rekap & Nilai Sesi</p>
            <h2 id="pk-report-title">{report?.match.title ?? 'Laporan Mystery Board'}</h2>
            {report?.match.class_name && (
              <p className="pk-report-sub">
                Kelas {report.match.class_name}
                {report.match.bank ? ` · ${report.match.bank.title} (v${report.match.bank.version ?? 1})` : ' · Paket Bawaan'}
              </p>
            )}
          </div>
          <div className="pk-report-actions">
            {report && (
              <a
                className="pk-btn pk-btn-lime"
                href={mysteryBoardApi.reportCsvUrl(matchId)}
                download={`hasil-mystery-board-${matchId}.csv`}
                onClick={(event) => void handleDownloadCsv(event)}
              >
                {downloadingCsv ? 'Mengunduh CSV...' : 'Unduh CSV'}
              </a>
            )}
            <button type="button" className="pk-btn pk-btn-outline" onClick={onClose}>
              Tutup
            </button>
          </div>
        </header>

        {loading && <p className="pk-report-status">Memuat laporan hasil permainan...</p>}
        {error && (
          <p className="pk-report-error" role="alert">
            {error}
          </p>
        )}

        {report && (
          <div className="pk-report-body">
            <div className="pk-report-kpis">
              <div>
                <span>Total giliran</span>
                <strong>{report.summary.total_turns}</strong>
              </div>
              <div>
                <span>Akurasi kelas</span>
                <strong>{report.summary.accuracy_pct}%</strong>
              </div>
              <div>
                <span>Petak bom</span>
                <strong>{report.summary.bomb_turns}</strong>
              </div>
              <div>
                <span>Sudden Death</span>
                <strong>{report.summary.sd_turns}</strong>
              </div>
            </div>

            <div className="pk-report-section">
              <h3>Peringkat Kelompok</h3>
              <div className="pk-report-table-wrap">
                <table className="pk-report-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Kelompok</th>
                      <th>Skor</th>
                      <th>Waktu Benar Total</th>
                      <th>Waktu Benar SD</th>
                      <th>Penentu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.standings.map((row) => (
                      <tr key={row.index}>
                        <td>{row.rank}</td>
                        <td>
                          <strong>{row.team.name}</strong>
                        </td>
                        <td>{row.score} poin</td>
                        <td>{formatRemainingSeconds(row.correct_time_ms)}</td>
                        <td>{row.sd_time_ms > 0 ? formatRemainingSeconds(row.sd_time_ms) : '—'}</td>
                        <td>{RESOLUTION_LABELS[row.wins_by] ?? row.wins_by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {report.students.length > 0 && (
              <div className="pk-report-section">
                <h3>Rekap Per Perwakilan Siswa</h3>
                <div className="pk-report-table-wrap">
                  <table className="pk-report-table">
                    <thead>
                      <tr>
                        <th>Siswa</th>
                        <th>Kelompok</th>
                        <th>Giliran</th>
                        <th>Benar</th>
                        <th>Salah</th>
                        <th>Habis Waktu</th>
                        <th>Net Poin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.students.map((student, idx) => (
                        <tr key={`${student.team_index}-${student.player_id ?? student.player_name}-${idx}`}>
                          <td>{student.player_name}</td>
                          <td>{student.team_name}</td>
                          <td>{student.turns}</td>
                          <td>{student.correct}</td>
                          <td>{student.wrong}</td>
                          <td>{student.timeout}</td>
                          <td>{student.net_points >= 0 ? `+${student.net_points}` : student.net_points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {report.history.length > 0 && (
              <div className="pk-report-section">
                <h3>Riwayat Soal & Jawaban ({report.history.length})</h3>
                <ol className="pk-report-history">
                  {report.history.map((item) => {
                    const teamName = report.standings.find((s) => s.index === item.answering_team)?.team.name ?? `Tim ${item.answering_team + 1}`
                    const imgUrl = mysteryBoardApi.mediaUrl(item.image_url)
                    return (
                      <li key={item.seq} className={item.is_correct ? 'is-ok' : 'is-bad'}>
                        <div className="pk-report-history-meta">
                          <strong>
                            #{item.seq} · {item.kind === 'bomb' ? 'BOM' : item.kind === 'sudden-death' ? 'SUDDEN DEATH' : 'Biasa'} ·{' '}
                            {teamName}
                            {item.player_name ? ` (${item.player_name})` : ''}
                          </strong>
                          <span>
                            {item.points_delta >= 0 ? `+${item.points_delta}` : item.points_delta} poin
                            {item.is_correct && item.remaining_ms > 0 ? ` · sisa ${formatRemainingSeconds(item.remaining_ms)}` : ''}
                            {item.timed_out ? ' · Habis waktu' : ''}
                          </span>
                        </div>
                        <p className="pk-report-history-q">{item.prompt}</p>
                        {imgUrl && <img className="pk-report-thumb" src={imgUrl} alt="" loading="lazy" />}
                        <p className="pk-report-history-a">
                          Kunci: <b>{String.fromCharCode(65 + item.answer)}. {item.options[item.answer] ?? ''}</b>
                          {item.chosen_index !== null && !item.is_correct && (
                            <> · Dijawab: {String.fromCharCode(65 + item.chosen_index)}. {item.options[item.chosen_index] ?? ''}</>
                          )}
                        </p>
                        {item.explanation && <p className="pk-report-history-exp">{item.explanation}</p>}
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
