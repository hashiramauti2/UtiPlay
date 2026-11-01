import { useContext, useEffect, useRef, useState } from 'react'
import { Icon } from '../../ui/Icon'
import { GameReadingContext } from '../shared/game-reading-context'
import { MAX_AUDIO_BYTES, audioBlob, isRunAudioPath, isStoredAudioPath, runAudioUrl, validAudioSource } from './audio-source'
import { useArcadeAudio } from './arcade-audio'

export function ArcadeAudioPlayer({ source, label = 'Audio soal' }: { source: string; label?: string }) {
  const player = useRef<HTMLAudioElement>(null)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const audio = useArcadeAudio()
  const { allowed } = useContext(GameReadingContext)
  useEffect(() => {
    const element = player.current
    let objectUrl = ''
    let alive = true
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 15_000)
    const load = async () => {
      try {
        if (isRunAudioPath(source) || isStoredAudioPath(source)) {
          const response = await fetch(runAudioUrl(source), { credentials: 'include', cache: isStoredAudioPath(source) || source.startsWith('/api/v1/utiplay/rooms/') ? 'no-store' : 'force-cache', signal: controller.signal, headers: { Accept: 'audio/*', 'X-Requested-With': 'XMLHttpRequest' } })
          if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) throw new Error()
          const blob = await response.blob()
          if (blob.size === 0 || blob.size > MAX_AUDIO_BYTES) throw new Error()
          if (!alive) return
          objectUrl = URL.createObjectURL(blob)
        } else {
          if (!validAudioSource(source)) throw new Error()
          objectUrl = source.startsWith('data:') ? URL.createObjectURL(audioBlob(source)) : source
        }
        if (alive) { setUrl(objectUrl); setError('') }
      } catch { if (alive) setError('Audio belum dapat dimuat. Coba lagi.') }
      finally { window.clearTimeout(timer) }
    }
    setUrl(''); setError('')
    void load()
    return () => {
      alive = false; controller.abort(); window.clearTimeout(timer)
      if (element) { element.pause(); element.removeAttribute('src'); element.load(); audio.controls.questionStopped(element) }
      if (objectUrl.startsWith('blob:')) URL.revokeObjectURL(objectUrl)
    }
  }, [source, attempt, audio.controls])
  useEffect(() => { if (!allowed || audio.muted) player.current?.pause() }, [allowed, audio.muted])
  return <div className={`aq-player${playing ? ' is-playing' : ''}${audio.muted ? ' is-muted' : ''}${error ? ' has-error' : ''}`}>
    <div className="aq-signal" aria-hidden="true"><Icon name="volume" />{[0, 1, 2, 3, 4].map((index) => <i key={index} />)}</div>
    <audio ref={player} src={url || undefined} controls preload="metadata" aria-label={label} muted={audio.muted} aria-busy={!url && !error}
      onPlay={(event) => {
        if (!allowed || audio.muted) { event.currentTarget.pause(); return }
        audio.controls.questionStarted(event.currentTarget); setPlaying(true)
      }}
      onPause={(event) => { setPlaying(false); audio.controls.questionStopped(event.currentTarget) }}
      onEnded={(event) => { setPlaying(false); audio.controls.questionStopped(event.currentTarget) }}
      onError={() => { if (url) setError('Audio tidak dapat diputar. Coba muat ulang.') }} />
    {audio.muted ? <button type="button" className="aq-enable" onClick={audio.toggle}><Icon name="volume" />Aktifkan suara</button> : <p className="aq-hint">Boleh diputar ulang · waktu tetap berjalan</p>}
    {error && <div className="aq-error"><p role="alert">{error}</p><button type="button" className="aq-enable" onClick={() => setAttempt((value) => value + 1)}>Coba muat audio lagi</button></div>}
  </div>
}
