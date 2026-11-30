import type { TournamentHostReport } from '../services/tournament-api'
import { createWorkbook, dateCell, percentCell, type WorkbookSheet } from './report-workbook'
import { reportAnswer, reportDate, reportStatus, tournamentReportModel } from './tournament-report-model'

export function createTournamentWorkbook(report: TournamentHostReport, exportedAt = new Date()): Uint8Array {
  const model = tournamentReportModel(report)
  const final = report.result_state === 'final' ? 'Final' : 'Sementara'
  const subtitle = `${final} · Revisi ${report.result_revision} · Diekspor ${reportDate(exportedAt.toISOString())}`
  const sheets: WorkbookSheet[] = [
    { name: 'Ringkasan', headers: ['Keterangan', 'Hasil'], widths: [32, 100], filter: false, rows: [
      ['Permainan', report.event.title], ['Bank soal', report.event.bank.title], ['Versi bank', report.event.bank.version], ['ID sesi', report.event.id],
      ['Status permainan', reportStatus[report.event.status] ?? report.event.status], ['Status hasil', final], ['Revisi hasil', report.result_revision],
      ['Permainan dibuat (WITA)', dateCell(report.event.created_at)], ['Waktu ekspor (WITA)', dateCell(exportedAt.getTime())],
      ['Peserta dalam peringkat', model.ranked.length], ['Peserta dikeluarkan', model.participants.length - model.ranked.length],
      ['Soal utama dibuka', model.mainQuestions], ['Soal utama sah', model.validQuestions], ['Soal seri dibuka', model.questions.length - model.mainQuestions],
      ['Benar / salah / kosong', `${model.correct} / ${model.wrong} / ${model.blank}`], ['Akurasi kelas', percentCell(model.accuracy)], ['Rata-rata poin utama', model.averageScore],
      ['Aturan peringkat', 'Poin utama, lalu poin pemecah seri. Skor yang sama tetap memiliki peringkat yang sama. Peringkat mengikuti hasil server.'],
      ['Aturan poin', 'Jawaban benar: 100 poin. Soal dibatalkan: 0 poin. Poin utama dan poin pemecah seri dicatat terpisah.'],
      ['Akurasi kelas', 'Benar dibagi benar + salah + kosong pada soal utama sah. Peserta dikeluarkan dan soal seri tidak masuk akurasi kelas.'],
      ['Akurasi per soal', 'Persentase benar dari jawaban yang masuk; kosong dicatat terpisah. — pada soal seri berarti tidak ada jawaban tercatat, bukan bukti peserta mengikuti babak tersebut.'],
      ['Cakupan ekspor', 'Semua peserta yang diterima dan semua soal yang pernah dibuka, termasuk peserta dikeluarkan serta koreksi. Filter pencarian halaman tidak mengurangi isi Excel.'],
      ['Hasil sementara', final === 'Final' ? 'Hasil telah disahkan pada revisi ini. Amandemen berikutnya dapat menghasilkan revisi baru.' : 'Hasil belum disahkan; koreksi atau pemecah seri dapat mengubah peringkat dan poin.'],
    ] },
    { name: 'Peringkat', headers: ['Peringkat', 'Nama peserta', 'Kelas', 'Total poin utama', 'Poin seri', 'Benar', 'Salah', 'Kosong', 'Soal dibatalkan', 'Akurasi utama', 'Status peserta'], widths: [12, 28, 20, 18, 14, 12, 12, 12, 18, 18, 20], freezeColumns: 3, rows: model.participants.map(participant => {
      const total = (participant.correct ?? 0) + (participant.wrong ?? 0) + (participant.blank ?? 0)
      return [participant.revoked ? null : participant.rank ?? null, participant.name, participant.class_name, participant.score, participant.tie_score, participant.correct ?? 0, participant.wrong ?? 0, participant.blank ?? 0, participant.void ?? 0, percentCell(total ? (participant.correct ?? 0) / total : null), participant.revoked ? 'Dikeluarkan' : 'Aktif']
    }) },
    { name: 'Soal', headers: ['Nomor', 'ID soal', 'Babak', 'Jenis babak', 'Pertanyaan', 'Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D', 'Kunci saat ini', 'Jawaban masuk', 'Benar', 'Salah', 'Kosong', 'Akurasi jawaban masuk', 'Status soal', 'Alasan koreksi', 'Pembahasan'], widths: [10, 24, 10, 20, 90, 45, 45, 45, 45, 45, 18, 12, 12, 12, 22, 20, 55, 75], freezeColumns: 2, rows: model.questions.map(({ question, number, correct, wrong, answered, blank, accuracy }) => [number, question.id, question.round ?? null, question.kind === 'tie' ? 'Pemecah seri' : 'Utama', question.prompt, ...Array.from({ length: 4 }, (_, index) => question.options[index] ?? ''), `${'ABCD'[question.correction?.answer ?? question.answer]}. ${question.options[question.correction?.answer ?? question.answer]}`, answered, correct, wrong, blank, percentCell(accuracy), question.correction?.void ? 'Dibatalkan' : question.correction ? 'Kunci dikoreksi' : 'Sah', question.correction?.reason ?? '', question.explanation ?? '']) },
    { name: 'Jawaban per Soal', headers: ['Peringkat', 'Nama peserta', 'Kelas', 'Status peserta', 'Nomor soal', 'Babak', 'Jenis babak', 'Pertanyaan', 'Jawaban peserta', 'Kunci saat ini', 'Hasil', 'Poin utama', 'Poin seri', 'Jawaban diterima'], widths: [12, 28, 20, 20, 14, 10, 20, 90, 55, 55, 20, 14, 14, 30], freezeColumns: 3, rows: model.participants.flatMap(participant => model.questions.map(({ question, number }) => {
      const answer = reportAnswer(participant, question)
      return [participant.revoked ? null : participant.rank ?? null, participant.name, participant.class_name, participant.revoked ? 'Dikeluarkan' : 'Aktif', number, question.round ?? null, question.kind === 'tie' ? 'Pemecah seri' : 'Utama', question.prompt, answer.chosen, answer.key, answer.status, answer.mainPoints, answer.tiePoints, answer.receivedAt === null ? '' : dateCell(answer.receivedAt)]
    })) },
  ]
  return createWorkbook(sheets, report.event.title, subtitle)
}
