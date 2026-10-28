import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { zipSync, strToU8 } from 'fflate'
import { BANK_HEADERS, parseCsv } from '../src/studio/question-bank-import'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; teacher_token: string; bank_id: string }
const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as Fixture : null

async function connect(page: Page, host = false) {
  await page.route(API + '/**', async route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), ...(host ? { Authorization: 'Bearer ' + fixture!.teacher_token } : {}) } }))
}
async function create(request: APIRequestContext, extra: Record<string, unknown> = {}) {
  const response = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }, data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Lomba Browser QA', capacity: 54, questions_per_round: 2, reserve_count: 2, round_limit: 1, identity_mode: 'guest', roster_limit: 3, ...extra } })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as { id: string; pin: string }
}
function workbook(count: number) {
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const sheet = (data: (string | number)[][]) => '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + data.map((row, r) => `<row r="${r + 1}">` + row.map((cell, c) => typeof cell === 'number' ? `<c r="${String.fromCharCode(65 + c)}${r + 1}"><v>${cell}</v></c>` : `<c r="${String.fromCharCode(65 + c)}${r + 1}" t="inlineStr"><is><t>${escape(cell)}</t></is></c>`).join('') + '</row>').join('') + '</sheetData></worksheet>'
  const rows = Array.from({ length: count }, (_, i) => [i + 1, `Pertanyaan impor ${i + 1}`, 'Jawaban A', 'Jawaban B', 'Jawaban C', 'Jawaban D', 'A', i === 0 ? 'batch.png' : '', i === 0 ? 'Ilustrasi dari batch gambar' : '', 'Materi lomba', '', 30, 'Pembahasan contoh', 'pg'])
  return Buffer.from(zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Soal" sheetId="1" r:id="rId1"/><sheet name="Contoh" sheetId="2" r:id="rId2"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8(sheet([BANK_HEADERS, ...rows])),
    'xl/worksheets/sheet2.xml': strToU8(sheet([BANK_HEADERS, [1,'Contoh jangan diimpor','A','B','','','A','','','','mudah',30,'','pg']])),
  }))
}

