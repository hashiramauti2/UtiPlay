import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { DIFFICULTIES, type Difficulty } from '../games/word-search/engine'
import { type ArcadeQuestionDraft } from './arcade-draft'
import { Icon } from '../ui/Icon'
import { ArcadeChoiceFields, ArcadeFillFields, ArcadeGroupFields, ArcadeHotspotFields, ArcadeOrderingFields, ArcadePairFields } from './ArcadeStructuredFields'
import { readAudioFile, SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'
import { MAX_IMAGE_BYTES, resolveArcadeImageUrl } from '../games/arcade/image-source'
import { ArcadeAudioPlayer } from '../games/arcade/ArcadeAudioPlayer'
import { arcadeApi } from '../services/arcade-api'
import { PlayApiError } from '../services/play-api'
import { WordSearchPreview } from './WordSearchPreview'
import { ArcadeSpeechEditor } from './ArcadeSpeechEditor'
import '../games/arcade/audio-quiz.css'

const imageDescriptionLimit = 160

export function ArcadeQuestionFields({ q, index, update, timed = true, onAudioBusy }: { q: ArcadeQuestionDraft; index: number; update: (value: Partial<ArcadeQuestionDraft>) => void; timed?: boolean; onAudioBusy?: (busy: boolean) => void }) {
  const [showImageFields, setShowImageFields] = useState(false)
  const [dragDepth, setDragDepth] = useState(0)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [imageError, setImageError] = useState('')
  const [audioError, setAudioError] = useState('')
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const uploadAudio = async (file?: File) => {
    if (!file) return
    onAudioBusy?.(true); setAudioError('')
    try { const source = await readAudioFile(file); if (alive.current) update({ audioUrl: source }) }
    catch (problem) { if (alive.current) setAudioError(problem instanceof Error ? problem.message : 'Audio belum dapat dibaca.') }
    finally { if (alive.current) onAudioBusy?.(false) }
  }
  const n = index + 1
  const promptLimit = q.type === 'image-quiz' || q.type === 'audio-quiz' ? 240 : 500
  const supportsClearImage = q.type === 'multiple-choice' || q.type === 'true-false'
  const imageRequired = q.type === 'image-quiz' || q.type === 'hotspot'
  const usesImage = imageRequired || supportsClearImage
  const field = (key: string, label: string, children: ReactNode, help?: string) => <div className="studio-field"><label htmlFor={`arcade-${key}-${q.id}`}>{label}</label>{children}{help && <p className="studio-pack-meta">{help}</p>}</div>
  const input = (key: 'imageUrl' | 'imageAlt', label: string, maxLength: number, required = true, help?: string, placeholder?: string) => field(key, label, <input id={`arcade-${key}-${q.id}`} required={required} maxLength={maxLength} placeholder={placeholder} value={q[key]} onChange={(event) => {
    if (key === 'imageUrl') setShowImageFields(true)
    update({ [key]: event.target.value })
  }} />, help)
  const area = (key: 'words' | 'sentence' | 'distractors', label: string, help: string, required = true) => field(key, label, <textarea id={`arcade-${key}-${q.id}`} rows={4} maxLength={key === 'sentence' ? 800 : 2000} required={required} value={q[key]} onChange={(event) => update({ [key]: event.target.value })} />, help)
  const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Gambar belum dapat dibaca. Pilih kembali berkasnya.'))
    reader.readAsDataURL(file)
  })
  const imageFile = async (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_IMAGE_BYTES) { setImageError('Pilih PNG, JPG, atau WebP, maksimal 750 KB.'); return }
    const imageAlt = file.name.replace(/\.(png|jpe?g|webp)$/i, '').replace(/[_\s-]+/g, ' ').trim()
      .slice(0, imageDescriptionLimit).replace(/[\uD800-\uDBFF]$/u, '').trimEnd() || 'Ilustrasi soal'
    onAudioBusy?.(true); setUploadingImage(true); setImageError('')
    try {
      let imageUrl: string
      try {
        imageUrl = (await arcadeApi.uploadImage(file)).imageUrl
      } catch (problem) {
        if (problem instanceof PlayApiError && (problem.status === 413 || problem.status === 422)) throw problem
        imageUrl = await readDataUrl(file)
      }
      if (alive.current) update({ imageUrl, imageAlt })
    } catch (problem) {
      if (alive.current) setImageError(problem instanceof Error ? problem.message : 'Gambar belum dapat diunggah.')
    } finally {
      if (alive.current) { setUploadingImage(false); onAudioBusy?.(false) }
    }
  }
  const hasImage = q.imageUrl.trim() !== ''
  const isUploadedImage = q.imageUrl.startsWith('data:') || q.imageUrl.startsWith('/api/')
  const imageFieldsOpen = !supportsClearImage || hasImage || showImageFields
  const imagePanelId = `arcade-image-fields-${q.id}`
  const fileId = `arcade-file-${q.id}`
  const isDragging = dragDepth > 0
  const dragProps = {
    onDragEnter: (event: DragEvent<HTMLElement>) => {
      event.preventDefault(); event.stopPropagation()
      const types = Array.from(event.dataTransfer?.types ?? [])
      if (types.length === 0 || types.includes('Files')) setDragDepth((depth) => depth + 1)
    },
    onDragOver: (event: DragEvent<HTMLElement>) => {
      event.preventDefault(); event.stopPropagation()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      event.preventDefault(); event.stopPropagation()
      setDragDepth((depth) => Math.max(0, depth - 1))
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault(); event.stopPropagation()
      setDragDepth(0)
      setShowImageFields(true)
      const file = event.dataTransfer.files?.[0]
      void imageFile(file)
    },
  }
  const previewSrc = resolveArcadeImageUrl(q.imageUrl.trim())
  const imageDescription = (imageRequired || hasImage) && input('imageAlt', `Deskripsi gambar soal ${n}`, imageDescriptionLimit, true, 'Teks pembaca layar · otomatis terisi saat unggah file.', 'Contoh: Grafik batang penjualan bulan Mei')
  return <>
    {['multiple-choice', 'image-quiz', 'audio-quiz', 'true-false', 'ordering', 'hotspot'].includes(q.type) && <div className="studio-field arcade-prompt-field"><label htmlFor={'arcade-prompt-' + q.id}>{q.type === 'true-false' ? `Pernyataan soal ${n}` : `Pertanyaan soal ${n}`}</label><textarea id={'arcade-prompt-' + q.id} rows={2} maxLength={promptLimit} required placeholder="Tulis pertanyaanmu di sini…" value={q.prompt} onChange={event => update({ prompt: event.target.value })} /><span>{q.prompt.length}/{promptLimit}</span></div>}
    {q.type === 'word-search' && <>
      {field('difficulty', `Tingkat soal ${n}`, <select id={`arcade-difficulty-${q.id}`} value={q.difficulty} onChange={(event) => update({ difficulty: event.target.value as Difficulty })}>{(Object.keys(DIFFICULTIES) as Difficulty[]).map((level) => <option key={level} value={level}>{DIFFICULTIES[level].label} · {DIFFICULTIES[level].size} × {DIFFICULTIES[level].size}</option>)}</select>)}
      {area('words', `Daftar kata soal ${n}`, `3–${DIFFICULTIES[q.difficulty].size} kata, masing-masing 2–${DIFFICULTIES[q.difficulty].size} huruf A–Z. Pisahkan dengan baris baru atau koma. ${timed ? 'Setiap kata memberi +10 detik.' : 'Bonus waktu mengikuti pengaturan alur permainan.'}`)}
      <WordSearchPreview words={q.words} difficulty={q.difficulty} />
    </>}
    {(q.type === 'memory' || q.type === 'matching') && <><ArcadePairFields q={q} index={index} update={update} /><p className="studio-help">{timed ? `${q.type === 'memory' ? '+5' : '+3'} detik per pasangan benar.` : 'Bonus waktu mengikuti pengaturan alur permainan.'}</p></>}
    {q.type === 'audio-quiz' && <>
      <ArcadeSpeechEditor q={q} index={index} update={update} onBusy={onAudioBusy} />
      {field('audio', `Unggah audio soal ${n}`, <input id={`arcade-audio-${q.id}`} type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.wav,.ogg,.m4a" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void uploadAudio(file) }} />, 'MP3, WAV, OGG, atau M4A maksimal 750 KB. Gunakan rekaman singkat; total paket maksimal 5 MB.')}
      {q.audioUrl === SAMPLE_AUDIO_URL && <p className="studio-pack-meta">Audio contoh: tiga nada pendek. Unggah rekamanmu untuk menggantinya.</p>}
      {q.audioUrl && <button type="button" className="studio-button" onClick={() => update({ audioUrl: '' })}>Hapus audio</button>}
      {q.audioUrl && <div className="aq-editor-preview"><ArcadeAudioPlayer source={q.audioUrl} label={`Pratinjau audio soal ${n}`} /></div>}
      {audioError && <p className="studio-error" role="alert">{audioError}</p>}
    </>}
    {usesImage && <div className="arcade-image-editor">
      {supportsClearImage && !hasImage && !imageFieldsOpen && <div className={`arcade-image-trigger-bar${isDragging ? ' is-dragging' : ''}`} {...dragProps}>
        <div className="arcade-image-trigger-copy">
          <span className="arcade-image-badge" aria-hidden="true"><Icon name="image" /></span>
          <div>
            <strong>{isDragging ? 'Lepaskan gambar di sini' : 'Ilustrasi soal (opsional)'}</strong>
            <span>Seret &amp; lepas file ke sini, atau tambahkan gambar lewat file &amp; URL</span>
          </div>
        </div>
        <button type="button" className="studio-button arcade-image-toggle" aria-expanded={false} aria-controls={imagePanelId} onClick={() => { setShowImageFields(true); setImageError('') }}>
          <Icon name="plus" />Tambahkan gambar
        </button>
      </div>}
      <div id={imagePanelId} className="arcade-image-fields" hidden={!imageFieldsOpen}>
        {imageFieldsOpen && <>
          <div className="arcade-image-header">
            <div className="arcade-image-header-title">
              <span className="arcade-image-badge" aria-hidden="true"><Icon name="image" /></span>
              <div>
                <h4>{q.type === 'image-quiz' ? 'Gambar tebak gambar' : q.type === 'hotspot' ? 'Gambar diagram' : 'Ilustrasi soal'}</h4>
                <p>{q.type === 'image-quiz' ? 'Gambar akan diburamkan saat siswa bermain.' : q.type === 'hotspot' ? 'Wajib · ketuk gambar di editor titik untuk menandai posisi label.' : 'Opsional · tampil jelas bersama soal saat dimainkan.'}</p>
              </div>
            </div>
            <div className="arcade-image-header-actions">
              <span className={`arcade-image-pill${imageRequired ? ' is-required' : ''}`}>{imageRequired ? 'Wajib' : 'Opsional'}</span>
              {supportsClearImage && !hasImage && <button type="button" className="studio-button arcade-image-toggle" aria-expanded={true} aria-controls={imagePanelId} onClick={() => { setShowImageFields(false); setImageError('') }}>
                <Icon name="close" />Tutup opsi gambar
              </button>}
            </div>
          </div>
          {!hasImage ? <>
            <div className="arcade-image-source-grid">
              <div className="studio-field arcade-image-upload-field">
                <label htmlFor={fileId}>Unggah gambar soal {n}</label>
                <div className={`arcade-image-dropzone${isDragging ? ' is-dragging' : ''}${uploadingImage ? ' is-uploading' : ''}`} {...dragProps}>
                  <input id={fileId} className="arcade-image-file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void imageFile(file) }} />
                  <div className="arcade-image-dropzone-body" aria-hidden="true">
                    <span className="arcade-image-dropzone-icon"><Icon name="upload" /></span>
                    <strong>{uploadingImage ? 'Mengunggah gambar…' : isDragging ? 'Lepaskan gambar di sini' : 'Seret & lepas gambar ke sini'}</strong>
                    <span>atau klik untuk pilih file · PNG, JPG, WebP maks. 750 KB</span>
                  </div>
                </div>
              </div>
              <div className="studio-field arcade-image-url-field">
                <label htmlFor={`arcade-imageUrl-${q.id}`}>URL gambar soal {n}{!imageRequired ? ' (opsional)' : ''}</label>
                <div className="arcade-image-url-card">
                  <input id={`arcade-imageUrl-${q.id}`} required={imageRequired} maxLength={2000} placeholder="https://contoh.com/ilustrasi.webp" value={q.imageUrl} onChange={(event) => { setShowImageFields(true); update({ imageUrl: event.target.value }) }} />
                  <p className="studio-pack-meta">Atau tempel tautan gambar HTTPS langsung.</p>
                </div>
              </div>
            </div>
            {imageRequired && imageDescription}
          </> : <div className="arcade-image-stage-grid">
            <div className={`arcade-image-stage${isDragging ? ' is-dragging' : ''}`} {...dragProps}>
              <div className="arcade-image-frame">
                <img className="am-upload-preview" src={previewSrc} alt={q.imageAlt || 'Pratinjau gambar soal'} />
                <span className="arcade-image-source-tag">{isUploadedImage ? 'File terunggah' : 'Tautan URL'}</span>
              </div>
              <div className="arcade-image-replace-zone">
                <label htmlFor={fileId} className="arcade-editor-sr-only">Unggah gambar soal {n}</label>
                <input id={fileId} className="arcade-image-file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void imageFile(file) }} />
                <span className="arcade-image-replace-label" aria-hidden="true">
                  <Icon name="upload" />
                  <span>{uploadingImage ? 'Mengunggah…' : isDragging ? 'Lepaskan untuk mengganti' : 'Ganti atau seret gambar baru'}</span>
                </span>
              </div>
            </div>
            <div className="arcade-image-details">
              {!isUploadedImage && input('imageUrl', `URL gambar soal ${n}${!imageRequired ? ' (opsional)' : ''}`, 2000, imageRequired, undefined, 'https://contoh.com/ilustrasi.webp')}
              {imageDescription}
              <div className="arcade-image-actions">
                {q.type === 'image-quiz' && <p className="arcade-image-blur-note">Gambar akan diburamkan saat dimainkan.</p>}
                {q.type === 'hotspot' && <p className="arcade-image-blur-note">Tentukan titik label pada gambar di bawah.</p>}
                {(supportsClearImage || isUploadedImage) && <button type="button" className={`studio-button${supportsClearImage ? ' arcade-image-remove' : ''}`} onClick={() => {
                  setShowImageFields(false)
                  setImageError('')
                  update({ imageUrl: '', ...(supportsClearImage ? { imageAlt: '' } : {}) })
                }}>{supportsClearImage && <Icon name="close" />}{supportsClearImage ? 'Hapus gambar' : 'Ganti dengan URL gambar'}</button>}
              </div>
            </div>
          </div>}
          {imageError && <p className="studio-error" role="alert">{imageError}</p>}
        </>}
      </div>
    </div>}
    {(q.type === 'multiple-choice' || q.type === 'image-quiz' || q.type === 'audio-quiz') && <ArcadeChoiceFields q={q} index={index} update={update} />}
    {q.type === 'true-false' && <>
      <div className="arcade-truth-grid" role="group" aria-label={`Tandai jawaban benar soal ${n}`}>{[true, false].map((truth, i) => <button type="button" key={String(truth)} className={`arcade-answer-card arcade-answer-${i}${q.truth === truth ? ' is-correct' : ''}`} aria-pressed={q.truth === truth} onClick={() => update({ truth })}><strong>{truth ? 'Benar' : 'Salah'}</strong><span className="arcade-answer-tick"><Icon name="check" /></span><small>{q.truth === truth ? 'Jawaban benar' : 'Jadikan jawaban benar'}</small></button>)}</div>
      <p className="studio-help">{q.truth === null ? 'Pilih kartu Benar atau Salah untuk menentukan kunci jawaban.' : 'Kartu yang dicentang adalah kunci jawaban.'}</p>
    </>}
    {q.type === 'scramble' && area('sentence', `Kalimat benar soal ${n}`, 'Tulis kalimat dalam urutan yang benar, 2–24 potongan kata. Kata-katanya akan diacak saat dimainkan.')}
    {q.type === 'fill' && <><ArcadeFillFields q={q} index={index} update={update} />{area('distractors', `Kata pengecoh soal ${n}`, 'Opsional, maksimal 12 kata. Pisahkan dengan koma atau baris baru.', false)}</>}
    {q.type === 'grouping' && <ArcadeGroupFields q={q} index={index} update={update} />}
    {q.type === 'ordering' && <ArcadeOrderingFields q={q} index={index} update={update} />}
    {q.type === 'hotspot' && <ArcadeHotspotFields q={q} index={index} update={update} />}
  </>
}
