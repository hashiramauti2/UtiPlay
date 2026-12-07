import { useEffect, useState } from 'react'
import { liveApi, type LiveConnectionDiagnostics } from '../../services/live-api'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { CONNECTION_LABEL, eventLabel, idleLabel } from './live-connection-labels'
import './live-diagnostics.css'

export function ConnectionBadge({ connection, idleMs }: { connection?: 'online' | 'idle' | 'disconnected' | 'unknown'; idleMs?: number | null }) {
  const state = connection ?? 'unknown'
  const detail = idleMs == null ? '' : ' · terakhir ' + idleLabel(idleMs)
  return <span className={'live-connection-badge is-' + state} title={CONNECTION_LABEL[state] + detail}>
    <i aria-hidden="true" />{CONNECTION_LABEL[state]}
  </span>
}

function DiagnosticsBody({ roomId }: { roomId: string }) {
  const [data, setData] = useState<LiveConnectionDiagnostics | null>(null)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      if (document.hidden) { timer = setTimeout(() => { void load() }, 5_000); return }
      try {
        const value = await liveApi.diagnostics(roomId)
        if (!alive) return
        setData(value); setError(''); setUpdatedAt(Date.now())
      } catch {
        if (alive) setError('Diagnostik belum dapat dimuat. Server mungkin sedang sibuk atau sesi sudah berakhir.')
      } finally {
        if (alive) timer = setTimeout(() => { void load() }, 5_000)
      }
    }
    void load()
    return () => { alive = false; clearTimeout(timer) }
  }, [roomId])

  if (error && !data) return <p className="live-error" role="alert">{error}</p>
  if (!data) return <p role="status">Memuat diagnostik koneksi…</p>

  const { summary, participants, events, thresholds } = data
  return <div className="live-diagnostics">
    {error && <p className="live-error" role="alert">{error}</p>}
    <p className="live-diagnostics-note">
      Browser peserta mengirim heartbeat tiap beberapa detik. <strong>Terhubung</strong> berarti heartbeat &lt; {Math.round(thresholds.online_ms / 1000)} detik,
      <strong> Lambat</strong> sampai {Math.round(thresholds.disconnected_ms / 1000)} detik, lalu <strong>Terputus</strong>.
      {updatedAt && <span> Diperbarui {new Date(updatedAt).toLocaleTimeString('id-ID')}.</span>}
    </p>
    <div className="live-diagnostics-summary" role="list">
      <span role="listitem" className="is-online"><strong>{summary.online}</strong> terhubung</span>
      <span role="listitem" className="is-idle"><strong>{summary.idle}</strong> lambat</span>
      <span role="listitem" className="is-disconnected"><strong>{summary.disconnected}</strong> terputus</span>
      <span role="listitem" className="is-unknown"><strong>{summary.unknown}</strong> tanpa data</span>
      <span role="listitem"><strong>{summary.total}</strong> peserta</span>
    </div>

    <section>
      <h3>Peserta</h3>
      <div className="live-diagnostics-table-wrap">
        <table className="live-diagnostics-table">
          <thead><tr><th>Nama</th><th>Kelas</th><th>Koneksi</th><th>Skor</th><th>Siap</th></tr></thead>
          <tbody>{participants.map(person => <tr key={person.id} className={person.connection === 'disconnected' ? 'is-problem' : undefined}>
            <td>{person.name}</td>
            <td>{person.class_name ?? '—'}</td>
            <td><ConnectionBadge connection={person.connection} idleMs={person.idle_ms} /></td>
            <td>{person.score}</td>
            <td>{person.ready ? 'Ya' : 'Belum'}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>

    <section>
      <h3>Kejadian terbaru</h3>
      {!events.length && <p>Belum ada kejadian koneksi yang tercatat.</p>}
      {!!events.length && <ol className="live-diagnostics-events">{events.map(event => <li key={event.id} className={'is-' + (event.online === false ? 'offline' : event.event)}>
        <div>
          <strong>{eventLabel(event.event)}</strong>
          {event.participant && <span> · {event.participant.name}</span>}
          {event.reason && <code>{event.reason}</code>}
          {event.status_code != null && <code>HTTP {event.status_code}</code>}
          {event.latency_ms != null && <code>{event.latency_ms} ms</code>}
        </div>
        <small>{event.age_ms == null ? '' : idleLabel(event.age_ms)}{event.detail && ' · ' + Object.entries(event.detail).map(([key, value]) => key + '=' + String(value)).join(', ')}</small>
      </li>)}</ol>}
    </section>
  </div>
}

export function LiveDiagnosticsButton({ roomId, label = 'Diagnostik' }: { roomId: string; label?: string }) {
  const [open, setOpen] = useState(false)
  return <>
    <button className="ui-button live-diagnostics-button" type="button" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="monitor" /><span className="live-diagnostics-label">{label}</span>
    </button>
    {open && <GameDialog title="Diagnostik koneksi peserta" onClose={() => setOpen(false)}
      footer={<a className="ui-button" href="/?view=monitor" target="_blank" rel="noopener"><Icon name="monitor" />Monitor semua room</a>}>
      <DiagnosticsBody roomId={roomId} />
    </GameDialog>}
  </>
}
