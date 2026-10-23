import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DIFFICULTIES, type Difficulty } from '../games/word-search/engine'
import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { lines, type ArcadeQuestionDraft } from './arcade-draft'
import { readAudioFile, SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'
import { ArcadeAudioPlayer } from '../games/arcade/ArcadeAudioPlayer'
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
  const input = (key: 'title' | 'prompt' | 'imageUrl' | 'imageAlt', label: string, maxLength: number) => field(key, label, <input id={`arcade-${key}-${q.id}`} required maxLength={maxLength} value={q[key]} onChange={(event) => update({ [key]: event.target.value })} />)
  const area = (key: 'words' | 'pairs' | 'options' | 'sentence' | 'distractors' | 'groups', label: string, help: string, required = true) => field(key, label, <textarea id={`arcade-${key}-${q.id}`} rows={4} maxLength={2000} required={required} value={q[key]} onChange={(event) => { const value = event.target.value; update(key === 'options' ? { options: value, answer: Math.min(q.answer, Math.max(0, lines(value).length - 1)) } : { [key]: value }) }} />, help)
  const imageFile = (file?: File) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 750_000) { setImageError('Pilih PNG, JPG, atau WebP, maksimal 750 KB untuk draf browser.'); return }
    const reader = new FileReader()
    reader.onload = () => { update({ imageUrl: String(reader.result) }); setImageError('') }
    reader.onerror = () => setImageError('Gambar belum dapat dibaca. Pilih kembali berkasnya.')
    reader.readAsDataURL(file)
  }
  return <>
    {field('type', `Jenis permainan soal ${n}`, <select id={`arcade-type-${q.id}`} value={q.type} onChange={(event) => {
      const type = event.target.value as QuestionType
      update({ type, ...(type === 'audio-quiz' && ['Manakah bahasa Inggris dari buku?', 'Logo aplikasi apakah ini?', 'Bumi mengelilingi Matahari.'].includes(q.prompt) ? { prompt: 'Berapa bunyi yang kamu dengar?', options: 'Dua\nTiga\nEmpat\nLima', answer: 1 } : {}), ...(type === 'true-false' && ['Manakah bahasa Inggris dari buku?', 'Logo aplikasi apakah ini?'].includes(q.prompt) ? { prompt: 'Bumi mengelilingi Matahari.' } : {}), ...(type === 'fill' && !q.sentence.includes('*') ? { sentence: 'I *go* to *school* every day.' } : {}), ...(type === 'scramble' ? { sentence: q.sentence.replace(/\*/g, '') } : {}), ...(type === 'image-quiz' && q.prompt === 'Manakah bahasa Inggris dari buku?' ? { prompt: 'Logo aplikasi apakah ini?', options: 'UtiPlay\nUtiClass\nKalkulator\nKamera', answer: 0 } : {}) })
    }}>{(Object.entries(QUESTION_LABELS) as [QuestionType, string][]).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select>)}
    {input('title', `Judul soal ${n}`, 100)}
    {timed && field('time', `Waktu awal soal ${n} (detik)`, <input id={`arcade-time-${q.id}`} type="number" min={10} max={300} step={1} required value={Number.isNaN(q.seconds) ? '' : q.seconds} onChange={(event) => update({ seconds: event.target.valueAsNumber })} />)}
    {q.type === 'word-search' && <>
      {field('difficulty', `Tingkat soal ${n}`, <select id={`arcade-difficulty-${q.id}`} value={q.difficulty} onChange={(event) => update({ difficulty: event.target.value as Difficulty })}>{(Object.keys(DIFFICULTIES) as Difficulty[]).map((level) => <option key={level} value={level}>{DIFFICULTIES[level].label} · {DIFFICULTIES[level].size} × {DIFFICULTIES[level].size}</option>)}</select>)}
      {area('words', `Daftar kata soal ${n}`, `3–${DIFFICULTIES[q.difficulty].size} kata, masing-masing 2–${DIFFICULTIES[q.difficulty].size} huruf A–Z. Pisahkan dengan baris baru atau koma. Setiap kata memberi +10 detik.`)}
    </>}
    {(q.type === 'memory' || q.type === 'matching') && area('pairs', `Pasangan soal ${n}`, `Satu pasangan per baris, format Kiri | Kanan. Contoh: Cat | Kucing. Isi 2–8 pasangan berbeda. ${q.type === 'memory' ? '+5' : '+3'} detik per pasangan benar.`)}
    {(q.type === 'multiple-choice' || q.type === 'image-quiz' || q.type === 'audio-quiz') && <>
      {input('prompt', `Pertanyaan soal ${n}`, 500)}
      {area('options', `Pilihan jawaban soal ${n}`, 'Isi 2–4 pilihan berbeda, satu pilihan per baris. Urutan tampil di permainan diacak.')}
      {field('answer', `Kunci jawaban soal ${n}`, <select id={`arcade-answer-${q.id}`} value={q.answer} onChange={(event) => update({ answer: Number(event.target.value) })}>{lines(q.options).map((option, i) => <option key={i} value={i}>{String.fromCharCode(65 + i)}. {option}</option>)}</select>)}
    </>}
    {q.type === 'audio-quiz' && <>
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
      {q.imageUrl && <img className="am-upload-preview" src={q.imageUrl} alt="Pratinjau gambar soal" />}
    </>}
    {q.type === 'true-false' && <>
      {input('prompt', `Pernyataan soal ${n}`, 500)}
      {field('truth', `Kunci Benar atau Salah soal ${n}`, <select id={`arcade-truth-${q.id}`} value={String(q.truth)} onChange={(event) => update({ truth: event.target.value === 'true' })}><option value="true">Benar (True)</option><option value="false">Salah (False)</option></select>, 'Pemain memilih Benar atau Salah. Urutan kedua tombol tetap; bantuan 50:50 tidak digunakan.')}
    </>}
    {q.type === 'scramble' && area('sentence', `Kalimat benar soal ${n}`, 'Tulis kalimat dalam urutan yang benar, 2–24 potongan kata. Kata-katanya akan diacak saat dimainkan.')}
    {q.type === 'fill' && <>{area('sentence', `Kalimat rumpang soal ${n}`, 'Tandai 1–8 jawaban dengan bintang, misalnya I *go* to *school* every day. Pemain mengisi dari bank kata.')}{area('distractors', `Kata pengecoh soal ${n}`, 'Opsional, maksimal 12 kata. Pisahkan dengan koma atau baris baru.', false)}</>}
    {q.type === 'grouping' && area('groups', `Kategori dan item soal ${n}`, 'Satu kategori per baris: Hewan | Kucing, Anjing. Isi 2–4 kategori dan maksimal 24 item berbeda. Item dipindahkan ke kolom kategori saat bermain.')}
  </>
}