test.describe('Tournament melalui API nyata terisolasi', () => {
  test.skip(!fixture, 'Requires TOURnament fixture and the isolated server on 8014.')
  test('teacher downloads template, imports 150 XLSX questions, attaches an image, saves and publishes', async ({ page }) => {
    test.setTimeout(120000)
    await connect(page, true)
    await page.goto('/?view=studio&game=question-bank&pack=new')
    await expect(page.getByRole('heading', { name: 'Bank Soal', exact: true, level: 1 })).toBeVisible({ timeout: 20000 })
    const download = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Unduh Template Excel', exact: true }).first().click()
    expect((await download).suggestedFilename()).toBe('template-impor-soal-utiplay-v1.xlsx')
    await page.getByLabel('File soal Excel / CSV', { exact: true }).setInputFiles({ name: '150-soal.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: workbook(150) })
    await expect(page.getByText(/150 soal ditemukan/)).toBeVisible({ timeout: 15000 })
    await expect(page.getByLabel('Sheet yang diimpor')).toHaveValue('Soal')
    await page.getByLabel('Kesulitan bawaan pilihan guru').selectOption('easy')
    await expect(page.getByRole('button', { name: 'Masukkan 150 soal ke draf editor' })).toBeDisabled()
    await page.getByLabel('File gambar sekaligus (opsional)', { exact: true }).setInputFiles({ name: 'batch.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGf8AAAAASUVORK5CYII=', 'base64') })
    await page.locator('.qb-import-preview').screenshot({ path: test.info().outputPath('tournament-import-preview.png') })
    await page.getByRole('button', { name: 'Masukkan 150 soal ke draf editor' }).click()
    await expect(page.getByRole('heading', { name: 'Soal (150/500)', exact: true })).toBeVisible()
    await page.getByLabel('Gambar ilustrasi (opsional)', { exact: true }).setInputFiles({ name: 'ilustrasi.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGf8AAAAASUVORK5CYII=', 'base64') })
    await expect(page.locator('.qb-picture')).toBeVisible()
    await expect.poll(() => page.locator('.qb-picture').evaluate(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)).toBe(true)
    await page.getByLabel('Deskripsi gambar', { exact: true }).fill('Ilustrasi contoh yang jelas')
    await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
    await expect(page).not.toHaveURL(/pack=new/)
    await expect(page.getByRole('heading', { name: 'Soal (150/500)', exact: true })).toBeVisible()
    await page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.').check()
    await page.getByRole('button', { name: 'Terbitkan versi bank', exact: true }).click()
    await expect(page.getByText('Versi 1 terbit. Siap dipilih untuk Tournament.')).toBeVisible()
    await page.locator('.studio-body').evaluate(element => element.scrollTo(0, 0))
    await page.screenshot({ path: test.info().outputPath('tournament-bank-desktop.png') })
  })

  test('host and two account-free students complete two questions with pause, reload, projection and final report', async ({ page, browser, request }) => {
    test.setTimeout(120000)
    const event = await create(request)
    await connect(page, true)
    await page.goto('/?game=live-tournament&room=' + event.id)
    await expect(page.getByRole('heading', { name: 'Lobby Tournament', exact: true })).toBeVisible()
    const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } })])
    try {
      const students = await Promise.all(contexts.map(context => context.newPage()))
      for (const [i, student] of students.entries()) {
        await connect(student)
        await student.goto('/?game=live-tournament&pin=' + event.pin)
        await student.getByRole('button', { name: 'Periksa PIN', exact: true }).click()
        await student.getByLabel('Nama peserta', { exact: true }).fill('Siswa Browser ' + (i + 1))
        await student.getByLabel('Kelas asal', { exact: true }).fill('VIII ' + (i ? 'B' : 'A'))
        await student.getByRole('button', { name: 'Masuk ke lobby lomba' }).click()
        await student.getByRole('button', { name: 'Saya siap', exact: true }).click()
        await expect(student.getByRole('button', { name: 'Batalkan kesiapan', exact: true })).toBeVisible()
      }
      await expect(page.getByRole('button', { name: 'Mulai Tournament', exact: true })).toBeEnabled()
      await page.getByRole('button', { name: 'Mulai Tournament', exact: true }).click()
      await expect(students[0].getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible({ timeout: 12000 })
      await expect(students[1].getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible()
      await expect.poll(() => students[1].evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2)).toBe(true)
      await students[1].screenshot({ path: test.info().outputPath('tournament-question-portrait.png') })
      await students[1].setViewportSize({ width: 844, height: 390 })
      await expect.poll(() => students[1].evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2 && document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await students[1].screenshot({ path: test.info().outputPath('tournament-question-landscape.png') })
      await students[1].setViewportSize({ width: 390, height: 844 })
      await contexts[0].setOffline(true)
      await expect(students[0].locator('.tor-choice').first()).toBeDisabled()
      await expect(students[0].getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible()
      await contexts[0].setOffline(false)
      await expect(students[0].locator('.tor-choice').first()).toBeEnabled({ timeout: 12000 })
      await page.getByRole('button', { name: 'Jeda bersama', exact: true }).click()
      await expect(students[0].locator('.tor-choice').first()).toBeDisabled()
      await page.getByRole('button', { name: 'Lanjutkan lomba', exact: true }).click()
      for (let round = 0; round < 2; round++) {
        await expect(students[0].locator('.tor-choice').first()).toBeEnabled({ timeout: 12000 })
        await students[0].locator('.tor-choice').first().click()
        await students[1].locator('.tor-choice').nth(round ? 0 : 1).click()
        await expect(students[0].getByText('Jawaban A diterima. Tunggu soal berikutnya.', { exact: true })).toBeVisible()
        if (!round) { await students[0].reload(); await expect(students[0].getByText('Jawaban A diterima. Tunggu soal berikutnya.', { exact: true })).toBeVisible() }
        await page.getByRole('button', { name: 'Kunci jawaban', exact: true }).click()
        await page.getByRole('button', { name: round ? 'Selesaikan babak' : 'Soal berikutnya', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Hasil sementara', exact: true })).toBeVisible()
      await expect(students[0].getByText('Skor utamamu:')).toContainText('200')
      const csv = page.waitForEvent('download')
      await page.getByRole('link', { name: 'Unduh hasil CSV' }).click()
      expect((await csv).suggestedFilename()).toContain('hasil-tournament-')
      await page.getByRole('button', { name: 'Sahkan hasil final', exact: true }).click()
      await page.getByRole('dialog', { name: 'Sahkan hasil lomba?', exact: true }).getByRole('button', { name: 'Lanjutkan', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Hasil lomba final', exact: true })).toBeVisible()
      await students[1].screenshot({ path: test.info().outputPath('tournament-result-mobile.png'), fullPage: true })
    } finally { await Promise.all(contexts.map(context => context.close())) }
  })

  test('projection serializes no answer keys or roster and participants cannot fetch unpublished bank', async ({ page, request }) => {
    const event = await create(request)
    await connect(page, true)
    const response = page.waitForResponse(value => value.url().includes('/snapshot?projection=1'))
    await page.goto('/?game=live-tournament&room=' + event.id + '&projection=1')
    const data = (await (await response).json()).data
    expect(data.role).toBe('projection'); expect(data.participants).toEqual([]); expect(data.question).toBeNull()
    await expect(page.getByRole('heading', { name: 'Kontrol panitia', exact: true })).toHaveCount(0)
    const denied = await request.get(fixture!.api + '/api/v1/utiplay/question-banks/' + fixture!.bank_id, { headers: { Accept: 'application/json' } })
    expect(denied.status()).toBe(401)
  })

  test('host prepares roster and downloads private codes; student enters using only their code', async ({ page, browser }) => {
    test.setTimeout(60000)
    await connect(page, true)
    await page.goto('/?game=live-tournament&host=1&bank=' + fixture!.bank_id)
    await expect(page.getByLabel('Bank soal terbit', { exact: true })).toHaveValue(fixture!.bank_id, { timeout: 15000 })
    await page.getByLabel('Cara peserta masuk', { exact: true }).selectOption('roster')
    await page.getByLabel('Daftar nama dan kelas', { exact: true }).fill('Nadia QA | VII A\nFajar QA | VII A')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Buat kode & unduh daftar peserta', exact: true }).click()
    const codes = parseCsv(readFileSync((await (await download).path())!, 'utf8'))
    expect(codes).toHaveLength(3); expect(codes[1][0]).toBe('Nadia QA'); expect(codes[1][2]).toMatch(/^[A-Z0-9]{12}$/)
    await page.getByLabel('Saya sudah meninjau bank, jumlah babak, cadangan, dan aturan penilaian lomba.').check()
    await page.getByRole('button', { name: 'Buat lobby Tournament', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Tournament', exact: true })).toBeVisible()
    const pin = await page.locator('.tor-pin').innerText()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    try {
      const student = await context.newPage(); await connect(student)
      await student.goto('/?game=live-tournament&pin=' + pin)
      await student.getByRole('button', { name: 'Periksa PIN', exact: true }).click()
      await student.getByLabel('Kode peserta dari panitia', { exact: true }).fill(codes[1][2])
      await student.getByRole('button', { name: 'Masuk ke lobby lomba' }).click()
      await expect(student.getByRole('heading', { name: 'Nadia QA · VII A', exact: true })).toBeVisible()
      await expect(student.getByLabel('Nama peserta', { exact: true })).toHaveCount(0)
      await expect(student.getByRole('button', { name: 'Saya siap', exact: true })).toBeVisible()
    } finally { await context.close() }
  })
})
