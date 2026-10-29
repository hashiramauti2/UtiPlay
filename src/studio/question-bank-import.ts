import type { BankQuestion } from '../services/tournament-api'

export const BANK_LIMIT = 500
export const BANK_HEADERS = ['nomor', 'pertanyaan', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'kunci', 'gambar', 'deskripsi_gambar', 'topik', 'kesulitan', 'waktu_detik', 'pembahasan', 'tipe']
export type ImportQuestion = BankQuestion & { image_name?: string; source_row: number }
export type ImportIssue = { row: number; message: string }
export type ImportDefaults = { difficulty: BankQuestion['difficulty']; seconds: number; topic: string }
const text = (value: unknown) => value === null || value === undefined ? '' : String(value).trim()

export function normalizeBankQuestion(q: BankQuestion): BankQuestion {
  const options = q.options.map(value => value.trim())
  while (options.length > 2 && !options[options.length - 1]) options.pop()
  return { ...q, prompt: q.prompt.trim(), options, topic: q.topic.trim(), image_alt: q.image_alt?.trim() ?? '', explanation: q.explanation?.trim() ?? '' }
}

export type BankIssue = { field: string; message: string }
export function bankQuestionIssues(q: BankQuestion): BankIssue[] {
  const issues: BankIssue[] = []
  const add = (field: string, message: string) => issues.push({ field, message })
  if (!q.prompt.trim() || q.prompt.length > 500) add('qb-prompt', 'Pertanyaan wajib, maksimal 500 karakter.')
  if (q.options.length < 2 || q.options.length > 4 || q.options.some(v => !v.trim() || v.length > 200)) add('qb-option-' + Math.max(0, q.options.findIndex(v => !v.trim() || v.length > 200)), 'Isi 2–4 pilihan, masing-masing maksimal 200 karakter.')
  const repeated = q.options.findIndex((v, i) => q.options.slice(0, i).some(previous => previous.trim().toLocaleLowerCase() === v.trim().toLocaleLowerCase()))
  if (repeated >= 0) add('qb-option-' + repeated, 'Pilihan jawaban tidak boleh sama.')
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) add('qb-key', 'Kunci tidak cocok dengan pilihan yang terisi.')
  if (!Number.isInteger(q.seconds) || q.seconds < 10 || q.seconds > 300) add('qb-seconds', 'Waktu harus 10–300 detik.')
  if (!q.topic.trim() || q.topic.length > 64) add('qb-topic', 'Topik wajib, maksimal 64 karakter.')
  if (!['easy', 'medium', 'hard'].includes(q.difficulty)) add('qb-difficulty', 'Pilih tingkat kesulitan.')
  if ((q.image_alt?.length ?? 0) > 160 || q.image_id && !q.image_alt?.trim()) add('qb-alt', 'Deskripsi gambar wajib, maksimal 160 karakter.')
  if ((q.explanation?.length ?? 0) > 1000) add('qb-explanation', 'Pembahasan maksimal 1.000 karakter.')
  return issues
}
export const validateBankQuestion = (q: BankQuestion): string[] => bankQuestionIssues(q).map(issue => issue.message)

