import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Brand } from '../../ui/Brand'
import { roomJoinPath } from '../../services/room-links'
import { competitionCsvUrl, tournamentReportPath, type TournamentCommand, type TournamentParticipant, type TournamentResults, type TournamentSnapshot } from '../../services/tournament-api'
import './tournament-stage.css'
import { TournamentQuestion } from './TournamentQuestion'

type Props = {
  snapshot: TournamentSnapshot; results: TournamentResults | null; remaining: number; busy: boolean; connected: boolean; error: string; qr: string
  fullscreen: { active: boolean; error: string; toggle: () => Promise<void> }
  execute: (action: string, extra?: Partial<TournamentCommand>) => Promise<boolean | undefined>
  answer: (choice: number) => Promise<void>; refresh: () => Promise<void>
  onReady?: (ready: boolean) => Promise<void>
}

function percent(value: number, total: number) { return total > 0 ? Math.round(value / total * 100) : 0 }

function visiblePlayers() {
  if (window.innerWidth >= 1800 && window.innerHeight >= 1040) return 54
  if (window.innerWidth >= 1000 && window.innerHeight >= 700) return 24
  if (window.innerWidth >= 650) return 12
  return 6
}

const CONFETTI_COLORS = ['#f43f5e', '#38bdf8', '#fbbf24', '#34d399', '#c084fc', '#fb923c']
const CONFETTI_PIECES = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  left: `${(i * 3.1 + (i % 7) * 2.3) % 100}%`,
  delay: `${((i * 0.22) % 2.5).toFixed(2)}s`,
  duration: `${(2.8 + (i % 4) * 0.4).toFixed(2)}s`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  size: 8 + (i % 6) * 2
}))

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

