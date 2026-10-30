import { strToU8, zipSync } from 'fflate'
import type { TournamentHostReport } from '../services/tournament-api'
import { reportAnswer, reportDate, reportStatus, tournamentReportModel } from './tournament-report-model'

type Cell = string | number | null | { value: string | number | null; style: number }
type Sheet = { name: string; headers: string[]; widths: number[]; rows: Cell[][]; filter?: boolean; freezeColumns?: number }
const namespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
// XML 1.0 cannot represent these control characters.
// eslint-disable-next-line no-control-regex
const xml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!)
const percentCell = (value: number | null): Cell => value === null ? '—' : { value, style: 4 }
const dateCell = (value: string | number): Cell => ({ value: ((typeof value === 'number' ? value : Date.parse(value)) + 8 * 3600000) / 86400000 + 25569, style: 9 })

function columnName(index: number): string {
  let name = ''
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) name = String.fromCharCode(65 + (value - 1) % 26) + name
  return name
}

function cellXml(cell: Cell, reference: string, override?: number): string {
  const value = cell !== null && typeof cell === 'object' ? cell.value : cell
  const statusStyle: Record<string, number> = { Benar: 5, Salah: 6, Kosong: 7, Dibatalkan: 8, Dikeluarkan: 8 }
  const style = override ?? (cell !== null && typeof cell === 'object' ? cell.style : typeof value === 'number' ? 3 : statusStyle[String(value)] ?? 0)
  return typeof value === 'number' && Number.isFinite(value)
    ? `<c r="${reference}" s="${style}"><v>${value}</v></c>`
    : `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value === null ? '' : String(value))}</t></is></c>`
}

function worksheet(sheet: Sheet, title: string, subtitle: string): string {
  const lastColumn = columnName(sheet.headers.length - 1), lastRow = Math.max(4, sheet.rows.length + 4)
  const row = (cells: Cell[], number: number, style?: number) => {
    const height = number === 1 ? 30 : number === 2 ? 34 : number === 4 ? 34 : Math.min(409, Math.max(24, ...cells.map((cell, index) => {
      const value = cell !== null && typeof cell === 'object' ? cell.value : cell
      return (String(value ?? '').split('\n').reduce((lines, text) => lines + Math.max(1, Math.ceil(text.length / Math.max(8, (sheet.widths[index] ?? 20) - 2))), 0) * 15) + 8
    })))
    return `<row r="${number}" ht="${height}" customHeight="1">${cells.map((cell, index) => cellXml(cell, columnName(index) + number, style)).join('')}</row>`
  }
  const freeze = sheet.freezeColumns ?? 0
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${namespace}"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" ${freeze ? `xSplit="${freeze}"` : ''} topLeftCell="${columnName(freeze)}5" activePane="${freeze ? 'bottomRight' : 'bottomLeft'}" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols>${sheet.widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData>${row([title], 1, 1)}${row([subtitle], 2, 0)}${row(sheet.headers, 4, 2)}${sheet.rows.map((cells, index) => row(cells, index + 5)).join('')}</sheetData>${sheet.filter === false || !sheet.rows.length ? '' : `<autoFilter ref="A4:${lastColumn}${lastRow}"/>`}<mergeCells count="2"><mergeCell ref="A1:${lastColumn}1"/><mergeCell ref="A2:${lastColumn}2"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`
}

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${namespace}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="dd mmm yyyy hh:mm &quot;WITA&quot;"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/><color rgb="FF172B42"/></font><font><b/><sz val="18"/><name val="Calibri"/><color rgb="FF073B55"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF073B55"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">${[
  '<xf fontId="0" fillId="0" numFmtId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf fontId="1" fillId="0" numFmtId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf fontId="2" fillId="2" numFmtId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>',
  '<xf fontId="0" fillId="0" numFmtId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>',
  '<xf fontId="0" fillId="0" numFmtId="164" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>',
  ...[3, 4, 5, 6].map(fill => `<xf fontId="3" fillId="${fill}" numFmtId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`),
  '<xf fontId="0" fillId="0" numFmtId="165" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

export function createTournamentWorkbook(report: TournamentHostReport, exportedAt = new Date()): Uint8Array {
  const model = tournamentReportModel(report)
  const final = report.result_state === 'final' ? 'Final' : 'Sementara'
  const subtitle = `${final} · Revisi ${report.result_revision} · Diekspor ${reportDate(exportedAt.toISOString())}`
  const sheets: Sheet[] = [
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
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${namespace}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet, index) => `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(styles),
  }
  sheets.forEach((sheet, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheet(sheet, `${sheet.name} · ${report.event.title}`, subtitle)) })
  return zipSync(files, { level: 6 })
}

