import { useEffect, useRef, useState } from 'react'
import { liveApi, type LivePack, type LiveSnapshot, type MatchLevel, type PublicLobby } from '../../services/live-api'
import { PlayApiError } from '../../services/play-api'
import { QUESTION_LABELS, type QuestionType } from '../arcade/content'

const matchLevels = { easy: 'Santai', standard: 'Standar', hard: 'Menantang' } as const

export function BattlePublicLobby({ onEnter }: { onEnter: (room: LiveSnapshot) => void }) {
  const [packs, setPacks] = useState<LivePack[]>([])
  const [packId, setPackId] = useState('')
  const [level, setLevel] = useState<MatchLevel>('standard')
  const [lobby, setLobby] = useState<PublicLobby | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const request = useRef<{ signature: string; id: string } | null>(null)
  const inFlight = useRef(false)
  useEffect(() => {
    let alive = true
    void liveApi.packs('', 'battle-public').then(items => { if (alive) { setPacks(items.filter(pack => pack.compatible)); setPackId(current => items.some(pack => pack.id === current) ? current : items.find(pack => pack.compatible)?.id ?? '') } }).catch(problem => { if (alive) setError(problem instanceof Error ? problem.message : 'Paket belum dapat dimuat.') })
    return () => { alive = false }
  }, [attempt])
  useEffect(() => {
    let alive = true, failures = 0
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      let retry = true
      try { const value = await liveApi.lobby('', level); if (alive) { setLobby(value); failures = 0 } }
      catch (problem) { failures++; if (alive) setError(problem instanceof Error ? problem.message : 'Lobby belum tersambung.'); if (problem instanceof PlayApiError && [401, 403].includes(problem.status)) retry = false }
      finally { if (alive && retry) timer = setTimeout(() => { void poll() }, failures ? Math.min(15000, 3000 * 2 ** failures) : document.hidden ? 10000 : 3000) }
    }
    void poll()
    return () => { alive = false; clearTimeout(timer) }
  }, [level, attempt])
  const perform = async (kind: 'open' | 'queue' | 'accept' | 'resume', id?: string) => {
    if (inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      if (kind === 'resume' && id) { const value = await liveApi.snapshot(id); if (value) onEnter(value) }
      else if (kind === 'accept' && id) onEnter(await liveApi.acceptChallenge(id, crypto.randomUUID()))
      else {
        const pack = packs.find(item => item.id === packId)
        if (!pack || (kind !== 'open' && kind !== 'queue')) return
        const signature = JSON.stringify([pack.id, pack.version, kind, level])
        if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() }
        onEnter(await liveApi.create({ mode: 'battle-public', pack_id: pack.id, version: pack.version, capacity: 2, lobby_kind: kind, match_level: level, command_id: request.current.id }))
      }
    } catch (problem) { setError(problem instanceof Error ? problem.message : 'Tantangan belum dapat diproses.'); setAttempt(value => value + 1) }
    finally { inFlight.current = false; setBusy(false) }
  }
  return <section className="live-panel battle-public" aria-label="Battle publik">
    <h2>Battle publik</h2><p>Temukan pemain lain atau pasang tantangan terbuka. Semua pertandingan casual, tanpa rating dan power-up.</p>
    <div className="live-setup-grid">
      <div><label htmlFor="public-pack">Paket Battle publik</label><select id="public-pack" value={packId} disabled={busy} onChange={event => setPackId(event.target.value)}><option value="">Pilih paket publik</option>{packs.map(pack => <option key={pack.id} value={pack.id}>{pack.title} · {pack.count} soal · v{pack.version}</option>)}</select>
        <p className="live-muted">Pencarian otomatis memasangkan paket, versi, dan tingkat tantangan yang sama. Tingkat dipilih pemain untuk menyepakati suasana bermain.</p>
      </div><div><label htmlFor="match-level">Tingkat tantangan</label><select id="match-level" value={level} disabled={busy} onChange={event => setLevel(event.target.value as MatchLevel)}>{Object.entries(matchLevels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
        <div className="live-actions"><button className="ui-button" disabled={busy || !packId || !!lobby?.active} onClick={() => { void perform('open') }}>Pasang tantangan</button><button className="ui-button ui-button-primary" disabled={busy || !packId || !!lobby?.active} onClick={() => { void perform('queue') }}>Cari lawan otomatis</button></div>
      </div>
    </div>
    {lobby?.active && <p><button className="ui-button ui-button-primary" disabled={busy} onClick={() => { void perform('resume', lobby.active!.id) }}>Lanjutkan tantangan</button></p>}
    {error && <p className="live-error" role="alert">{error}</p>}
    <h3>Tantangan terbuka · {matchLevels[level]}</h3>
    {lobby === null ? <p role="status">Memuat lobby…</p> : !lobby.challenges.length ? <p role="status">Belum ada tantangan pada tingkat ini. Pasang tantangan atau cari lawan otomatis; kamu juga bisa bermain private lewat PIN.</p> : <ul className="battle-challenges">{lobby.challenges.map(item => <li key={item.id}><div><h4>{item.title}</h4><p>{item.creator} · {item.subject} · {item.count} soal · sekitar {Math.ceil(item.seconds / 60)} menit</p><p className="live-muted">{item.types.map(type => QUESTION_LABELS[type as QuestionType] ?? type).join(' · ')} · v{item.version} · Benar 1.000 + bonus kecepatan hingga 500; skor sama berarti seri.</p></div><button className="ui-button" disabled={busy || !!lobby.active && !item.is_mine} onClick={() => { void perform(item.is_mine ? 'resume' : 'accept', item.id) }}>{item.is_mine ? 'Buka tantanganmu' : 'Terima tantangan'}</button></li>)}</ul>}
    <button className="ui-button" disabled={busy} onClick={() => { setError(''); setAttempt(value => value + 1) }}>Muat ulang lobby</button>
  </section>
}