export function TournamentStage({ snapshot: s, results, remaining, busy, connected, error, qr, fullscreen, execute, answer, refresh, onReady }: Props) {
  const host = s.role === 'host', projection = s.role === 'projection', participant = s.role === 'participant'
  const [limit, setLimit] = useState(visiblePlayers)
  const [playersOpen, setPlayersOpen] = useState(false), [shareOpen, setShareOpen] = useState(false), [adminOpen, setAdminOpen] = useState(false)
  const [reason, setReason] = useState(''), [detailId, setDetailId] = useState('')
  const [showScoreboard, setShowScoreboard] = useState(false)
  const prevScoresRef = useRef<Map<string, { rank: number; score: number }>>(new Map())
  const [animatedGains, setAnimatedGains] = useState<Map<string, number>>(new Map())
  const [animatedRanks, setAnimatedRanks] = useState<Map<string, number>>(new Map())

  useEffect(() => { const resize = () => setLimit(visiblePlayers()); window.addEventListener('resize', resize); return () => window.removeEventListener('resize', resize) }, [])
  useEffect(() => { if (s.phase !== 'revealed') setShowScoreboard(false) }, [s.index, s.round, s.phase])

  useEffect(() => {
    if (s.phase === 'revealed' && showScoreboard) {
      const gains = new Map<string, number>()
      const rankDeltas = new Map<string, number>()
      for (const player of s.ranking) {
        const prev = prevScoresRef.current.get(player.id)
        if (prev) {
          const deltaScore = Math.max(0, player.score - prev.score)
          if (deltaScore > 0) gains.set(player.id, deltaScore)
          const deltaRank = prev.rank - player.rank
          if (deltaRank !== 0) rankDeltas.set(player.id, deltaRank)
        }
      }
      setAnimatedGains(gains)
      setAnimatedRanks(rankDeltas)
    } else if (s.phase === 'answering') {
      const snapshotMap = new Map<string, { rank: number; score: number }>()
      for (const player of s.ranking) {
        snapshotMap.set(player.id, { rank: player.rank, score: player.score })
      }
      prevScoresRef.current = snapshotMap
      setAnimatedGains(new Map())
      setAnimatedRanks(new Map())
    }
  }, [s.phase, showScoreboard, s.index, s.round, s.ranking])

  const players = s.participants.filter(p => p.joined && !p.revoked)
  const deviceButtons = participant && s.presentation?.display_mode === 'projector'
  const reveal = s.reveal, done = ['finished', 'expired'].includes(s.status)
  const number = s.kind === 'tie' ? s.index + 1 : (s.round - 1) * s.questions_per_round + s.index + 1
  const total = s.kind === 'tie' ? s.count : s.presentation?.total_questions ?? s.count
  const selected = results?.records.find(record => record.id === detailId)
  const activeRecords = results?.records ?? []
  const allReady = s.ready_count === s.joined_count && s.expected_count === s.joined_count
  const doStart = () => execute('start', allReady ? {} : { confirm_unready: true, reason: 'Guru memeriksa lobby dan memulai permainan.' })

  const [finishedView, setFinishedView] = useState<'podium' | 'summary'>('podium')

  const totalParticipants = s.ranking.length
  const topCount = totalParticipants > 10 ? 10 : 5
  const topLeaders = s.ranking.slice(0, topCount)

  const totalCorrect = activeRecords.reduce((sum, r) => sum + (r.correct ?? 0), 0)
  const totalWrong = activeRecords.reduce((sum, r) => sum + (r.wrong ?? 0), 0)
  const totalBlank = activeRecords.reduce((sum, r) => sum + (r.blank ?? 0), 0)
  const totalAttempts = totalCorrect + totalWrong + totalBlank
  const sessionAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0

  const hardestQuestions = (results?.questions ?? []).map((q, idx) => {
    let wrong = 0
    for (const rec of activeRecords) {
      const a = rec.answers[q.id]
      const correctChoice = q.correction?.answer ?? q.answer
      if (!a || a.choice !== correctChoice) wrong++
    }
    return { number: idx + 1, prompt: q.prompt, wrong }
  }).sort((a, b) => b.wrong - a.wrong)
  const hardest = hardestQuestions[0]

  return <div className={'ts-stage' + (deviceButtons ? ' ts-controller' : '') + (done ? ' ts-finished' : '')}>
    <header className="ts-topbar">
      <Brand linked={false} className="ts-brand" />
      <div className="ts-session-title">
        <span>LIVE TOURNAMENT</span>
        <strong>{s.title}</strong>
      </div>
      <div className="ts-pin">
        <small>PIN GAME</small>
        <strong>{s.pin}</strong>
      </div>
      <span className="ts-head-count">{s.joined_count}/{s.capacity} pemain</span>
      {host && !done && (
        <button
          type="button"
          className="ts-button ts-danger ts-btn-top-end"
          disabled={busy}
          onClick={() => { void execute('end') }}
          title="Akhiri dan tutup permainan ini untuk semua pemain"
        >
          Akhiri Game ✕
        </button>
      )}
      <button className="ts-icon-button" onClick={() => { void fullscreen.toggle() }} aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} title="Layar penuh">⛶</button>
    </header>
    {(error || !connected || fullscreen.error) && <div className="ts-error" role="alert">{error || fullscreen.error || 'Menyambungkan kembali…'}{!connected && <button onClick={() => { void refresh() }}>Coba lagi</button>}</div>}
    <main className="ts-content">
      {host && s.bank_cycle && <p className="ts-cycle-summary" role="status">Siklus {s.bank_cycle.number} · {s.bank_cycle.remaining} dari {s.bank_cycle.total} soal belum diundi{done && <> · <a href={`/?game=live-tournament&host=1&bank=${encodeURIComponent(s.bank_cycle.bank_id)}&per_round=${s.questions_per_round}`}>{s.bank_cycle.remaining === 0 ? 'Main lagi · mulai siklus baru →' : 'Main lagi dari sisa bank →'}</a></>}</p>}
      {s.status === 'lobby' && <section className="ts-lobby">
        {participant ? (
          <div className="ts-welcome ts-welcome-card">
            <div className="ts-welcome-avatar">
              <PlayerAvatar id={s.me?.id ?? s.id} />
              <span className={'ts-status-dot' + (s.me?.ready ? ' is-ready' : '')} />
            </div>
            <span className="ts-kicker">{s.me?.ready ? '✓ SIAP DI ARENA' : 'KAMU SUDAH MASUK'}</span>
            <h1>{s.me?.name}</h1>
            <p className="ts-welcome-class">{s.me?.class_name}</p>
            <div className="ts-ready-action">
              <button
                type="button"
                className={'ts-button ' + (s.me?.ready ? 'ts-ready-active' : 'ts-primary')}
                disabled={busy || !connected}
                onClick={() => { void onReady?.(!s.me?.ready) }}
              >
                {s.me?.ready ? '✓ Kamu Sudah Siap (Batalkan)' : '👍 Saya Siap Bermain!'}
              </button>
            </div>
            <div className="ts-waiting-indicator">
              <div className="ts-waiting-dot" />
              <h2>Tunggu guru memulai permainan</h2>
              <p>{deviceButtons ? 'Baca soal di LCD proyektor, lalu ketuk tombol A, B, C, atau D di HP ini.' : 'Soal dan pilihan jawaban akan tampil lengkap di layar HP ini.'}</p>
            </div>
          </div>
        ) : (
          <><div className="ts-lobby-heading"><div><span className="ts-kicker">ARENA SUDAH SIAP</span><h1>Siapa yang siap bermain?</h1><p>Buka <strong>{window.location.host}/join</strong>, masukkan PIN, lalu ikuti petunjuk masuk.</p></div>{host && <button className="ts-button" onClick={() => setShareOpen(true)}>Bagikan PIN / QR ↗</button>}</div><div className="ts-roster-heading"><h2>Pemain di lobby <span>{s.joined_count}/{s.capacity}</span></h2><span>{s.joined_count === s.capacity ? 'Lobby penuh' : 'Menunggu pemain bergabung'}</span></div><div className="ts-player-grid">{players.slice(0, limit).map(player => <PlayerCard key={player.id} player={player} />)}</div>{!players.length && <div className="ts-empty"><PlayerAvatar id={s.id} /><h2>Tempatmu sudah disiapkan</h2><p>Nama dan avatar pemain akan muncul di sini.</p></div>}{players.length > limit && <button className="ts-more" onClick={() => setPlayersOpen(true)}>+{players.length - limit} lainnya · Lihat semua pemain</button>}</>
        )}
      </section>}

      {s.phase === 'countdown' && !s.question && s.status === 'active' && (
        <section className="ts-countdown" aria-live="polite">
          {participant ? (
            <div className="ts-phone-countdown ts-anim-pop">
              <span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span>
              <h1>Get Ready!</h1>
              <div className="ts-countdown-spinner" />
              <p>Bersiap menjawab di layar HP ini…</p>
            </div>
          ) : (
            <div className="ts-lcd-countdown ts-anim-pop">
              <span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span>
              <h1>Bersiap!</h1>
              <div className="ts-diamond-wrapper">
                <div className="ts-countdown-diamond" key={Math.ceil(remaining / 1000)}>
                  <span>{Math.max(1, Math.ceil(remaining / 1000))}</span>
                </div>
              </div>
              <p>{deviceButtons ? 'Lihat soal di LCD. Siapkan tombol jawabanmu.' : 'Semua pemain mulai bersama.'}</p>
            </div>
          )}
        </section>
      )}

      {s.phase === 'revealed' && showScoreboard ? (
        <section className="ts-scoreboard ts-anim-pop">
          <div className="ts-scoreboard-header">
            <span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}PAPAN SKOR SEMENTARA</span>
            <h1>Peringkat Sementara</h1>
            <p>Perolehan skor setelah Soal {number} dari {total}</p>
          </div>

          <div className={'ts-scoreboard-list ' + (topCount > 5 ? 'is-grid-2' : 'is-grid-1')}>
            {topLeaders.map(row => {
              const gain = animatedGains.get(row.id) ?? 0
              const rankDelta = animatedRanks.get(row.id) ?? 0
              return (
                <article
                  key={row.id}
                  className={
                    'ts-scoreboard-row' +
                    (row.rank <= 3 ? ' is-top-' + row.rank : '') +
                    (rankDelta > 0 ? ' is-moved-up ts-anim-lift' : '')
                  }
                >
                  <div className="ts-scoreboard-rank-col">
                    <span className="ts-scoreboard-rank">
                      {row.rank === 1 ? '🥇 #1' : row.rank === 2 ? '🥈 #2' : row.rank === 3 ? '🥉 #3' : `#${row.rank}`}
                    </span>
                    {rankDelta > 0 && <span className="ts-rank-up" title={`Naik ${rankDelta} peringkat`}>▲</span>}
                  </div>
                  <PlayerAvatar id={row.id} />
                  <div className="ts-scoreboard-player">
                    <strong>{row.name}</strong>
                    <small>{row.class_name}</small>
                  </div>
                  <div className="ts-scoreboard-score">
                    <div className="ts-score-value-row">
                      <strong>{row.score}</strong>
                      {gain > 0 && <span className="ts-score-gain ts-anim-float-gain">+{gain}</span>}
                    </div>
                    <small>poin{row.tie_score > 0 ? ` · seri ${row.tie_score}` : ''}</small>
                  </div>
                </article>
              )
            })}
          </div>

          {totalParticipants > topCount && (
            <p className="ts-scoreboard-note">
              Menampilkan {topCount} besar dari {totalParticipants} peserta di arena
            </p>
          )}
        </section>
      ) : (
        <TournamentQuestion snapshot={s} remaining={remaining} busy={busy} connected={connected} answer={answer} />
      )}
      {s.status === 'paused' && <div className="ts-paused" role="status"><h2>Permainan dijeda</h2><p>Tunggu guru melanjutkan atau mengakhiri permainan. Waktu menjawab ikut berhenti.</p></div>}
      {s.phase === 'between-rounds' && <section className="ts-countdown"><h1>Babak selesai</h1><p>Guru akan melanjutkan ke soal berikutnya.</p></section>}

      {done && (
        <section className="ts-results ts-results-100dvh">
          <div className="ts-confetti-stage" aria-hidden="true">
            {CONFETTI_PIECES.map(c => (
              <div
                key={c.id}
                className="ts-confetti-piece"
                style={{
                  left: c.left,
                  animationDelay: c.delay,
                  animationDuration: c.duration,
                  backgroundColor: c.color,
                  width: `${c.size}px`,
                  height: `${c.size * 1.4}px`
                }}
              />
            ))}
          </div>

          <div className="ts-view-switcher" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={finishedView === 'podium'}
              className={'ts-tab-btn ' + (finishedView === 'podium' ? 'is-active' : '')}
              onClick={() => setFinishedView('podium')}
            >
              🏆 Podium Juara
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={finishedView === 'summary'}
              className={'ts-tab-btn ' + (finishedView === 'summary' ? 'is-active' : '')}
              onClick={() => setFinishedView('summary')}
            >
              📊 Ringkasan Sesi
            </button>
          </div>

          {finishedView === 'podium' ? (
            <div className="ts-podium-view ts-anim-pop">
              <div className="ts-results-header">
                <span className="ts-kicker">{s.result_state === 'final' ? 'HASIL FINAL RESMI' : 'HASIL PERMAINAN · PROVISIONAL'}</span>
                <h1>{s.status === 'expired' ? 'Sesi Telah Berakhir' : '🏆 Juara Tournament!'}</h1>
                <p>{s.result_state === 'final' ? 'Peringkat dan skor akhir telah disahkan guru.' : 'Selamat kepada seluruh juara! Jawaban semua peserta tersimpan aman.'}</p>
              </div>

              <div className="ts-podium-3d-stage">
                {/* 2nd Place (Left) */}
                {s.ranking[1] && (
                  <div className="ts-pillar ts-pillar-2">
                    <div className="ts-character-wrapper">
                      <div className="ts-char-avatar">
                        <PlayerAvatar id={s.ranking[1].id} />
                      </div>
                    </div>
                    <div className="ts-pedestal">
                      <span className="ts-pedestal-badge is-silver">🥈 2</span>
                      <strong className="ts-pedestal-name">{s.ranking[1].name}</strong>
                      <small className="ts-pedestal-class">{s.ranking[1].class_name}</small>
                      <b className="ts-pedestal-score">{s.ranking[1].score} Poin</b>
                    </div>
                  </div>
                )}

                {/* 1st Place (Center - Tallest) */}
                {s.ranking[0] && (
                  <div className="ts-pillar ts-pillar-1">
                    <div className="ts-character-wrapper">
                      <span className="ts-crown" role="img" aria-label="Mahkota">👑</span>
                      <div className="ts-char-avatar ts-winner-bounce">
                        <PlayerAvatar id={s.ranking[0].id} />
                      </div>
                    </div>
                    <div className="ts-pedestal">
                      <span className="ts-pedestal-badge is-gold">🥇 1</span>
                      <strong className="ts-pedestal-name">{s.ranking[0].name}</strong>
                      <small className="ts-pedestal-class">{s.ranking[0].class_name}</small>
                      <b className="ts-pedestal-score">{s.ranking[0].score} Poin</b>
                    </div>
                  </div>
                )}

                {/* 3rd Place (Right) */}
                {s.ranking[2] && (
                  <div className="ts-pillar ts-pillar-3">
                    <div className="ts-character-wrapper">
                      <div className="ts-char-avatar">
                        <PlayerAvatar id={s.ranking[2].id} />
                      </div>
                    </div>
                    <div className="ts-pedestal">
                      <span className="ts-pedestal-badge is-bronze">🥉 3</span>
                      <strong className="ts-pedestal-name">{s.ranking[2].name}</strong>
                      <small className="ts-pedestal-class">{s.ranking[2].class_name}</small>
                      <b className="ts-pedestal-score">{s.ranking[2].score} Poin</b>
                    </div>
                  </div>
                )}
              </div>

              <div className="ts-podium-footer-actions">
                <button
                  type="button"
                  className="ts-button ts-primary"
                  onClick={() => setFinishedView('summary')}
                >
                  Lihat Ringkasan Sesi 📊 →
                </button>
              </div>
            </div>
          ) : (
            <div className="ts-session-summary-view ts-anim-pop">
              <div className="ts-summary-cards">
                <div className="ts-summary-card">
                  <span className="ts-summary-icon">🎯</span>
                  <div className="ts-summary-data">
                    <span className="ts-summary-label">Akurasi Sesi</span>
                    <strong>{sessionAccuracy}%</strong>
                    <small>{totalCorrect} benar · {totalWrong} salah</small>
                  </div>
                </div>

                <div className="ts-summary-card">
                  <span className="ts-summary-icon">👥</span>
                  <div className="ts-summary-data">
                    <span className="ts-summary-label">Partisipasi Siswa</span>
                    <strong>{s.joined_count} Siswa</strong>
                    <small>dari {s.capacity} kapasitas</small>
                  </div>
                </div>

                <div className="ts-summary-card">
                  <span className="ts-summary-icon">🥇</span>
                  <div className="ts-summary-data">
                    <span className="ts-summary-label">Skor Tertinggi</span>
                    <strong>{s.ranking[0]?.score ?? 0} Poin</strong>
                    <small>{s.ranking[0]?.name ?? '—'}</small>
                  </div>
                </div>

                {hardest && (
                  <div className="ts-summary-card">
                    <span className="ts-summary-icon">⚠️</span>
                    <div className="ts-summary-data">
                      <span className="ts-summary-label">Soal Paling Menantang</span>
                      <strong className="ts-summary-hardest-text">{hardest.wrong} Siswa Salah</strong>
                      <small className="ts-summary-hardest-prompt" title={hardest.prompt}>
                        Soal #{hardest.number} ({hardest.prompt.slice(0, 24)}…)
                      </small>
                    </div>
                  </div>
                )}
              </div>

              {!projection && (
                <div className="ts-summary-records-section">
                  <div className="ts-summary-records-header">
                    <h2>{host ? 'Papan Peringkat Seluruh Peserta' : 'Hasil Pertandinganmu'}</h2>
                    {host && (
                      <div className="ts-summary-export-buttons">
                        <a className="ts-button ts-primary" href={tournamentReportPath(s.id)}>Unduh Excel (Resmi) ↗</a>
                        <a className="ts-button" href={competitionCsvUrl(s.id)} download>Unduh CSV ↓</a>
                      </div>
                    )}
                  </div>

                  <div className="ts-report-list">
                    {(host ? activeRecords : results?.records ?? []).map(record => (
                      <button key={record.id} onClick={() => setDetailId(record.id)} className="ts-report-row">
                        <span className="ts-report-rank">#{record.rank ?? '—'}</span>
                        <PlayerAvatar id={record.id} />
                        <div className="ts-report-info">
                          <strong>{record.name}</strong>
                          <small>{record.class_name}{record.revoked ? ' · Dikeluarkan' : ''}</small>
                          <span className="ts-score-bar" aria-label={`Akurasi ${percent(record.correct ?? 0, (record.correct ?? 0) + (record.wrong ?? 0) + (record.blank ?? 0))}%`}>
                            <i style={{ flex: record.correct ?? 0 }} />
                            <i style={{ flex: record.wrong ?? 0 }} />
                            <i style={{ flex: record.blank ?? 0 }} />
                          </span>
                          <small>{record.correct ?? 0} benar · {record.wrong ?? 0} salah · {record.blank ?? 0} kosong</small>
                        </div>
                        <div className="ts-report-score">
                          <b>{record.score}</b>
                          <small>poin · rincian ↗</small>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </main>
    <footer className="ts-controls">
      <div>
        {host ? (
          <button type="button" className="ts-button ts-admin-trigger" onClick={() => setAdminOpen(true)}>
            ⚙ Kelola permainan
          </button>
        ) : (
          <span>{participant ? `${s.me?.name ?? ''} · ${s.me?.class_name ?? ''}` : 'UtiPlay · Dipandu guru'}</span>
        )}
        <small>{s.status === 'lobby' ? 'Satu perangkat untuk satu pemain' : (s.presentation?.speed_scoring ? '⚡ Skor waktu aktif: makin cepat makin tinggi (500–1000 poin)' : 'Benar +100 · Salah / kosong 0')}</small>
      </div>
      <div className="ts-primary-controls">
        {host && s.status === 'lobby' && <button className="ts-button ts-primary" disabled={busy || !connected || !s.joined_count} onClick={() => { void doStart() }}>Mulai soal ▶</button>}
        {host && s.status === 'active' && ['reading', 'answering', 'countdown'].includes(s.phase) && <button className="ts-button" disabled={busy || !connected} onClick={() => { void execute('pause') }}>Jeda Ⅱ</button>}
        {host && s.status === 'active' && s.phase === 'answering' && <button className="ts-button" disabled={busy || !connected} onClick={() => { void execute('lock') }}>Tutup jawaban</button>}
        {host && s.status === 'paused' && (
          <>
            <button className="ts-button ts-danger" disabled={busy || !connected} onClick={() => { void execute('end') }}>Akhiri permainan ✕</button>
            <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { void execute('resume') }}>Lanjutkan ▶</button>
          </>
        )}
        {host && s.status === 'active' && ['revealed', 'locked'].includes(s.phase) && (
          showScoreboard ? (
            <>
              <button className="ts-button" disabled={busy || !connected} onClick={() => setShowScoreboard(false)}>
                ← Tinjau soal tadi
              </button>
              <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { setShowScoreboard(false); void execute('next') }}>
                {s.index + 1 === s.count && (!s.remaining_questions || s.kind === 'tie' || number >= total) ? 'Lihat hasil akhir 🏆' : 'Soal berikutnya ▶'}
              </button>
            </>
          ) : (
            <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => setShowScoreboard(true)}>
              Papan skor berikutnya →
            </button>
          )
        )}
        {host && s.status === 'active' && s.phase === 'between-rounds' && <button className="ts-button ts-primary" disabled={busy || !connected} onClick={() => { void execute('draw') }}>Soal berikutnya →</button>}
        {host && done && <a className="ts-button ts-primary" href="/?view=studio&game=question-bank">Kembali ke bank soal</a>}
        {!host && !done && <span className="ts-follow">{s.status === 'lobby' ? (s.me?.ready ? 'Kamu sudah siap! Menunggu guru…' : 'Menunggu guru memulai') : reveal ? 'Menunggu soal berikutnya' : 'Bermain bersama'}</span>}
      </div>
    </footer>
    <StageDialog open={playersOpen} onClose={() => setPlayersOpen(false)} title="Semua pemain"><p>{s.joined_count}/{s.capacity} pemain masuk</p><div className="ts-all-players">{players.map(player => <PlayerCard key={player.id} player={player} />)}</div></StageDialog>
    <StageDialog open={shareOpen} onClose={() => setShareOpen(false)} title="Gabung permainan"><div className="ts-share"><strong>{s.pin}</strong>{qr && <img src={qr} alt="QR untuk bergabung Tournament" />}<p>Buka {window.location.host}/join</p><a href={roomJoinPath(s.pin)}>Buka tautan peserta</a></div></StageDialog>
    <StageDialog open={adminOpen} onClose={() => setAdminOpen(false)} title="Kelola permainan">
      {!done && (
        <div className="ts-admin-danger-box">
          <div>
            <strong>Akhiri permainan sekarang</strong>
            <p>Tutup room dan hitung hasil akhir seluruh pemain saat ini.</p>
          </div>
          <button className="ts-button ts-danger" disabled={busy} onClick={() => { void execute('end').then(ok => { if (ok) setAdminOpen(false) }) }}>Akhiri sekarang ✕</button>
        </div>
      )}
      <p>{s.joined_count}/{s.capacity} pemain · {s.identity_mode === 'account' ? 'Login diwajibkan' : 'Tanpa akun'} · {s.presentation?.display_mode === 'projector' ? 'Pakai LCD' : 'Soal di HP'}</p>
      {s.can_change_display && <fieldset className="ts-display-controls" disabled={busy || !connected}><legend>Tampilan siswa saat ini</legend><label htmlFor="ts-live-display">Soal di layar siswa</label><select id="ts-live-display" value={s.presentation?.display_mode ?? 'projector'} onChange={e => { void execute('set_display_mode', { display_mode: e.target.value as 'projector' | 'devices' }) }}><option value="projector">Tombol A–D · baca soal di LCD</option><option value="devices">Soal dan pilihan lengkap di HP</option></select><small>Berlaku untuk semua siswa, termasuk soal yang sedang berjalan. Waktu dan jawaban yang sudah diterima tetap tersimpan.</small></fieldset>}<a className="ts-button" href={`/?game=live-tournament&room=${s.id}&projection=1`} target="_blank" rel="noreferrer">Buka tayangan terpisah ↗</a><a className="ts-button" href={'/?game=live-tournament&room=' + s.id + '&manage=1'} target="_blank" rel="noreferrer">Koreksi, pemecah seri & pemulihan peserta ↗</a><div className="ts-admin-players">{players.map(p => <div key={p.id}><PlayerCard player={p} /><button className="ts-button" disabled={busy || s.result_state === 'final'} onClick={() => { void execute('revoke', { participant_id: p.id }) }}>Keluarkan</button></div>)}</div>{done && s.result_state === 'provisional' && <button className="ts-button ts-primary" disabled={busy} onClick={() => { void execute('finalize').then(ok => { if (ok) setAdminOpen(false) }) }}>Sahkan hasil final</button>}{done && s.result_state === 'final' && <label className="ts-admin-reason">Alasan amandemen<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} /><button className="ts-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('amend', { reason }) }}>Buka amandemen</button></label>}</StageDialog>
    <StageDialog open={!!selected} onClose={() => setDetailId('')} title={selected ? 'Jawaban ' + selected.name : 'Rincian jawaban'}>{selected && <><p>{selected.class_name} · {selected.score} poin</p>{results?.questions.map((question, i) => { const response = selected.answers[question.id]; const change = question.correction; const correct = change?.answer ?? question.answer; return <article className="ts-answer-review" key={question.id}><h3>{i + 1}. {question.prompt}</h3><p>Jawaban: {response ? `${'ABCD'[response.choice]}. ${question.options[response.choice]}` : 'Tidak menjawab'}</p><p>Kunci: {'ABCD'[correct]}. {question.options[correct]}</p><strong>{change?.void ? 'Dibatalkan dari penilaian' : !response ? 'Kosong' : response.choice === correct ? 'Benar' : 'Salah'}</strong>{question.explanation && <p>{question.explanation}</p>}</article> })}</>}</StageDialog>
  </div>
}
