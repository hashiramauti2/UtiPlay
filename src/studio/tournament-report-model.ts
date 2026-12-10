import type { TournamentHostReport, TournamentResults } from '../services/tournament-api'

export type ReportParticipant = TournamentResults['records'][number]
export type ReportQuestion = TournamentResults['questions'][number]
export const reportDate = (date: string) => new Date(date).toLocaleString('id-ID', { timeZone: 'Asia/Makassar', dateStyle: 'medium', timeStyle: 'short' }) + ' WITA'
export const reportStatus: Record<string, string> = { lobby: 'Lobby', active: 'Berlangsung', paused: 'Dijeda', finished: 'Selesai', expired: 'Berakhir', cancelled: 'Dibatalkan' }

export function reportAnswer(participant: ReportParticipant, question: ReportQuestion) {
  const response = participant.answers[question.id]
  const key = question.correction?.answer ?? question.answer
  const cancelled = question.correction?.void === true
  const status = cancelled ? 'Dibatalkan' : !response ? question.kind === 'tie' ? '—' : 'Kosong' : response.choice === key ? 'Benar' : 'Salah'
  const points = status === 'Benar' ? 100 : 0
  const choice = (index: number) => `${'ABCD'[index]}. ${question.options[index] ?? ''}`
  return { status, chosen: response ? choice(response.choice) : '—', key: choice(key), mainPoints: question.kind === 'tie' ? 0 : points, tiePoints: question.kind === 'tie' ? points : 0, receivedAt: response?.received_at ?? null }
}

export function tournamentReportModel(report: TournamentHostReport) {
  const participants = [...report.records].sort((a, b) => ((a.revoked ? null : a.rank) ?? Infinity) - ((b.revoked ? null : b.rank) ?? Infinity) || a.id.localeCompare(b.id))
  const ranked = participants.filter(participant => !participant.revoked && participant.rank != null)
  const mainQuestions = report.questions.filter(question => question.kind !== 'tie')
  const validQuestions = mainQuestions.filter(question => !question.correction?.void).length
  const correct = ranked.reduce((total, participant) => total + (participant.correct ?? 0), 0)
  const wrong = ranked.reduce((total, participant) => total + (participant.wrong ?? 0), 0)
  const blank = ranked.reduce((total, participant) => total + (participant.blank ?? 0), 0)
  const attempts = correct + wrong + blank
  const questions = report.questions.map((question, index) => {
    const answers = ranked.map(participant => reportAnswer(participant, question))
    const correct = answers.filter(answer => answer.status === 'Benar').length
    const wrong = answers.filter(answer => answer.status === 'Salah').length
    const answered = ranked.filter(participant => participant.answers[question.id] != null).length
    return { question, number: index + 1, correct, wrong, answered, blank: question.kind === 'tie' || question.correction?.void ? null : answers.filter(answer => answer.status === 'Kosong').length, accuracy: correct + wrong > 0 ? correct / (correct + wrong) : null }
  })
  return { participants, ranked, questions, mainQuestions: mainQuestions.length, validQuestions, correct, wrong, blank, accuracy: attempts > 0 ? correct / attempts : null, averageScore: ranked.length ? ranked.reduce((total, participant) => total + participant.score, 0) / ranked.length : 0 }
}
