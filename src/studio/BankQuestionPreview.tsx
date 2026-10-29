import { useState } from 'react'
import { TournamentQuestion } from '../games/live-arena/TournamentQuestion'
import type { BankQuestion, TournamentSnapshot } from '../services/tournament-api'
import { normalizeBankQuestion } from './question-bank-import'

export function BankQuestionPreview({ question, index, count }: { question: BankQuestion; index: number; count: number }) {
  const [mode, setMode] = useState('projector')
  const [choice, setChoice] = useState<number | null>(null)
  const q = normalizeBankQuestion(question)
  const snapshot: TournamentSnapshot = {
    id: 'preview', pin: 'PRATINJAU', title: 'Pratinjau soal', role: mode === 'projector' ? 'projection' : 'participant', status: 'active', phase: 'answering',
    sequence: 1, control_sequence: 1, server_now: 0, deadline: null, remaining_ms: null, round: 1, index, count, kind: 'main',
    remaining_questions: count, reserve_count: 0, capacity: 1, questions_per_round: count, identity_mode: 'guest', result_state: 'provisional', result_revision: 1,
    joined_count: 1, expected_count: 1, ready_count: 1, answered_count: choice === null ? 0 : 1,
    question: { id: q.id, type: q.type, prompt: q.prompt || 'Pertanyaan belum diisi', options: q.options.map(value => value || 'Pilihan belum diisi'), seconds: q.seconds, topic: q.topic, difficulty: q.difficulty, image_url: q.image_id ? '/api/v1/utiplay/question-banks/assets/' + q.image_id : null, image_alt: q.image_alt },
    presentation: { display_mode: mode === 'controller' || mode === 'projector' ? 'projector' : 'devices', total_questions: count }, reveal: null, ranking: [], participants: [],
    me: mode === 'projector' ? null : { id: 'preview-student', name: 'Contoh peserta', class_name: 'Contoh kelas', ready: true, answered: choice !== null, choice, can_answer: true },
  }
  return <section className="qb-live-preview" aria-label="Pratinjau tampilan permainan">
    <label htmlFor="qb-preview-mode">Lihat sebagai</label><select id="qb-preview-mode" value={mode} onChange={e => { setMode(e.target.value); setChoice(null) }}><option value="projector">Layar proyektor</option><option value="phone">HP siswa · soal lengkap</option><option value="controller">HP siswa · tombol A–D untuk LCD</option></select>
    <p>Contoh tampilan saat menjawab. Waktu dibekukan; pilihan di sini tidak dikirim, tidak membuat sesi, dan tidak menghasilkan skor.</p>
    <div className={'qb-preview-screen ' + (mode === 'projector' ? 'qb-preview-projector' : 'qb-preview-phone') + (mode === 'controller' ? ' ts-controller' : '')}>
      <TournamentQuestion snapshot={snapshot} remaining={Math.max(10, q.seconds) * 1000} busy={false} connected answer={async value => { setChoice(value) }} />
    </div>
    {choice !== null && <button className="studio-button" onClick={() => setChoice(null)}>Coba pilihan lagi</button>}
  </section>
}
