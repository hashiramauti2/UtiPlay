import { useRef, useState } from 'react'
import { Icon } from '../../ui/Icon'
import { competitionApi, competitionError, type TournamentInfo, type TournamentSnapshot } from '../../services/tournament-api'
import { playLoginUrl, type PlaySession } from '../../services/play-api'
import { roomJoinPath } from '../../services/room-links'
import { TournamentCharacterPicker } from './TournamentCharacter'
import { preferredTournamentCharacter, rememberTournamentCharacter } from './tournament-characters'
import { scheduleJoinBlocker } from './tournament-schedule'

/** Identity step after the shared entrance has verified a Tournament PIN. */
export function TournamentEntry({ pin, info, session, accountError, onRetryAccount, onBack, onEnter }: {
  pin: string; info: TournamentInfo; session: PlaySession | null | undefined; accountError: string; onRetryAccount: () => void; onBack: () => void; onEnter: (snapshot: TournamentSnapshot) => void
}) {
  const [name, setName] = useState('')
  const [className, setClassName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [takeover, setTakeover] = useState(false)
  const [character, setCharacter] = useState(preferredTournamentCharacter)
  const [schedule, setSchedule] = useState(info.schedule ?? null)
  const [checkingSchedule, setCheckingSchedule] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const school = session?.identities.some(identity => identity.provider === 'uticlass')
  const student = session?.school_student
  const account = info.identity_mode === 'account'
  const blocker = scheduleJoinBlocker(schedule)
  const waitingForOpen = schedule?.status === 'scheduled'
  const canJoin = (!account || session?.status === 'active' && (!school || !!student?.class_name)) && !waitingForOpen

  const recheckSchedule = async () => {
    if (checkingSchedule) return
    setCheckingSchedule(true)
    try {
      const fresh = await competitionApi.info(pin)
      setSchedule(fresh.schedule ?? null)
    } catch {
      // Status server tetap diperiksa saat peserta menekan tombol masuk.
    } finally {
      setCheckingSchedule(false)
    }
  }

  const join = async (replaceSession = false) => {
    if (busy || !canJoin || !form.current?.reportValidity()) return
    setBusy(true); setError('')
    try {
      const identity = info.identity_mode === 'roster' ? { code: code.trim() }
        : account && school ? { takeover: replaceSession }
          : { name: name.trim(), class_name: className.trim(), takeover: replaceSession }
      const snapshot = await competitionApi.join(pin, { ...identity, ...(info.characters ? { character_id: character } : {}) })
      rememberTournamentCharacter(character)
      onEnter(snapshot)
    } catch (problem) {
      const message = competitionError(problem)
      setError(message); setTakeover(account && message.includes('Konfirmasi pindah perangkat')); setBusy(false)
    }
  }

  return <div className="join-identity">
    <div className="join-identity-header"><span><Icon name="trophy" />TOURNAMENT · {pin}</span><button type="button" disabled={busy} onClick={onBack}><Icon name="arrowLeft" />Ubah PIN</button></div>
    <h2>{info.title}</h2>
    <form ref={form} className="join-identity-form" aria-busy={busy} onSubmit={event => { event.preventDefault(); void join() }}>
      {account && !session ? <div className="join-account-prompt">
        <p>{session === undefined ? 'Memeriksa akun…' : 'Guru mewajibkan login untuk lomba ini. Masuk dulu untuk melanjutkan.'}</p>
        {session === null && <a className="ui-button ui-button-primary" href={playLoginUrl(roomJoinPath(pin))}>Masuk dengan Google / UtiClass<Icon name="arrowRight" /></a>}
        {accountError && <p className="join-error" role="alert">{accountError} <button type="button" onClick={onRetryAccount}>Coba lagi</button></p>}
      </div> : info.identity_mode === 'roster' ? <label>Kode peserta dari panitia<input value={code} onChange={event => setCode(event.target.value)} autoComplete="off" maxLength={40} required disabled={busy} /></label>
        : account && school ? student?.class_name ? <div className="tor-school-card"><Icon name="school" /><div><strong>{student.name}</strong><span>{student.class_name}</span><small>Nama dan kelas dari UtiClass</small></div></div>
          : <p className="join-error" role="alert">Data kelas UtiClass belum lengkap. Perbarui data sekolah lalu login ulang, atau gunakan akun Google.</p>
          : <div className="join-name-fields"><label>Nama peserta<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required disabled={busy} placeholder="Nama kamu" /></label><label>Kelas asal<input value={className} onChange={event => setClassName(event.target.value)} maxLength={40} placeholder="VIII A" required disabled={busy} /></label></div>}
      {account && session && session.status !== 'active' && <p className="join-error" role="alert">Akunmu belum aktif untuk bermain. Hubungi pengelola.</p>}
      {blocker && <p className="tor-schedule-gate" role="status"><Icon name="clock" />{blocker} <button type="button" className="join-link-button" disabled={checkingSchedule} onClick={() => { void recheckSchedule() }}>{checkingSchedule ? 'Memeriksa…' : 'Periksa ulang'}</button></p>}
      {canJoin && info.characters && <TournamentCharacterPicker value={character} disabled={busy} onChange={id => { setCharacter(id); rememberTournamentCharacter(id) }} />}
      {error && <p className="join-error" role="alert">{error}</p>}
      {takeover && <button type="button" className="join-takeover" disabled={busy} onClick={() => { void join(true) }}>Lanjutkan di perangkat ini dan tutup sesi lama</button>}
      {!(account && session === null) && <button className="ui-button ui-button-primary" disabled={busy || !canJoin} type="submit"><Icon name={busy ? 'refresh' : 'rocket'} />{busy ? 'Menghubungkan…' : 'Masuk ke lobby lomba'}<Icon name="arrowRight" /></button>}
    </form>
  </div>
}
