import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DIFFICULTIES, type Difficulty } from '../games/word-search/engine'
import { type ArcadeQuestionDraft } from './arcade-draft'
import { Icon } from '../ui/Icon'
import { ArcadeChoiceFields, ArcadeFillFields, ArcadeGroupFields, ArcadePairFields } from './ArcadeStructuredFields'
import { readAudioFile, SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'
import { ArcadeAudioPlayer } from '../games/arcade/ArcadeAudioPlayer'
import { WordSearchPreview } from './WordSearchPreview'
import { ArcadeSpeechEditor } from './ArcadeSpeechEditor'
import '../games/arcade/audio-quiz.css'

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
  const field = (key: string, label: string, children: ReactNode, help?: string) => <div className="studio-field"><label htmlFor={`arcade-${key}-${q.id}`}>{label}</label>{children}{help && <p className="studio-pack-meta">{help}</p>}</div>
  const input = (key: 'imageUrl' | 'imageAlt', label: string, maxLength: number) => field(key, label, <input id={`arcade-${key}-${q.id}`} required maxLength={maxLength} value={q[key]} onChange={(event) => update({ [key]: event.target.value })} />)
  const area = (key: 'words' | 'sentence' | 'distractors', label: string, help: string, required = true) => field(key, label, <textarea id={`arcade-${key}-${q.id}`} rows={4} maxLength={key === 'sentence' ? 800 : 2000} required={required} value={q[key]} onChange={(event) => update({ [key]: event.target.value })} />, help)
  const imageFile = (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 750_000) { setImageError('Pilih PNG, JPG, atau WebP, maksimal 750 KB untuk draf browser.'); return }
    const reader = new FileReader()
    onAudioBusy?.(true)
    reader.onload = () => { if (alive.current) { update({ imageUrl: String(reader.result) }); setImageError(''); onAudioBusy?.(false) } }
    reader.onerror = () => { if (alive.current) { setImageError('Gambar belum dapat dibaca. Pilih kembali berkasnya.'); onAudioBusy?.(false) } }
    reader.readAsDataURL(file)
  }
  return <>
    {['multiple-choice', 'image-quiz', 'audio-quiz', 'true-false'].includes(q.type) && <div className="studio-field arcade-prompt-field"><label htmlFor={'arcade-prompt-' + q.id}>{q.type === 'true-false' ? `Pernyataan soal ${n}` : `Pertanyaan soal ${n}`}</label><textarea id={'arcade-prompt-' + q.id} rows={2} maxLength={500} required placeholder="Tulis pertanyaanmu di sini…" value={q.prompt} onChange={event => update({ prompt: event.target.value })} /><span>{q.prompt.length}/500</span></div>}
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
      {q.audioUrl !== SAMPLE_AUDIO_URL && <button type="button" className="studio-button" onClick={() => update({ audioUrl: SAMPLE_AUDIO_URL })}>Gunakan audio contoh</button>}
      <div className="aq-editor-preview"><ArcadeAudioPlayer source={q.audioUrl} label={`Pratinjau audio soal ${n}`} /></div>
      {audioError && <p className="studio-error" role="alert">{audioError}</p>}
    </>}
    {q.type === 'image-quiz' && <>
      {field('file', `Unggah gambar soal ${n}`, <input id={`arcade-file-${q.id}`} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => imageFile(event.target.files?.[0])} />, 'PNG, JPG, atau WebP hingga 750 KB; gambar ikut tersimpan pada draf browser.')}
      {!q.imageUrl.startsWith('data:') && input('imageUrl', `URL gambar soal ${n}`, 2000)}
      {q.imageUrl.startsWith('data:') && <button type="button" className="studio-button" onClick={() => update({ imageUrl: '' })}>Ganti dengan URL gambar</button>}
      {input('imageAlt', `Deskripsi gambar soal ${n}`, 160)}
      {imageError && <p className="studio-error" role="alert">{imageError}</p>}
      {q.imageUrl && <div className="arcade-image-stage"><img className="am-upload-preview" src={q.imageUrl} alt="Pratinjau gambar soal" /><p>Gambar akan diburamkan saat dimainkan sebagai Tebak Gambar.</p></div>}
    </>}
    {(q.type === 'multiple-choice' || q.type === 'image-quiz' || q.type === 'audio-quiz') && <ArcadeChoiceFields q={q} index={index} update={update} />}
    {q.type === 'true-false' && <>
      <div className="arcade-truth-grid" role="group" aria-label={`Tandai jawaban benar soal ${n}`}>{[true, false].map((truth, i) => <button type="button" key={String(truth)} className={`arcade-answer-card arcade-answer-${i}${q.truth === truth ? ' is-correct' : ''}`} aria-pressed={q.truth === truth} onClick={() => update({ truth })}><strong>{truth ? 'Benar' : 'Salah'}</strong><span className="arcade-answer-tick"><Icon name="check" /></span><small>{q.truth === truth ? 'Jawaban benar' : 'Jadikan jawaban benar'}</small></button>)}</div>
      {field('truth', `Kunci Benar atau Salah soal ${n}`, <select id={`arcade-truth-${q.id}`} value={String(q.truth)} onChange={(event) => update({ truth: event.target.value === 'true' })}><option value="true">Benar (True)</option><option value="false">Salah (False)</option></select>, 'Pemain memilih Benar atau Salah. Urutan kedua tombol tetap; bantuan 50:50 tidak digunakan.')}
    </>}
    {q.type === 'scramble' && area('sentence', `Kalimat benar soal ${n}`, 'Tulis kalimat dalam urutan yang benar, 2–24 potongan kata. Kata-katanya akan diacak saat dimainkan.')}
    {q.type === 'fill' && <><ArcadeFillFields q={q} index={index} update={update} />{area('distractors', `Kata pengecoh soal ${n}`, 'Opsional, maksimal 12 kata. Pisahkan dengan koma atau baris baru.', false)}</>}
    {q.type === 'grouping' && <ArcadeGroupFields q={q} index={index} update={update} />}
  </>
}
