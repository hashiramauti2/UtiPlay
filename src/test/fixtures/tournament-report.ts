import type { TournamentHostReport, TournamentResults } from '../../services/tournament-api'

export function sampleTournamentReport(): TournamentHostReport {
  const questions: TournamentResults['questions'] = [
    { id: 'q-1', type: 'multiple-choice', prompt: 'Ibu kota Provinsi Gorontalo?', options: ['Manado', 'Gorontalo', 'Palu', 'Limboto'], answer: 0, seconds: 20, topic: 'Geografi', difficulty: 'easy', round: 1, kind: 'main', correction: { answer: 1, void: false, reason: 'Kunci diperbaiki guru' } },
    { id: 'q-2', type: 'true-false', prompt: 'Dua ditambah tiga sama dengan lima.', options: ['Benar', 'Salah'], answer: 0, seconds: 20, topic: 'Matematika', difficulty: 'easy', round: 1, kind: 'main' },
    { id: 'q-3', type: 'multiple-choice', prompt: 'Soal ini dibatalkan.', options: ['Satu', 'Dua'], answer: 0, seconds: 20, topic: '', difficulty: 'easy', round: 1, kind: 'main', correction: { void: true, answer: 0, reason: 'Pertanyaan ambigu' } },
    { id: 'q-4', type: 'multiple-choice', prompt: 'Pertanyaan pemecah seri.', options: ['Satu', 'Dua'], answer: 1, seconds: 20, topic: '', difficulty: 'hard', round: 2, kind: 'tie' },
  ]
  const answer = (choice: number, kind = 'main') => ({ choice, kind, round: kind === 'tie' ? 2 : 1, received_at: Date.parse('2026-10-30T15:20:00Z') })
  return {
    role: 'host', result_state: 'provisional', result_revision: 3,
    event: { id: 'report-room', title: 'COC · Sesi 1', status: 'finished', created_at: '2026-10-30T14:00:00Z', bank: { id: 'bank-report', title: 'Bank SOAL COC', version: 1 } },
    questions,
    records: [
      { id: 'revoked', name: 'Akses dicabut', class_name: 'IX C', rank: null, score: 900, tie_score: 0, correct: 2, wrong: 0, blank: 0, void: 1, revoked: true, answers: { 'q-1': answer(1), 'q-2': answer(0) }, round_scores: { '1': 900 } },
      { id: 'b', name: 'Fajar', class_name: 'VIII B', rank: 2, score: 200, tie_score: 0, correct: 2, wrong: 0, blank: 0, void: 1, revoked: false, answers: { 'q-1': answer(1), 'q-2': answer(0), 'q-4': answer(0, 'tie') }, round_scores: { '1': 200, '2': 0 } },
      { id: 'a', name: 'Nadia', class_name: 'VIII A', rank: 1, score: 200, tie_score: 100, correct: 2, wrong: 0, blank: 0, void: 1, revoked: false, answers: { 'q-1': answer(1), 'q-2': answer(0), 'q-3': answer(1), 'q-4': answer(1, 'tie') }, round_scores: { '1': 200, '2': 100 } },
      { id: 'c', name: 'Dimas', class_name: 'IX A', rank: 3, score: 100, tie_score: 0, correct: 1, wrong: 1, blank: 0, void: 1, revoked: false, answers: { 'q-1': answer(0), 'q-2': answer(0) }, round_scores: { '1': 100 } },
      { id: 'd', name: 'Wulan', class_name: 'IX E', rank: 4, score: 0, tie_score: 0, correct: 0, wrong: 0, blank: 2, void: 1, revoked: false, answers: {}, round_scores: {} },
    ],
  }
}
