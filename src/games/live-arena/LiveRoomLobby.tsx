import { useState, type ReactNode } from 'react'
import type { LiveSnapshot } from '../../services/live-api'
import { Brand } from '../../ui/Brand'
import { Icon, type IconName } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { GameViewport } from '../shared/GameViewport'
import type { useGameFullscreen } from '../shared/use-game-fullscreen'
import { CLASSROOM_RULES, LIVE_MODE_LABELS, RACE_PROJECTOR_SCENE, type LiveArenaMode } from './game-definition'
import { LiveProjector } from './LiveProjector'
import { ConnectionBadge, LiveDiagnosticsButton } from './LiveDiagnostics'
import { RaceProjectorGlyph } from './RaceProjectorGlyph'
import './live-room-lobby.css'
import './race-arena-theme.css'
import './race-lobby.css'

type LobbyProps = { snapshot: LiveSnapshot; mode: LiveArenaMode; connected: boolean; message: ReactNode }
const modeIcons: Record<LiveArenaMode, IconName> = {
  'arcade-race': 'rocket', 'battle-royale': 'crown', 'boss-raid': 'shield', 'live-quiz': 'monitor',
}

function LobbyRoster({ participants, showConnection = false }: { participants: LiveSnapshot['participants']; showConnection?: boolean }) {
  if (!participants.length) return <p className="live-lobby-empty">Menunggu peserta bergabung…</p>
  return <ul className="live-lobby-roster" aria-label="Daftar peserta">
    {participants.map(player => <li key={player.id}><Icon name="check" /><span>{player.name}{player.is_me ? ' (Kamu)' : ''}</span>{showConnection && <ConnectionBadge connection={player.connection} idleMs={player.idle_ms} />}</li>)}
  </ul>
}

