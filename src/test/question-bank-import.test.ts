import { describe, expect, it } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { BANK_HEADERS, parseCsv, parseQuestionRows, readQuestionFile } from '../studio/question-bank-import'

const defaults = { difficulty: 'easy' as const, seconds: 30, topic: 'Sejarah' }
const row = (number: number, key = 'A') => [number, `Pertanyaan ${number}`, 'Opsi satu', 'Opsi dua', 'Opsi tiga', 'Opsi empat', key, '', '', '', '', '', '', 'pg']

describe('impor Bank Soal', () => {
  it('mempertahankan 150 soal dan pasangan kunci tanpa mengimpor baris persiapan kosong', () => {
    const data = [BANK_HEADERS, ...Array.from({ length: 150 }, (_, i) => row(i + 1, i % 2 ? 'D' : 'A')), [151, '', '', '', '', '', '', '', '', '', '', 30, '', 'pg']]
    const result = parseQuestionRows(data, defaults)
    expect(result.issues).toEqual([])
    expect(result.questions).toHaveLength(150)
    expect(result.questions[149]).toMatchObject({ prompt: 'Pertanyaan 150', answer: 3, seconds: 30, topic: 'Sejarah', difficulty: 'easy', source_row: 151 })
    expect(new Set(result.questions.map(q => q.id)).size).toBe(150)
  })
  it('menerima 500 dan melaporkan 501 tanpa memangkas data', () => {
    expect(parseQuestionRows([BANK_HEADERS, ...Array.from({ length: 500 }, (_, i) => row(i))], defaults).issues).toEqual([])
    const result = parseQuestionRows([BANK_HEADERS, ...Array.from({ length: 501 }, (_, i) => row(i))], defaults)
    expect(result.questions).toHaveLength(501)
    expect(result.issues).toContainEqual({ row: 0, message: 'Maksimal 500 soal per bank. Data tidak dipotong otomatis.' })
  })
  it('menandai kunci tidak ada, opsi berlubang, dan pilihan yang duplikat', () => {
    const invalid = row(1, 'E'); invalid[4] = ''; invalid[5] = 'Opsi dua'
    const result = parseQuestionRows([BANK_HEADERS, invalid], defaults)
    expect(result.questions).toHaveLength(1)
    expect(result.issues.map(v => v.message)).toEqual(expect.arrayContaining(['Kunci tidak cocok dengan pilihan yang terisi.', 'Pilihan jawaban tidak boleh sama.', 'Opsi tidak boleh berlubang, misalnya C kosong tetapi D terisi.']))
    expect(result.issues.every(issue => issue.row === 2)).toBe(true)
  })
  it('menerapkan tingkat pilihan guru dan mempertahankan gambar PG sebagai ilustrasi', () => {
    const imageRow = row(1); imageRow[7] = 'ilustrasi.png'; imageRow[8] = 'Ilustrasi soal'; imageRow[10] = 'sulit'
    const result = parseQuestionRows([BANK_HEADERS, imageRow], defaults)
    expect(result.issues).toEqual([])
    expect(result.questions[0]).toMatchObject({ type: 'multiple-choice', difficulty: 'hard', image_name: 'ilustrasi.png', image_alt: 'Ilustrasi soal' })
    const missingLevel = parseQuestionRows([BANK_HEADERS, row(2)], { ...defaults, difficulty: '' as 'easy' })
    expect(missingLevel.issues).toContainEqual({ row: 2, message: 'Pilih tingkat kesulitan.' })
  })
  it('memetakan Benar/Salah dan menolak kunci yang ambigu', () => {
    const truth = row(1, 'SALAH'); truth[13] = 'bs'; truth[2] = ''; truth[3] = ''; truth[4] = ''; truth[5] = ''
    expect(parseQuestionRows([BANK_HEADERS, truth], defaults).questions[0]).toMatchObject({ type: 'true-false', options: ['Benar', 'Salah'], answer: 1 })
    expect(parseQuestionRows([BANK_HEADERS, row(2, 'A/B')], defaults).issues.length).toBeGreaterThan(0)
  })
  it('membaca CSV UTF-8 berisi multiline, koma, tanda kutip, dan delimiter titik koma', () => {
    expect(parseCsv('pertanyaan,opsi_a,opsi_b,kunci\r\n"Baris satu\nBaris dua, ""kutip""",A,B,A')).toEqual([['pertanyaan','opsi_a','opsi_b','kunci'], ['Baris satu\nBaris dua, "kutip"','A','B','A']])
    expect(parseCsv('pertanyaan;opsi_a;opsi_b;kunci\nTanya;A;B;B')[1]).toEqual(['Tanya','A','B','B'])
    expect(() => parseCsv('a,b\n"belum ditutup')).toThrow('Tanda kutip CSV belum ditutup')
  })
  it('menolak header tidak lengkap dan duplikat sebelum membuat soal', () => {
    expect(parseQuestionRows([['pertanyaan','kunci'], ['Isi','A']], defaults).questions).toEqual([])
    expect(parseQuestionRows([['pertanyaan','opsi_a','opsi_b','kunci','kunci']], defaults).issues[0].message).toContain('header kolom yang sama')
  })
  it('menolak formula dan media embedded sebelum membaca nilai cached Excel', async () => {
    const formula = zipSync({ 'xl/worksheets/sheet1.xml': strToU8('<worksheet><f>1+1</f></worksheet>') })
    await expect(readQuestionFile(new File([new Uint8Array(formula)], 'soal.xlsx'))).rejects.toThrow('memuat formula')
    const image = zipSync({ 'xl/media/image1.png': new Uint8Array([1,2,3]) })
    await expect(readQuestionFile(new File([new Uint8Array(image)], 'soal.xlsx'))).rejects.toThrow('embedded belum didukung')
  })
})
