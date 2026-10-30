import { describe, expect, it } from 'vitest'
import readExcelFile from 'read-excel-file/node'
import { strFromU8, unzipSync } from 'fflate'
import { sampleTournamentReport } from './fixtures/tournament-report'
import { reportAnswer, tournamentReportModel } from '../studio/tournament-report-model'
import { createTournamentWorkbook } from '../studio/tournament-report-excel'

describe('Tournament report and Excel export', () => {
  it('keeps server ranks, excludes revoked players from class metrics and separates tie questions', () => {
    const model = tournamentReportModel(sampleTournamentReport())
    expect(model.participants.map(participant => participant.name)).toEqual(['Nadia', 'Fajar', 'Dimas', 'Wulan', 'Akses dicabut'])
    expect(model).toMatchObject({ mainQuestions: 3, validQuestions: 2, correct: 5, wrong: 1, blank: 2, accuracy: 0.625, averageScore: 125 })
    expect(model.questions[0]).toMatchObject({ correct: 2, wrong: 1, blank: 1, accuracy: 2 / 3 })
    expect(model.questions[2]).toMatchObject({ correct: 0, wrong: 0, blank: null, accuracy: null })
    expect(model.questions[3]).toMatchObject({ correct: 1, wrong: 1, blank: null, answered: 2, accuracy: 0.5 })
  })

  it('uses corrected keys, keeps choice zero, assigns no cancelled points and does not invent missed tie answers', () => {
    const report = sampleTournamentReport(), model = tournamentReportModel(report)
    expect(reportAnswer(model.ranked[0], report.questions[0])).toMatchObject({ status: 'Benar', key: 'B. Gorontalo', mainPoints: 100, tiePoints: 0 })
    expect(reportAnswer(model.ranked[0], report.questions[2])).toMatchObject({ status: 'Dibatalkan', mainPoints: 0, tiePoints: 0 })
    expect(reportAnswer(model.ranked[0], report.questions[3])).toMatchObject({ status: 'Benar', mainPoints: 0, tiePoints: 100 })
    expect(reportAnswer(model.ranked[2], report.questions[0])).toMatchObject({ status: 'Salah', chosen: 'A. Manado' })
    expect(reportAnswer(model.ranked[3], report.questions[0]).status).toBe('Kosong')
    expect(reportAnswer(model.ranked[3], report.questions[3]).status).toBe('—')
  })

  it('roundtrips a real four-sheet workbook with numeric scores, canonical order and every participant/question pair', async () => {
    const report = sampleTournamentReport()
    const sheets = await readExcelFile(Buffer.from(createTournamentWorkbook(report, new Date('2026-10-30T16:00:00Z'))), { dateFormat: 'dd mmm yyyy hh:mm "WITA"' })
    expect(sheets.map(sheet => sheet.sheet)).toEqual(['Ringkasan', 'Peringkat', 'Soal', 'Jawaban per Soal'])
    const summary = sheets[0].data, ranking = sheets[1].data.slice(4), questions = sheets[2].data.slice(4), answers = sheets[3].data.slice(4)
    expect(summary.find(row => row[0] === 'Akurasi kelas')?.[1]).toBe(0.625)
    expect(ranking.map(row => row[1])).toEqual(['Nadia', 'Fajar', 'Dimas', 'Wulan', 'Akses dicabut'])
    expect(ranking[0].slice(0, 10)).toEqual([1, 'Nadia', 'VIII A', 200, 100, 2, 0, 0, 1, 1])
    expect(ranking[4][0]).toBeNull()
    expect(questions).toHaveLength(4)
    expect(questions[0][9]).toBe('B. Gorontalo')
    expect(answers).toHaveLength(20)
    expect(summary.find(row => row[0] === 'Permainan dibuat (WITA)')?.[1]).toEqual(new Date('2026-10-30T22:00:00Z'))
    // The reader truncates submillisecond rounding in Excel's floating point date serial.
    const receivedAt: unknown = answers[0][13]
    if (!(receivedAt instanceof Date)) throw new Error('Expected a typed Excel date.')
    expect(Math.abs(receivedAt.getTime() - Date.parse('2026-10-30T23:20:00Z'))).toBeLessThanOrEqual(1)
    expect(answers.find(row => row[1] === 'Nadia' && row[4] === 4)?.slice(10, 13)).toEqual(['Benar', 0, 100])
    expect(answers.find(row => row[1] === 'Wulan' && row[4] === 4)?.[10]).toBe('—')
  })

  it('stores formula-looking user text as literal strings and strips characters XML cannot represent', async () => {
    const report = sampleTournamentReport()
    report.records[2].name = '=1+1'
    report.questions[0].prompt = 'A & B < C' + String.fromCharCode(1)
    const bytes = createTournamentWorkbook(report)
    const sheets = await readExcelFile(Buffer.from(bytes))
    expect(sheets[1].data[4][1]).toBe('=1+1')
    expect(sheets[2].data[4][4]).toBe('A & B < C')
    for (const [name, content] of Object.entries(unzipSync(bytes))) if (name.startsWith('xl/worksheets/')) expect(strFromU8(content)).not.toMatch(/<f[ >]/)
  })

  it('handles an empty ended game and preserves equal ranks without generating synthetic standings', () => {
    const report = sampleTournamentReport()
    report.records[1].rank = 1
    expect(tournamentReportModel(report).ranked.slice(0, 2).map(row => row.rank)).toEqual([1, 1])
    report.records = []; report.questions = []
    expect(tournamentReportModel(report)).toMatchObject({ accuracy: null, averageScore: 0, validQuestions: 0, ranked: [], questions: [] })
    expect(() => createTournamentWorkbook(report)).not.toThrow()
  })
})