function LobbyRules({ mode, duration, compact = false }: { mode: LiveArenaMode; duration?: number | null; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const label = 'Cara main dan aturan'
  const quizScoring = 'Jawaban benar mendapat 1.000 poin ditambah bonus kecepatan hingga 500 poin.'
  const rules = CLASSROOM_RULES[mode] ?? (mode === 'arcade-race'
    ? `Race dimulai bersama${duration ? ` dengan batas sesi ${duration} detik` : ''}. Kerjakan soal dengan ritmemu. Soal tuntas mendapat 100 poin ditambah 10 poin per detik tersisa.`
    : 'Guru membuka soal dan pembahasan. Jawab sekali per soal sebelum waktu habis. ' + quizScoring)
  return <>
    <button className="ui-button live-lobby-help" type="button" aria-label={label} title={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="help" />{!compact && <span>Cara main</span>}
    </button>
    {open && <GameDialog title={label + ' ' + LIVE_MODE_LABELS[mode]} onClose={() => setOpen(false)}>
      <p>{rules}</p>
      {mode === 'battle-royale' && <p>{quizScoring}</p>}
      {mode === 'arcade-race' && <>
        <p>Bonus waktu tersedia untuk Cari Kata (+10 detik per kata), Memory (+5 detik per pasangan), dan Matching (+3 detik per pasangan). Bonus tetap mengikuti batas sesi. Teka-teki yang belum tuntas saat waktu habis mendapat poin sesuai bagian yang selesai.</p>
        <p>Petunjuk lama mengurangi 50 poin. Tiga soal tuntas beruntun memberi satu charge (maksimal tiga) jika paket mendukungnya. Susunan teka-teki sama untuk semua peserta. Skor yang sama berbagi peringkat.</p>
      </>}
    </GameDialog>}
  </>
}

export function LiveHostLobby({ snapshot, mode, connected, message, disabled, fullscreen, qr, joinUrl, onStart, onCancel }: LobbyProps & {
  disabled: boolean; fullscreen: ReturnType<typeof useGameFullscreen>; qr: string; joinUrl: string; onStart: () => void; onCancel: () => void
}) {
  const label = LIVE_MODE_LABELS[mode]
  const isRace = mode === 'arcade-race'
  const participantCount = snapshot.participants.length
  const minimum = mode === 'battle-royale' ? 2 : 1
  return <LiveProjector mode={label} title={snapshot.title} fullscreen={fullscreen} className={'live-host-lobby' + (isRace ? ' race-arena-theme' : '')}
    invite={{ pin: snapshot.pin, qr, url: joinUrl }} headerActions={<><LobbyRules compact mode={mode} duration={snapshot.race_seconds} /><LiveDiagnosticsButton roomId={snapshot.id} label="Koneksi" /></>}
    message={<>{!connected && <p className="race-stale" role="status"><Icon name="alert" />Daftar peserta terakhir tetap terlihat.</p>}{message}</>}
    footer={<>
      {participantCount < minimum && <p className="live-lobby-start-note">Minimal {minimum} peserta untuk mulai</p>}
      <button type="button" className="ui-button ui-button-primary" disabled={disabled || participantCount < minimum} onClick={onStart}><Icon name="rocket" />Mulai {label}</button>
      <button type="button" className="ui-button" disabled={disabled} onClick={onCancel}>Batalkan room</button>
    </>}>
    {isRace && <link rel="preload" as="image" href={RACE_PROJECTOR_SCENE} />}
    <div className="live-host-lobby-grid">
      <section className="live-host-lobby-invite" aria-labelledby="live-host-lobby-title">
        <h1 id="live-host-lobby-title" className={isRace ? 'race-arena-heading' : undefined}>
          {isRace && <RaceProjectorGlyph name="finish-flag" />}<span>Lobby {label}</span>
        </h1>
        <strong className="live-pin-display">{snapshot.pin}</strong>
        {qr && <img src={qr} width={300} height={300} alt={'QR untuk bergabung ' + label} />}
        <p>Masukkan PIN atau scan QR di UtiPlay.</p>
      </section>
      <section className="live-host-lobby-players" aria-labelledby="live-host-lobby-players">
        <h2 id="live-host-lobby-players">{isRace ? <RaceProjectorGlyph name="players" /> : <Icon name="users" />}Peserta ({participantCount}/{snapshot.capacity})</h2>
        {isRace && <progress className="race-lobby-capacity" aria-hidden="true" value={participantCount} max={snapshot.capacity} />}
        <div className="live-lobby-roster-scroll arcade-scrollbar" tabIndex={participantCount ? 0 : undefined}><LobbyRoster participants={snapshot.participants} showConnection /></div>
      </section>
    </div>
  </LiveProjector>
}

export function LiveStudentLobby({ snapshot, mode, connected, message }: LobbyProps) {
  const [rosterOpen, setRosterOpen] = useState(false)
  const label = LIVE_MODE_LABELS[mode]
  const isRace = mode === 'arcade-race'
  const player = snapshot.participants.find(person => person.is_me)
  return <GameViewport className={'live-student-lobby live-student-lobby-' + mode + (isRace ? ' race-arena-theme' : '')} label={'Layar peserta ' + label}>
    <header className="live-student-lobby-header">
      <Brand variant="landscape" linked={false} />
      <LobbyRules mode={mode} duration={snapshot.race_seconds} />
    </header>
    <main className="live-student-lobby-main">
      <section className="live-student-lobby-card" aria-labelledby="live-student-lobby-title">
        <span className="live-student-lobby-emblem" aria-hidden="true">{isRace ? <RaceProjectorGlyph name="finish-flag" /> : <Icon name={modeIcons[mode]} />}</span>
        <h1 id="live-student-lobby-title" className={isRace ? 'race-arena-heading' : undefined}><span>Lobby {label}</span></h1>
        <p className="live-student-lobby-title">{snapshot.title}</p>
        <div className="live-student-lobby-status">
          <p className="live-student-lobby-member"><Icon name="check" />{player ? <span>Bergabung sebagai <strong>{player.name}</strong></span> : <span>Kamu sudah bergabung</span>}</p>
          {connected && <p role="status">Menunggu guru memulai sesi…</p>}
          {message}
        </div>
        <div className="live-student-lobby-details">
          <span>PIN <strong>{snapshot.pin}</strong></span>
          <button className="ui-button" type="button" aria-haspopup="dialog" onClick={() => setRosterOpen(true)}>
            {isRace ? <RaceProjectorGlyph name="players" /> : <Icon name="users" />}Peserta ({snapshot.participants.length}/{snapshot.capacity})
          </button>
        </div>
      </section>
    </main>
    <footer className="live-student-lobby-footer"><a className={isRace ? 'ui-button' : undefined} href="/?game=live-arena"><Icon name="arrowLeft" />Kembali ke Live Arena</a></footer>
    {rosterOpen && <GameDialog title={'Peserta ' + label} onClose={() => setRosterOpen(false)}><LobbyRoster participants={snapshot.participants} /></GameDialog>}
  </GameViewport>
}
