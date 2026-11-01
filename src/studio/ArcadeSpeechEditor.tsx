import { useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeSpeechAudio, type ArcadeSpeechOptions } from '../services/arcade-api'
import { isStoredAudioPath } from '../games/arcade/audio-source'
import { Icon } from '../ui/Icon'
import type { ArcadeQuestionDraft } from './arcade-draft'
import './arcade-speech.css'

const preferenceKey = 'utiplay.arcade.speech-voice.v1'
function preferredVoice() {
  try { return localStorage.getItem(preferenceKey) || 'en-US-Chirp3-HD-Kore' } catch { return 'en-US-Chirp3-HD-Kore' }
}

export function ArcadeSpeechEditor({ q, index, update, onBusy }: {
  q: ArcadeQuestionDraft; index: number; update: (value: Partial<ArcadeQuestionDraft>) => void; onBusy?: (busy: boolean) => void
}) {
  const [options, setOptions] = useState<ArcadeSpeechOptions | null>(null)
  const [recording, setRecording] = useState<ArcadeSpeechAudio | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const alive = useRef(true)
  const pending = useRef(false)
  const lastGenerated = useRef('')
  const updateRef = useRef(update)
  useEffect(() => { updateRef.current = update })
  const text = q.speechText ?? recording?.text ?? ''
  const voice = q.speechVoice ?? recording?.voice ?? preferredVoice()
  const characters = Array.from(text.trim().replace(/\r\n?/g, '\n')).length
  const changed = recording && (text.trim().replace(/\r\n?/g, '\n') !== recording.text || voice !== recording.voice)
  const max = options?.max_characters ?? 500

  useEffect(() => {
    alive.current = true
    void arcadeApi.speechOptions().then(value => { if (alive.current) setOptions(value) }).catch(() => {
      if (alive.current) setError('Pembuatan suara belum tersedia. Kamu tetap bisa mengunggah rekaman sendiri.')
    })
    return () => { alive.current = false }
  }, [])

  useEffect(() => {
    if (!isStoredAudioPath(q.audioUrl)) { setRecording(null); return }
    if (lastGenerated.current === q.audioUrl) return
    let active = true
    void arcadeApi.speechDetails(q.audioUrl.split('/').at(-1)!).then(value => {
      if (!active) return
      setRecording(value)
    }).catch(() => { if (active) setError('Rincian rekaman belum dapat dimuat. Audio yang tersimpan tetap bisa diputar.') })
    return () => { active = false }
  }, [q.audioUrl])

  const generate = async () => {
    if (pending.current || !options?.enabled || !characters || characters > max) return
    pending.current = true; setBusy(true); onBusy?.(true); setError(''); setNotice('')
    try {
      const result = await arcadeApi.speech(text, voice)
      if (!alive.current) return
      lastGenerated.current = result.audioUrl
      setRecording(result)
      updateRef.current({ audioUrl: result.audioUrl, speechText: result.text, speechVoice: result.voice })
      try { localStorage.setItem(preferenceKey, result.voice) } catch { /* The recording does not depend on browser preference storage. */ }
      setNotice(result.reused ? 'Rekaman yang sama digunakan kembali, tanpa pembuatan suara baru.' : 'Rekaman berhasil dibuat dan tersimpan. Simpan soal untuk menggunakannya.')
    } catch (problem) {
      if (alive.current) setError(problem instanceof Error ? problem.message : 'Rekaman belum dapat dibuat. Coba lagi nanti.')
    } finally {
      pending.current = false; onBusy?.(false)
      if (alive.current) {
        setBusy(false)
        void arcadeApi.speechOptions().then(value => { if (alive.current) setOptions(value) }).catch(() => {})
      }
    }
  }

  return <section className="arcade-speech" aria-label={`Buat suara soal ${index + 1}`} aria-busy={busy}>
    <div className="arcade-speech-heading"><Icon name="volume" /><div><h4>Buat suara dari teks</h4><p>Chirp 3 HD · dibuat sekali, dapat diputar berulang kali.</p></div></div>
    <div className="studio-field"><label htmlFor={`speech-text-${q.id}`}>Teks yang dibacakan soal {index + 1}</label><textarea id={`speech-text-${q.id}`} rows={3} maxLength={max} value={text} placeholder="Please listen carefully. The library opens at eight o'clock." onChange={event => update({ speechText: event.target.value })} /><span>{characters}/{max} karakter · teks ini tidak ditampilkan kepada siswa.</span></div>
    <div className="arcade-speech-actions"><div className="studio-field"><label htmlFor={`speech-voice-${q.id}`}>Suara soal {index + 1}</label><select id={`speech-voice-${q.id}`} value={voice} onChange={event => update({ speechVoice: event.target.value })}>{options?.voices.length ? options.voices.map(item => <option key={item.id} value={item.id}>{item.label}</option>) : <option value={voice}>Inggris Amerika · Kore (perempuan)</option>}</select></div><button type="button" className="studio-button studio-button-primary" disabled={busy || !options?.enabled || !characters || characters > max} onClick={() => { void generate() }}><Icon name="volume" />{busy ? 'Membuat audio…' : 'Buat audio'}</button></div>
    {options?.enabled === false && <p className="studio-pack-meta">Pembuatan suara belum diaktifkan oleh pengelola. Kamu tetap bisa mengunggah audio.</p>}
    {options?.enabled && <p className="arcade-speech-quota">Sisa hari ini untuk akunmu: {options.usage.account_day.remaining.toLocaleString('id-ID')} karakter · sisa bulan ini untuk UtiPlay: {options.usage.month.remaining.toLocaleString('id-ID')} karakter.</p>}
    {changed && <p className="studio-pack-meta">Teks atau suara berubah. Klik Buat audio untuk mengganti rekaman; audio sebelumnya tetap digunakan sampai rekaman baru berhasil dibuat.</p>}
    {notice && <p role="status" className="studio-notice">{notice}</p>}
    {error && <p role="alert" className="studio-error">{error}</p>}
    <p className="studio-pack-meta">Pembuatan baru memakai kuota karakter. Percobaan yang gagal juga dapat memakai kuota. Unggahan audio tetap tersedia di bawah.</p>
  </section>
}
