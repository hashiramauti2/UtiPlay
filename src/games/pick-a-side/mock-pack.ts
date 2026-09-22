import type { PickASideQuestion } from './types'

export const pickASidePracticeQuestion: PickASideQuestion = {
  id: 'practice',
  prompt: 'Untuk latihan, pilih jawaban A.',
  optionA: 'A — sisi kiri layar',
  optionB: 'B — sisi kanan layar',
  correctOption: 'A',
  explanation: 'Bagus! Ikuti huruf pada layar, bukan arah tangan guru.',
}

export const pickASideMockPack: readonly PickASideQuestion[] = [
  {
    id: 'ps-001',
    prompt: 'Choose the correct sentence.',
    optionA: 'She goes to school every day.',
    optionB: 'She go to school every day.',
    correctOption: 'A',
    explanation: 'A singular subject uses “goes”.',
  },
  {
    id: 'ps-002',
    prompt: 'Past form of “go” is …',
    optionA: 'goed',
    optionB: 'went',
    correctOption: 'B',
    explanation: '“Went” is the irregular past form of “go”.',
  },
  {
    id: 'ps-003',
    prompt: 'Choose the correct sentence.',
    optionA: 'They was happy yesterday.',
    optionB: 'They were happy yesterday.',
    correctOption: 'B',
    explanation: 'The subject “they” uses “were”.',
  },
  {
    id: 'ps-004',
    prompt: 'Comparative form of “good” is …',
    optionA: 'better',
    optionB: 'gooder',
    correctOption: 'A',
    explanation: '“Better” is the irregular comparative form.',
  },
  {
    id: 'ps-005',
    prompt: '“You should see a doctor” expresses …',
    optionA: 'advice',
    optionB: 'prohibition',
    correctOption: 'A',
    explanation: '“Should” is commonly used to give advice.',
  },
] as const

