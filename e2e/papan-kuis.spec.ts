import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const demoPath = '/?game=mystery-board'

async function finishCountdown(page: Page) {
  const board = page.getByRole('region', { name: 'Papan permainan' })
  await expect(board.getByRole('heading', { name: 'Papan segera dibuka' })).toBeVisible()
  await page.clock.fastForward(2700)
}

async function dismissCalloutIfOpen(page: Page) {
  const readyButton = page.getByRole('button', { name: /Siap · Acak Petak|Siap · Buka Soal Penentu/ })
  if (await readyButton.count()) {
    await readyButton.click()
    return true
  }
  return false
}

async function drawToReveal(page: Page) {
  const startedFromCallout = await dismissCalloutIfOpen(page)
  if (!startedFromCallout) {
    await page.getByRole('button', { name: 'Acak Petak', exact: true }).click()
  }
  await expect(page.getByRole('button', { name: 'Mengundi petak…' })).toBeDisabled()
  for (let step = 0; step < 8 && await page.getByRole('button', { name: 'Mengundi petak…' }).count(); step += 1) {
    await page.clock.fastForward(250)
  }
  await expect(page.getByRole('button', { name: 'Membuka petak…' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toHaveCount(0)
  await expect(page.getByRole('progressbar', { name: 'Waktu menjawab' })).toHaveCount(0)
}

async function advanceFromReveal(page: Page) {
  for (let step = 0; step < 6 && await page.getByRole('button', { name: 'Membuka petak…' }).count(); step += 1) {
    await page.clock.fastForward(350)
  }
}

async function drawQuestion(page: Page) {
  await drawToReveal(page)
  await advanceFromReveal(page)
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toBeVisible()
}

async function openSuddenDeathQuestionUi(page: Page) {
  const startedFromCallout = await dismissCalloutIfOpen(page)
  if (!startedFromCallout) {
    await page.getByRole('button', { name: 'Buka Soal Penentu', exact: true }).click()
  }
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toBeVisible()
}

async function answer(page: Page, choice: string) {
  await page.getByRole('button', { name: choice, exact: true }).click()
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Memeriksa jawaban…' })).toBeVisible()
  await page.clock.fastForward(850)
}

test('bermain 2 babak adil, lempar bom, sudden death, hingga podium', async ({ page }, testInfo) => {
  test.setTimeout(105_000)
  await mockUi(page, 'guest')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => { Math.random = () => 0.9999 })
  await page.clock.install()

  await page.goto('/?game=classroom-action')
  await page.getByRole('link', { name: 'Mainkan Mystery Board' }).click()
  await expect(page).toHaveURL(demoPath)

  // Maskot, animasi cover, dan format permainan
  await expect(page.getByRole('heading', { name: 'Mystery Board' })).toBeVisible()
  const cover = page.getByAltText('Maskot robot UtiPlay melompat sambil membawa petak kejutan')
  await expect(cover).toBeVisible()
  await expect.poll(() => cover.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  const coverTile = page.locator('.pk-cover-tile-question')
  await expect(cover).toHaveCSS('animation-name', 'pk-mascot-hop')
  await expect(coverTile).toHaveCSS('animation-name', 'pk-cover-drift')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(cover).toHaveCSS('animation-name', 'none')
  await expect(coverTile).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.getByText('Babak 1 · Sapu Bersih')).toBeVisible()
  await expect(page.getByText('Babak 2 · Bom Misteri')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('cover.png'), animations: 'disabled' })

  // Pengaturan: 4 tim x 3 soal (12 petak/babak), 2 babak, preset VIII A
  await page.getByRole('button', { name: 'Atur Tim, Siswa & Petak' }).click()
  const setupDialog = page.getByRole('dialog', { name: 'Atur Tim, Siswa & Petak' })
  await expect(setupDialog).toBeVisible()
  await setupDialog.getByLabel('Format babak').selectOption('2')
  await setupDialog.getByLabel('Jumlah tim').selectOption('4')
  await setupDialog.getByLabel('Soal per tim / babak').selectOption('3')
  await expect(setupDialog.getByLabel('Utamakan soal Sulit untuk petak Bom')).toBeChecked()
  await expect(setupDialog.getByText('Semua 10 petak bom memakai soal Sulit (16 tersedia).')).toBeVisible()
  await setupDialog.getByLabel('Pilih kelas tersimpan').selectOption('preset-8a')
  await expect(setupDialog.getByText('12 siswa', { exact: true })).toBeVisible()
  await setupDialog.getByRole('button', { name: 'Bagi Rata' }).click()
  await expect(setupDialog.getByRole('status')).toContainText('12 siswa dibagi rata ke 4 tim')

  const firstTeam = setupDialog.getByRole('group', { name: 'Tim 1' })
  await firstTeam.getByRole('textbox', { name: 'Nama tim' }).fill('Cakrawala')
  await firstTeam.getByRole('textbox', { name: 'Perwakilan' }).fill('Rani, Bagas')
  await page.screenshot({ path: testInfo.outputPath('pengaturan.png'), animations: 'disabled' })
  await setupDialog.getByRole('button', { name: 'Mulai permainan' }).click()
  await expect(page.getByRole('heading', { name: 'Papan segera dibuka' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('hitung-mundur.png'), animations: 'disabled' })

  // Papan menampilkan kartu giliran dan skor tim secara bersamaan.
  await finishCountdown(page)
  const callout = page.getByRole('region', { name: 'Papan permainan' }).getByRole('region', { name: 'Panggilan giliran' })
  await expect(callout.getByText('Tim Cakrawala', { exact: true })).toBeVisible()
  await expect(callout.getByRole('heading', { name: 'Rani' })).toBeVisible()
  await expect(callout.getByRole('button', { name: 'Siap · Acak Petak' })).toBeFocused()
  const teamScores = page.getByRole('region', { name: 'Skor tim' })
  await expect(teamScores).toBeInViewport()
  await expect(teamScores.getByRole('listitem')).toHaveCount(4)
  await page.screenshot({ path: testInfo.outputPath('panggilan-giliran.png'), animations: 'disabled' })

  // Babak 1, Turn 0 (Cakrawala): Petak bom 01 + cek reload tetap di soal yang sama
  await drawToReveal(page)
  await expect(page.getByRole('heading', { name: 'Petak bom 01' })).toBeVisible()
  const bombMascot = page.locator('.pk-bomb-mascot img')
  await expect.poll(() => bombMascot.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: testInfo.outputPath('petak-bom.png'), animations: 'disabled' })
  await advanceFromReveal(page)
  await expect(page.getByText('Petak bom 01', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('Petak bom 01', { exact: true })).toBeVisible()
  await expect(bombMascot).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Papan segera dibuka' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('soal-bom.png'), animations: 'disabled' })

  await answer(page, 'A Risiko')
  const defused = page.getByRole('status').filter({ hasText: 'Bom padam!' })
  await expect(defused).toContainText('+150')
  await expect(defused.getByText('Kunci jawaban', { exact: true })).toBeVisible()
  await expect(defused.getByText('Risiko', { exact: true })).toBeVisible()
  await page.clock.fastForward(2900)

  // Sisa Babak 1 (11 giliran: semua benar agar skor 4 tim seri 350 masuk ke jeda Babak 2)
  const babak1Answers = [
    'A IX', 'A Barat laut', 'C Khatulistiwa', // Turn 1..3: Bom soal Sulit -> masing-masing +150
    'C Mars', 'A Akar', 'D Menguap', 'B Enam',
    'B Jantung', 'A Termometer', 'D 120', 'A Bulan',
  ]
  for (const choice of babak1Answers) {
    await drawQuestion(page)
    await answer(page, choice)
    await page.clock.fastForward(2900)
  }

  // Jeda antar babak: papan Sapu Bersih terbuka 100% (0 tersisa)
  await expect(page.getByRole('heading', { name: 'Siap Masuk Babak 2: Bom Misteri!' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Papan 12 petak, 0 belum dijawab' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('round-break.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Lanjut ke Babak 2' }).click()

  // ===== BABAK 2: BOM MISTERI (12 petak baru; index 0..5 bom, 6..11 normal) =====
  // Turn 0 (Cakrawala): dapat Petak bom 01 -> Kartu Pilihan Lempar! Lempar ke Nova (+100/-50)
  await drawToReveal(page)
  await advanceFromReveal(page)
  await expect(page.getByRole('heading', { name: 'Petak bom 01!' })).toBeVisible()
  const keepBomb = page.getByRole('button', { name: /Kerjakan Sendiri/ })
  const throwBomb = page.getByRole('button', { name: /Lempar ke Nova/ })
  await expect(keepBomb).toContainText('+150')
  await expect(throwBomb).toContainText('+100')
  await expect(throwBomb).toContainText('Tim Cakrawala mendapat 0 poin')
  await page.screenshot({ path: testInfo.outputPath('lempar-bom.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(keepBomb).toBeInViewport({ ratio: 1 })
  await expect(throwBomb).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('lempar-bom-hp.png'), animations: 'disabled' })
  await throwBomb.click()
  await expect(page.getByText('💣 Lemparan dari Cakrawala!')).toBeVisible()
  await expect(bombMascot).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.pk-stage').evaluate(stage => stage.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('soal-bom-hp.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 1366, height: 768 })
  await answer(page, 'C 24') // Nova menjawab benar -> Nova 450, Cakrawala tetap 350
  await expect(page.getByRole('status').filter({ hasText: 'Bom padam!' })).toContainText('+100')
  await page.clock.fastForward(2900)

  // Turn 1 (Nova): Petak bom 02 -> Kerjakan Sendiri, benar -> +150 (Nova 600)
  await drawToReveal(page)
  await advanceFromReveal(page)
  await page.getByRole('button', { name: /Kerjakan Sendiri/ }).click()
  await answer(page, 'D 30')
  await page.clock.fastForward(2900)

  // Turn 2 (Orbit): Petak bom 03 -> Kerjakan Sendiri, waktu habis -> -50 (Orbit 300)
  await drawToReveal(page)
  await advanceFromReveal(page)
  await page.getByRole('button', { name: /Kerjakan Sendiri/ }).click()
  await page.clock.fastForward(20_100)
  await expect(page.getByRole('status').filter({ hasText: 'Bom meledak!' })).toContainText('−50')
  await page.clock.fastForward(3700)

  // Turn 3 (Zenith): Petak bom 04 -> Kerjakan Sendiri, salah -> -50 (Zenith 300)
  await drawToReveal(page)
  await advanceFromReveal(page)
  await page.getByRole('button', { name: /Kerjakan Sendiri/ }).click()
  await answer(page, 'A 35')
  await expect(page.getByRole('status').filter({ hasText: 'Bom meledak!' })).toContainText('−50')
  await page.screenshot({ path: testInfo.outputPath('bom-meledak.png'), animations: 'disabled' })
  await page.clock.fastForward(3700)

  // Turn 4 (Cakrawala): Petak bom 05 -> jatah lempar sudah 0x, langsung buka soal! Jawab benar -> Cakrawala 500
  await drawQuestion(page)
  await answer(page, 'C 48')
  await page.clock.fastForward(2900)

  // Turn 5 (Nova): Petak bom 06 -> Nova pakai 1x Lempar ke Orbit, Orbit jawab salah -> Orbit 250, Nova tetap 600
  await drawToReveal(page)
  await advanceFromReveal(page)
  await page.getByRole('button', { name: /Lempar ke Orbit/ }).click()
  await expect(page.getByText('💣 Lemparan dari Nova!')).toBeVisible()
  await answer(page, 'A 45')
  await expect(page.getByRole('status').filter({ hasText: 'Bom meledak!' })).toContainText('−50')
  await page.clock.fastForward(3700)

  // Turn 6..11 (petak normal 07..12)
  // Orbit benar (350), Zenith benar (400), Cakrawala benar (600), Nova salah (600), Orbit benar (450), Zenith benar (500)
  const round2Tail = [
    { choice: 'B Oksigen' }, // Orbit -> 350
    { choice: 'A 12' }, // Zenith -> 400
    { choice: 'B 15' }, // Cakrawala -> 600
    { choice: 'A 12' }, // Nova salah -> tetap 600
    { choice: 'D 21' }, // Orbit -> 450
    { choice: 'A 24' }, // Zenith -> 500
  ]
  for (const [index, step] of round2Tail.entries()) {
    await drawQuestion(page)
    await answer(page, step.choice)
    if (index === 0) {
      const correct = page.getByRole('status').filter({ hasText: 'Jawaban benar!' })
      await expect(correct).toHaveAttribute('data-outcome', 'correct')
      await expect(correct).toContainText('+100')
      await page.screenshot({ path: testInfo.outputPath('hasil-benar.png'), animations: 'disabled' })
    }
    if (index === 3) {
      const wrong = page.getByRole('status').filter({ hasText: 'Jawaban salah!' })
      await expect(wrong).toHaveAttribute('data-outcome', 'wrong')
      await expect(wrong.locator('.pk-result-points strong')).toHaveText('0')
      await expect(wrong).toContainText('Kunci jawaban')
      await page.screenshot({ path: testInfo.outputPath('hasil-salah.png'), animations: 'disabled' })
    }
    await page.clock.fastForward(2900)
  }

  // ===== SUDDEN DEATH (Cakrawala vs Nova seri 600 poin) =====
  await expect(page.getByRole('heading', { name: '⚡ Babak Sudden Death!' })).toBeVisible()
  await expect(page.getByText('SKOR TERTINGGI SERI (600 POIN)')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('sudden-death-intro.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Mulai Sudden Death' }).click()

  // Cakrawala benar (+100 -> 700), Nova salah (600)
  await openSuddenDeathQuestionUi(page)
  await page.screenshot({ path: testInfo.outputPath('sudden-death.png'), animations: 'disabled' })
  await answer(page, 'B 27')
  await page.clock.fastForward(2900)

  await openSuddenDeathQuestionUi(page)
  await answer(page, 'A 12')
  await page.clock.fastForward(2900)

  // Petak peringkat terbuka dari urutan terbawah hingga juara.
  const ceremony = page.getByRole('dialog', { name: /Peringkat|Juara|Membuka klasemen/ })
  await expect(ceremony).toBeVisible()
  await expect(ceremony.getByRole('button', { name: 'Lewati Animasi' })).toBeFocused()
  const ranks = ceremony.getByRole('list', { name: 'Peringkat juara' })
  const rankTile = (rank: number) => ranks.locator(`[data-rank="${rank}"]`)
  await page.clock.fastForward(1150)
  await expect(rankTile(3)).toHaveAttribute('data-revealed', 'true')
  await expect(rankTile(1)).toHaveAttribute('data-revealed', 'false')
  await expect(rankTile(1)).not.toContainText('Cakrawala')

  await page.clock.fastForward(1600)
  await expect(rankTile(2)).toHaveAttribute('data-revealed', 'true')

  await page.clock.fastForward(2150)
  await expect(rankTile(1)).toHaveAttribute('data-revealed', 'true')
  await expect(ceremony.getByRole('heading', { name: /Cakrawala Juara 1!/ })).toBeVisible()
  await expect(ranks).not.toContainText('Bagas')

  await page.screenshot({ path: testInfo.outputPath('selebrasi-juara.png'), animations: 'disabled' })

  await ceremony.getByRole('button', { name: 'Lanjut ke Rekap & Papan' }).click()
  await expect(ceremony).toHaveCount(0)

  // Rekap memuat skor akhir seluruh tim.
  await expect(page.getByRole('heading', { name: 'Cakrawala menang!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Acak Petak', exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Cakrawala menang!' })).toContainText('700 poin')
  await expect(page.getByRole('list', { name: 'Skor akhir semua tim' }).getByRole('listitem')).toHaveCount(4)
  await page.screenshot({ path: testInfo.outputPath('rekap.png'), animations: 'disabled' })

  // Uji Putar Selebrasi -> Lewati Animasi -> cek responsif HP 390x844 -> Reload tetap di Rekap
  await page.getByRole('button', { name: 'Putar Selebrasi' }).click()
  await expect(ceremony).toBeVisible()
  await ceremony.getByRole('button', { name: /Lewati Animasi/ }).click()
  await expect(ceremony.getByRole('heading', { name: /Cakrawala Juara 1!/ })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await ceremony.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('selebrasi-hp.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 1366, height: 768 })
  await ceremony.getByRole('button', { name: 'Lanjut ke Rekap & Papan' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Cakrawala menang!' })).toBeVisible()
  await expect(page.locator('.pk-victory')).toHaveCount(0)

  await page.getByRole('button', { name: 'Main lagi' }).click()
  await expect(page.getByRole('button', { name: 'Mulai permainan' })).toBeVisible()
})

test('browser Back asks before leaving an unfinished demo board', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.addInitScript(() => { Math.random = () => 0.9999 })
  await page.clock.install()
  await page.goto(demoPath)
  await expect(page.getByRole('heading', { name: 'Mystery Board' })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai permainan' }).click()
  await expect(page.getByRole('heading', { name: 'Papan segera dibuka' })).toBeVisible()
  await page.clock.fastForward(2700)
  await expect(page.getByRole('region', { name: 'Papan permainan' })).toBeVisible()

  await page.goBack()
  const dialog = page.getByRole('dialog', { name: 'Akhiri permainan ini?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Lanjut bermain' }).click()
  await expect(page.getByRole('region', { name: 'Papan permainan' })).toBeVisible()

  await page.goBack()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Akhiri permainan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Mystery Board' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai permainan' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Papan permainan' })).toHaveCount(0)
})

test('panggung 20 petak muat satu layar di laptop 1366x768 dan cover serta soal rapi di HP 390x844', async ({ page }, testInfo) => {
  await mockUi(page, 'guest')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => { Math.random = () => 0.9999 })
  await page.clock.install()
  await page.goto(demoPath)
  await expect(page.getByRole('heading', { name: 'Mystery Board' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai permainan' })).toBeInViewport()
  expect(await page.locator('.pk-stage').evaluate(stage => stage.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('cover-hp.png'), animations: 'disabled' })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.getByRole('button', { name: 'Atur Tim, Siswa & Petak' }).click()
  const setupDialog = page.getByRole('dialog', { name: 'Atur Tim, Siswa & Petak' })
  await setupDialog.getByLabel('Jumlah tim').selectOption('4')
  await setupDialog.getByLabel('Soal per tim / babak').selectOption('5')
  await setupDialog.getByRole('radio', { name: 'Santai' }).check()
  await setupDialog.getByRole('button', { name: 'Mulai permainan' }).click()
  await page.getByRole('button', { name: 'Lewati hitung mundur' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const callout = page.getByRole('region', { name: 'Panggilan giliran' })
  await expect(callout.getByRole('button', { name: 'Siap · Acak Petak' })).toBeInViewport({ ratio: 1 })
  await expect(callout.getByRole('button', { name: 'Lihat papan' })).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.pk-stage').evaluate(stage => stage.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('panggilan-giliran-hp.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Sesi baru', exact: true }).click()
  const resetDialog = page.getByRole('dialog', { name: 'Mulai sesi baru?' })
  await expect(resetDialog).toBeVisible()
  await expect(callout).toHaveCount(0)
  await resetDialog.getByRole('button', { name: 'Batal' }).click()
  await expect(callout.getByRole('button', { name: 'Siap · Acak Petak' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(callout).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Acak Petak', exact: true })).toBeFocused()
  await page.setViewportSize({ width: 1366, height: 768 })

  await expect(page.getByRole('img', { name: 'Papan 20 petak, 20 belum dijawab' })).toBeVisible()
  const controls = await page.getByRole('region', { name: 'Giliran', exact: true }).boundingBox()
  const board = await page.getByRole('region', { name: 'Papan permainan' }).boundingBox()
  expect(controls && board && controls.y + controls.height <= board.y).toBe(true)
  const desktopFit = await page.locator('.pk-stage').evaluate(stage => ({
    scrollHeight: stage.scrollHeight,
    clientHeight: stage.clientHeight,
    scrollWidth: stage.scrollWidth,
    clientWidth: stage.clientWidth,
  }))
  expect(desktopFit.scrollWidth).toBeLessThanOrEqual(desktopFit.clientWidth + 1)
  expect(desktopFit.scrollHeight).toBeLessThanOrEqual(desktopFit.clientHeight + 2)
  await page.screenshot({ path: testInfo.outputPath('papan-20-laptop.png'), animations: 'disabled' })

  await page.setViewportSize({ width: 390, height: 844 })
  await drawQuestion(page)
  await expect(page.getByText('Petak biasa 01')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button')).toHaveCount(4)
  await expect(page.locator('.pk-bomb-mascot')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Planet manakah yang dikenal sebagai Planet Merah?' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.pk-stage').evaluate(stage => stage.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('soal-hp.png'), animations: 'disabled' })
  await answer(page, 'C Mars')
  await expect(page.getByRole('status').filter({ hasText: 'Jawaban benar!' })).toContainText('+100')
})

test('Web Audio synth aktif saat Mulai, memutar musik bom tegang, dan berhenti saat dibisukan', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.addInitScript(() => {
    Math.random = () => 0.9999
    let contexts = 0
    let oscillators = 0
    Object.assign(window, { quizSynthStats: () => ({ contexts, oscillators }) })
    const NativeAudio = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    class InstrumentedAudio extends NativeAudio {
      constructor() {
        super()
        contexts += 1
      }
      override createOscillator() {
        oscillators += 1
        return super.createOscillator()
      }
    }
    window.AudioContext = InstrumentedAudio
  })
  const stats = () => page.evaluate(() => (window as Window & { quizSynthStats?: () => { contexts: number; oscillators: number } }).quizSynthStats?.() ?? { contexts: 0, oscillators: 0 })

  await page.clock.install()
  await page.goto(demoPath)
  expect((await stats()).contexts).toBe(0)

  await page.getByRole('button', { name: 'Mulai permainan' }).click()
  await expect.poll(async () => (await stats()).contexts).toBe(1)
  await expect.poll(async () => (await stats()).oscillators).toBeGreaterThan(0)
  await finishCountdown(page)

  // Membuka petak bom memicu musik tegang sebelum dimatikan
  const beforeBomb = (await stats()).oscillators
  await drawQuestion(page)
  await expect.poll(async () => (await stats()).oscillators).toBeGreaterThan(beforeBomb)

  await page.getByRole('button', { name: 'Matikan suara' }).click()
  await expect(page.getByRole('button', { name: 'Nyalakan suara' })).toHaveAttribute('aria-pressed', 'false')
  const countAfterMute = (await stats()).oscillators

  await answer(page, 'A Risiko')
  await expect(page.getByRole('status').filter({ hasText: 'Bom padam!' })).toContainText('+150')
  expect((await stats()).oscillators).toBe(countAfterMute)
})
