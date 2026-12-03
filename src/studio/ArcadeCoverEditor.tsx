import { useEffect, useRef, useState } from 'react'
import { ARCADE_COVERS, coverStyle, type ArcadeCover } from '../games/arcade/covers'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { prepareArcadeCover } from './arcade-cover-upload'
import './arcade-cover-editor.css'

export function ArcadeCoverEditor({ value, title, count, disabled, onChange, onBusy }: { value?: ArcadeCover; title: string; count: number; disabled: boolean; onChange: (value: ArcadeCover) => void; onBusy: (busy: boolean) => void }) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const cover = value ?? { preset: 'controller' }
  const preparation = useRef<AbortController | null>(null)
  useEffect(() => () => {
    if (preparation.current) {
      preparation.current.abort()
      preparation.current = null
      onBusy(false)
    }
  }, [onBusy])

  const upload = async (file?: File) => {
    if (!file || preparation.current) return
    const current = new AbortController()
    preparation.current = current
    setReading(true)
    onBusy(true)
    setError('')
    try {
      const image = await prepareArcadeCover(file, current.signal)
      if (!current.signal.aborted) onChange({ preset: cover.preset, image })
    } catch (problem) {
      if (!current.signal.aborted) setError(problem instanceof Error ? problem.message : 'Cover belum bisa disiapkan. Coba pilih gambar lain.')
    } finally {
      if (preparation.current === current) {
        preparation.current = null
        setReading(false)
        onBusy(false)
      }
    }
  }
  return <fieldset className="am-cover-editor" disabled={disabled || reading}>
    <legend>Cover paket</legend>
    <p className="studio-help">Simpan lalu terbitkan paket untuk menampilkan cover ini di kartu tantangan.</p>
    <div className="am-cover-editor-layout">
      <div className={`am-cover-preview am-challenge-${coverStyle(cover).tone}`} aria-label="Pratinjau cover paket">
        <div className="am-pack-cover"><ArcadeCoverArt cover={cover} /></div>
        <strong>{title || 'Judul tantanganmu'}</strong>
        <span>{count} soal</span>
      </div>
      <div className="am-cover-settings">
        <div className="am-cover-options" role="group" aria-label="Ilustrasi cover bawaan">{ARCADE_COVERS.map((preset) => <label key={preset.id} className={`am-cover-option am-challenge-${preset.tone}`}><input type="radio" name="arcade-cover" value={preset.id} checked={!value?.image && (value?.preset ?? 'controller') === preset.id} onChange={() => { onChange({ preset: preset.id }); setError('') }} /><span className="am-cover-option-art"><ArcadeCoverArt cover={{ preset: preset.id }} /></span><span>{preset.label}</span></label>)}</div>
        <div className="studio-field"><label htmlFor="arcade-cover-upload">Unggah cover sendiri</label><input id="arcade-cover-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = '' }} /><p className="studio-help">PNG, JPG, atau WebP. Browser otomatis mengecilkan cover hingga maksimal 200 KB. Rasio yang disarankan 16:9.</p></div>
        {value?.image && <button type="button" className="studio-button" onClick={() => { onChange({ preset: value.preset }); setError('') }}>Gunakan ilustrasi bawaan</button>}
        {reading && <p role="status">Menyiapkan cover di browser…</p>}{error && <p className="studio-error" role="alert">{error}</p>}
      </div>
    </div>
  </fieldset>
}
