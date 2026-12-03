import { useEffect, useRef, useState } from 'react'
import { ARCADE_COVERS, coverStyle, type ArcadeCover } from '../games/arcade/covers'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import './arcade-cover-editor.css'

export function ArcadeCoverEditor({ value, title, count, disabled, onChange, onBusy }: { value?: ArcadeCover; title: string; count: number; disabled: boolean; onChange: (value: ArcadeCover) => void; onBusy: (busy: boolean) => void }) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const cover = value ?? { preset: 'controller' }
  const reader = useRef<FileReader | null>(null)
  useEffect(() => () => { reader.current?.abort(); reader.current = null }, [])
  const upload = (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 750 * 1024) { setError('Pilih PNG, JPG, atau WebP maksimal 750 KB.'); return }
    reader.current?.abort()
    const current = new FileReader()
    reader.current = current
    setReading(true); onBusy(true); setError('')
    const finish = (message = '') => { if (reader.current !== current) return; setError(message); setReading(false); onBusy(false) }
    current.onerror = () => finish('Cover belum dapat dibaca. Coba pilih gambarnya kembali.')
    current.onload = () => {
      const image = new Image()
      image.onload = () => {
        if (reader.current !== current) return
        if (image.naturalWidth > 4096 || image.naturalHeight > 4096) { finish('Ukuran cover maksimal 4096 × 4096 piksel.'); return }
        onChange({ preset: value?.preset ?? 'controller', image: String(current.result) }); finish()
      }
      image.onerror = () => finish('Berkas ini bukan gambar yang dapat dibaca. Pilih PNG, JPG, atau WebP lain.')
      image.src = String(current.result)
    }
    current.readAsDataURL(file)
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
        <div className="studio-field"><label htmlFor="arcade-cover-upload">Unggah cover sendiri</label><input id="arcade-cover-upload" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { upload(event.target.files?.[0]); event.target.value = '' }} /><p className="studio-help">PNG, JPG, atau WebP · maksimal 750 KB dan 4096 × 4096 piksel. Rasio yang disarankan 16:9. Gambar tetap tampil utuh.</p></div>
        {value?.image && <button type="button" className="studio-button" onClick={() => onChange({ preset: value.preset })}>Gunakan ilustrasi bawaan</button>}
        {reading && <p role="status">Menyiapkan cover…</p>}{error && <p className="studio-error" role="alert">{error}</p>}
      </div>
    </div>
  </fieldset>
}
