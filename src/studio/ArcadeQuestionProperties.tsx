import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { ArcadeStageFields } from './ArcadeFlowFields'
import type { ArcadeDraft, ArcadeQuestionDraft } from './arcade-draft'

type Props = { q: ArcadeQuestionDraft; index: number; flow: ArcadeDraft['flow']; update: (value: Partial<ArcadeQuestionDraft>) => void }

export function ArcadeQuestionProperties({ q, index, flow, update }: Props) {
  const n = index + 1
  const timed = !flow || flow.mode === 'learn'
  return <>
    <div className="studio-field"><label htmlFor={'arcade-type-' + q.id}>Jenis permainan soal {n}</label><select id={'arcade-type-' + q.id} value={q.type} onChange={event => {
      const type = event.target.value as QuestionType
      update({ type, ...(type === 'audio-quiz' && ['Manakah bahasa Inggris dari buku?', 'Logo aplikasi apakah ini?', 'Bumi mengelilingi Matahari.'].includes(q.prompt) ? { prompt: 'Berapa bunyi yang kamu dengar?', options: 'Dua\nTiga\nEmpat\nLima', answer: 1 } : {}), ...(type === 'true-false' && ['Manakah bahasa Inggris dari buku?', 'Logo aplikasi apakah ini?'].includes(q.prompt) ? { prompt: 'Bumi mengelilingi Matahari.' } : {}), ...(type === 'fill' && !q.sentence.includes('*') ? { sentence: 'I *go* to *school* every day.' } : {}), ...(type === 'scramble' ? { sentence: q.sentence.replace(/\*/g, '') } : {}), ...(type === 'image-quiz' && q.prompt === 'Manakah bahasa Inggris dari buku?' ? { prompt: 'Logo aplikasi apakah ini?', options: 'UtiPlay\nUtiClass\nKalkulator\nKamera', answer: 0 } : {}) })
    }}>{(Object.entries(QUESTION_LABELS) as [QuestionType, string][]).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></div>
    <div className="studio-field"><label htmlFor={'arcade-title-' + q.id}>Judul soal {n}</label><input id={'arcade-title-' + q.id} required maxLength={100} value={q.title} onChange={event => update({ title: event.target.value })} /></div>
    {timed ? <div className="studio-field"><label htmlFor={'arcade-time-' + q.id}>Waktu awal soal {n} (detik)</label><input id={'arcade-time-' + q.id} type="number" min={10} max={300} step={1} required value={Number.isNaN(q.seconds) ? '' : q.seconds} onChange={event => update({ seconds: event.target.valueAsNumber })} /><small>10–300 detik per soal.</small></div> : <p className="arcade-timing-note">{flow.mode === 'sprint' ? `Sprint memakai satu timer ${flow.seconds} detik untuk seluruh paket.` : 'Waktu mengikuti babak tempat soal ini dimainkan.'} Atur alurnya di Informasi game.</p>}
    {flow?.mode === 'staged' && <ArcadeStageFields q={q} index={index} seconds={flow.seconds} update={update} />}
    <div className="studio-field arcade-question-explanation"><label htmlFor={'explanation-' + q.id}>Pembahasan soal {n} (opsional)</label><textarea id={'explanation-' + q.id} rows={4} maxLength={1000} value={q.explanation ?? ''} onChange={event => update({ explanation: event.target.value })} /><small>Belajar: tampil setelah soal. Sprint dan Per Babak: tampil di akhir putaran.</small></div>
  </>
}
