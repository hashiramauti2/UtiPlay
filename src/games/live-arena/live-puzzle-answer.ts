import type { LivePuzzleAnswer } from '../../services/live-api'

/** Ringkasan jawaban benar puzzle untuk dialog pembahasan dan rekap. */
export function livePuzzleAnswerText(answer: LivePuzzleAnswer | undefined): string {
  if (!answer) return ''
  if ('pairs' in answer) return answer.pairs.map(pair => `${pair.left} → ${pair.right}`).join('; ')
  if ('words' in answer) return answer.words.join(', ')
  if ('groups' in answer) return answer.groups.map(group => `${group.title}: ${group.items.join(', ')}`).join('; ')
  if ('labels' in answer) return answer.labels.map(spot => `Titik ${spot.point}: ${spot.label}`).join('; ')
  return answer.items.join(' → ')
}

/** Apakah soal live dikirim sebagai satu jawaban utuh (puzzle) atau satu pilihan. */
export function isLivePuzzleType(type: string | undefined): boolean {
  return type === 'matching' || type === 'scramble' || type === 'fill' || type === 'grouping' || type === 'ordering' || type === 'hotspot' || type === 'memory' || type === 'word-search'
}