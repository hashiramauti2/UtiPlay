import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DIFFICULTIES, type Difficulty } from '../games/word-search/engine'
import { type ArcadeQuestionDraft } from './arcade-draft'
import { Icon } from '../ui/Icon'
import { ArcadeChoiceFields, ArcadeFillFields, ArcadeGroupFields, ArcadePairFields } from './ArcadeStructuredFields'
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
  const field = (key: string, label: string, children: ReactNode, help?: string) => <div className="studio-field"><label htmlFor={`arcade-${key}-${q.id}`}>{label}</label>{children}{help && <p className="studio-pack-meta">{help}</p>}</div>
  const input = (key: 'imageUrl' | 'imageAlt', label: string, maxLength: number, required = true, help?: string) => field(key, label, <input id={`arcade-${key}-${q.id}`} required={required} maxLength={maxLength} value={q[key]} onChange={(event) => update({ [key]: event.target.value })} />, help)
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
    onAudioBusy?.(true); setImageError('')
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
      if (alive.current) onAudioBusy?.(false)
    }
  }
  const hasImage = q.imageUrl.trim() !== ''
  const previewSrc = resolveArcadeImageUrl(q.imageUrl.trim())
  return <>
    {['multiple-choice', 'image-quiz', 'audio-quiz', 'true-false'].includes(q.type) && <div className="studio-field arcade-prompt-field"><label htmlFor={'arcade-prompt-' + q.id}>{q.type === 'true-false' ? `Pernyataan soal ${n}` : `Pertanyaan soal ${n}`}</label><textarea id={'arcade-prompt-' + q.id} rows={2} maxLength={promptLimit} required placeholder="Tulis pertanyaanmu di sini…" value={q.prompt} onChange={event => update({ prompt: event.target.value })} /><span>{q.prompt.length}/{promptLimit}</span></div>}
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
    {(q.type === 'image-quiz' || supportsClearImage) && <>
      {field('file', supportsClearImage ? `Ilustrasi gambar soal ${n} (opsional)` : `Unggah gambar soal ${n}`, <input id={`arcade-file-${q.id}`} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void imageFile(file) }} />, supportsClearImage ? 'Opsional: PNG, JPG, atau WebP hingga 750 KB untuk tabel, grafik, atau ilustrasi. Gambar tampil jelas (tidak diburamkan).' : 'PNG, JPG, atau WebP hingga 750 KB.')}
      {!q.imageUrl.startsWith('data:') && !q.imageUrl.startsWith('/api/') && input('imageUrl', supportsClearImage ? `URL gambar soal ${n} (opsional)` : `URL gambar soal ${n}`, 2000, q.type === 'image-quiz')}
      {(q.imageUrl.startsWith('data:') || q.imageUrl.startsWith('/api/')) && <button type="button" className="studio-button" onClick={() => update({ imageUrl: '', ...(supportsClearImage ? { imageAlt: '' } : {}) })}>{supportsClearImage ? 'Hapus gambar' : 'Ganti dengan URL gambar'}</button>}
      {(q.type === 'image-quiz' || hasImage) && input('imageAlt', `Deskripsi gambar soal ${n}`, imageDescriptionLimit, true, 'Digunakan oleh pembaca layar. Saat unggah file, deskripsi diisi dari nama file dan bisa diedit.')}
      {imageError && <p className="studio-error" role="alert">{imageError}</p>}
      {hasImage && <div className="arcade-image-stage"><img className="am-upload-preview" src={previewSrc} alt={q.imageAlt || 'Pratinjau gambar soal'} /><p>{q.type === 'image-quiz' ? 'Gambar akan diburamkan saat dimainkan sebagai Tebak Gambar.' : 'Gambar tampil jelas (tidak diburamkan) saat soal dimainkan.'}</p></div>}
    </>}
    {(q.type === 'multiple-choice' || q.type === 'image-quiz' || q.type === 'audio-quiz') && <ArcadeChoiceFields q={q} index={index} update={update} />}
    {q.type === 'true-false' && <>
      <div className="arcade-truth-grid" role="group" aria-label={`Tandai jawaban benar soal ${n}`}>{[true, false].map((truth, i) => <button type="button" key={String(truth)} className={`arcade-answer-card arcade-answer-${i}${q.truth === truth ? ' is-correct' : ''}`} aria-pressed={q.truth === truth} onClick={() => update({ truth })}><strong>{truth ? 'Benar' : 'Salah'}</strong><span className="arcade-answer-tick"><Icon name="check" /></span><small>{q.truth === truth ? 'Jawaban benar' : 'Jadikan jawaban benar'}</small></button>)}</div>
      <p className="studio-help">{q.truth === null ? 'Pilih kartu Benar atau Salah untuk menentukan kunci jawaban.' : 'Kartu yang dicentang adalah kunci jawaban.'}</p>
    </>}
    {q.type === 'scramble' && area('sentence', `Kalimat benar soal ${n}`, 'Tulis kalimat dalam urutan yang benar, 2–24 potongan kata. Kata-katanya akan diacak saat dimainkan.')}
    {q.type === 'fill' && <><ArcadeFillFields q={q} index={index} update={update} />{area('distractors', `Kata pengecoh soal ${n}`, 'Opsional, maksimal 12 kata. Pisahkan dengan koma atau baris baru.', false)}</>}
    {q.type === 'grouping' && <ArcadeGroupFields q={q} index={index} update={update} />}
  </>
}