export function parseQuestionRows(rows: unknown[][], defaults: ImportDefaults): { questions: ImportQuestion[]; issues: ImportIssue[] } {
  if (!rows.length) return { questions: [], issues: [{ row: 1, message: 'Sheet kosong. Gunakan template Excel UtiPlay.' }] }
  const headers = rows[0].map(value => text(value).toLowerCase().replaceAll(' ', '_').replace(/^\uFEFF/, ''))
  const issues: ImportIssue[] = []
  if (new Set(headers.filter(Boolean)).size !== headers.filter(Boolean).length) issues.push({ row: 1, message: 'Ada header kolom yang sama.' })
  for (const name of ['pertanyaan', 'opsi_a', 'opsi_b', 'kunci']) if (!headers.includes(name)) issues.push({ row: 1, message: `Kolom ${name} tidak ditemukan. Gunakan template resmi.` })
  if (issues.length) return { questions: [], issues }
  const questions: ImportQuestion[] = []
  const levels: Record<string, BankQuestion['difficulty']> = { mudah: 'easy', sedang: 'medium', sulit: 'hard', easy: 'easy', medium: 'medium', hard: 'hard' }
  rows.slice(1).forEach((row, index) => {
    const get = (name: string) => text(row[headers.indexOf(name)])
    const rowNumber = index + 2
    if (!['pertanyaan', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'kunci', 'gambar'].some(name => get(name))) return
    const rawType = get('tipe').toLowerCase()
    const truth = ['bs', 'true-false'].includes(rawType)
    if (rawType && !['pg', 'multiple-choice', 'bs', 'true-false'].includes(rawType)) issues.push({ row: rowNumber, message: 'Tipe harus pg atau bs.' })
    const entries = ['opsi_a', 'opsi_b', 'opsi_c', 'opsi_d'].map(get)
    const last = entries.reduce((found, value, i) => value ? i : found, -1)
    const options = truth ? ['Benar', 'Salah'] : entries.slice(0, last + 1)
    if (!truth && options.some(v => !v)) issues.push({ row: rowNumber, message: 'Opsi tidak boleh berlubang, misalnya C kosong tetapi D terisi.' })
    const key = get('kunci').toUpperCase()
    const answer = truth ? ['BENAR', 'TRUE'].includes(key) ? 0 : ['SALAH', 'FALSE'].includes(key) ? 1 : -1 : ['A', 'B', 'C', 'D'].indexOf(key)
    const imageName = get('gambar')
    const difficulty = get('kesulitan') ? levels[get('kesulitan').toLowerCase()] : defaults.difficulty
    const q: ImportQuestion = { id: crypto.randomUUID(), type: truth ? 'true-false' : 'multiple-choice', prompt: get('pertanyaan'), options, answer, seconds: get('waktu_detik') ? Number(get('waktu_detik')) : defaults.seconds, topic: get('topik') || defaults.topic, difficulty, image_id: null, image_alt: get('deskripsi_gambar'), explanation: get('pembahasan'), image_name: imageName, source_row: rowNumber }
    for (const message of validateBankQuestion(q)) issues.push({ row: rowNumber, message })
    if (imageName && (!/^[^/\\:]+\.(png|jpe?g|webp)$/i.test(imageName) || !q.image_alt)) issues.push({ row: rowNumber, message: 'Gambar perlu nama file PNG/JPG/WebP tanpa path dan deskripsi gambar.' })
    questions.push(q)
  })
  if (!questions.length && !issues.length) issues.push({ row: 2, message: 'Belum ada soal. Isi sheet Soal; sheet Contoh tidak diimpor otomatis.' })
  if (questions.length > BANK_LIMIT) issues.push({ row: 0, message: 'Maksimal 500 soal per bank. Data tidak dipotong otomatis.' })
  return { questions, issues }
}

export function parseCsv(source: string): string[][] {
  const first = source.split(/\r?\n/)[0]
  const delimiter = first.split(';').length > first.split(',').length ? ';' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (c === '"') { if (quoted && source[i + 1] === '"') { cell += '"'; i++ } else quoted = !quoted }
    else if (c === delimiter && !quoted) { row.push(cell); cell = '' }
    else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && source[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (quoted) throw new Error('Tanda kutip CSV belum ditutup. Simpan ulang sebagai CSV UTF-8.')
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

export async function readQuestionFile(file: File): Promise<{ sheet: string; data: unknown[][] }[]> {
  if (file.size > 5_000_000) throw new Error('File tabel maksimal 5 MB.')
  if (/\.csv$/i.test(file.name)) return [{ sheet: 'Soal', data: parseCsv(await file.text()) }]
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Gunakan file .xlsx atau CSV UTF-8 sesuai template.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const { unzipSync, strFromU8 } = await import('fflate')
  let expanded = 0, entries = 0
  const files = unzipSync(bytes, { filter(entry) {
    expanded += entry.originalSize; entries++
    if (entries > 1000 || entry.originalSize > 8_000_000 || expanded > 20_000_000) throw new Error('Isi workbook terlalu besar. Gunakan template tanpa media embedded.')
    if (/vbaProject|xl\/media\//i.test(entry.name)) throw new Error('Macro/gambar embedded belum didukung. Pilih file gambar terpisah saat impor.')
    return /\.xml$/i.test(entry.name)
  } })
  for (const [name, content] of Object.entries(files)) {
    if (/xl\/worksheets\//.test(name) && /<(?:\w+:)?f(?=[\s/>])/.test(strFromU8(content))) throw new Error('Workbook memuat formula. Ubah kolom konten menjadi nilai/teks tetap dahulu.')
  }
  const { default: readExcel } = await import('read-excel-file/browser')
  const sheets = await readExcel(file)
  if (sheets.reduce((sum, sheet) => sum + sheet.data.reduce((n, row) => n + row.length, 0), 0) > 25_000) throw new Error('Tabel terlalu besar. Sisakan sheet dan kolom yang diperlukan.')
  return sheets
}

export function bankPayloadQuestion({ image_name: _imageName, source_row: _sourceRow, ...question }: ImportQuestion): BankQuestion {
  void _imageName; void _sourceRow
  return question
}
