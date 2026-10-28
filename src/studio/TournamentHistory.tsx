import { useEffect, useState } from 'react'
import { competitionApi, competitionError, type TournamentHistoryEvent } from '../services/tournament-api'

const statusLabel: Record<string, string> = { lobby: 'Lobby', active: 'Berlangsung', paused: 'Dijeda', finished: 'Selesai', expired: 'Berakhir' }
export function TournamentHistory({ bankId }: { bankId: string }) {
  const [events, setEvents] = useState<TournamentHistoryEvent[]>([]), [next, setNext] = useState<number | null>(null)
  const [busy, setBusy] = useState(true), [error, setError] = useState(''), [attempt, setAttempt] = useState(0)
  useEffect(() => { let alive = true; void competitionApi.history(bankId).then(value => { if (alive) { setEvents(value.events); setNext(value.next_before); setError('') } }).catch(problem => { if (alive) setError(competitionError(problem)) }).finally(() => { if (alive) setBusy(false) }); return () => { alive = false } }, [bankId, attempt])
  const more = async () => {
    if (!next || busy) return
    setBusy(true); setError('')
    try { const value = await competitionApi.history(bankId, next); setEvents(current => [...current, ...value.events]); setNext(value.next_before) }
    catch (problem) { setError(competitionError(problem)) }
    finally { setBusy(false) }
  }
  return <section className="studio-panel qb-history"><h3>Riwayat permainan bank soal</h3><p>Setiap sesi menyimpan peserta, jawaban, dan hasilnya sendiri. Buka sesi selesai untuk melihat laporan.</p>{error && <p className="studio-error" role="alert">{error} <button className="studio-button" onClick={() => { setBusy(true); setAttempt(v => v + 1) }}>Coba lagi</button></p>}{!busy && !error && !events.length && <p>Bank ini belum pernah dimainkan live.</p>}<ul className="tor-event-list">{events.map(event => <li key={event.id}><div><strong>{event.title}</strong><p>{new Date(event.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Makassar', dateStyle: 'medium', timeStyle: 'short' })} WITA · versi {event.version} · {event.participants_count} peserta</p><small>{statusLabel[event.status] ?? event.status}{event.status === 'finished' ? ` · ${event.result_state === 'final' ? 'Final' : 'Sementara'} · revisi ${event.result_revision}` : ''}</small></div><a className="studio-button" href={'/?game=live-tournament&room=' + event.id}>{['finished', 'expired'].includes(event.status) ? 'Buka laporan' : 'Lanjutkan permainan'}</a></li>)}</ul>{busy && <p role="status">Memuat riwayat…</p>}{next && <button className="studio-button" disabled={busy} onClick={() => { void more() }}>Muat riwayat sebelumnya</button>}</section>
}
