export type AssessmentPreviewAttempt = { correct: number; total: number; score: number }

export function previewAverage(attempts: AssessmentPreviewAttempt[]): number | null {
  const total = attempts.reduce((sum, attempt) => sum + attempt.total, 0)
  if (total === 0) return null
  const correct = attempts.reduce((sum, attempt) => sum + attempt.correct, 0)
  return Math.round((1000 * correct) / total) / 10
}
