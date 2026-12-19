import { expect, type Page } from '@playwright/test'
import { QUESTION_LABELS, SAMPLE_ARCADE_PACK, type ArcadeQuestion } from '../../src/games/arcade/engine'

export async function fillArcadeQuestion(page: Page, number: number, question: ArcadeQuestion) {
  await openArcadeProperties(page, number)
  await page.getByLabel(`Judul soal ${number}`, { exact: true }).fill(question.title)
  await closeArcadeProperties(page)
  switch (question.type) {
    case 'word-search':
      await page.getByLabel(`Tingkat soal ${number}`, { exact: true }).selectOption(question.difficulty)
      await page.getByLabel(`Daftar kata soal ${number}`, { exact: true }).fill(question.words.join('\n'))
      break
    case 'multiple-choice': case 'image-quiz': case 'audio-quiz':
      await page.getByLabel(`Pertanyaan soal ${number}`, { exact: true }).fill(question.prompt)
      while (await page.locator('.arcade-answer-card').count() > question.options.length) {
        const letter = String.fromCharCode(64 + await page.locator('.arcade-answer-card').count())
        await page.getByRole('button', { name: `Hapus pilihan ${letter} soal ${number}`, exact: true }).click()
      }
      for (const [i, option] of question.options.entries()) await page.getByLabel(`Pilihan ${'ABCD'[i]} soal ${number}`, { exact: true }).fill(option)
      await page.getByRole('radio', { name: `Jadikan pilihan ${'ABCD'[question.answer]} soal ${number} sebagai jawaban benar`, exact: true }).check()
      if (question.type === 'image-quiz') {
        await page.getByLabel(`URL gambar soal ${number}`, { exact: true }).fill(question.imageUrl!)
        await page.getByLabel(`Deskripsi gambar soal ${number}`, { exact: true }).fill(question.imageAlt!)
      }
      if (question.type === 'audio-quiz') await page.getByLabel(`Unggah audio soal ${number}`, { exact: true }).setInputFiles('public/assets/audio/arcade/beep.mp3')
      break
    case 'true-false':
      await page.getByLabel(`Pernyataan soal ${number}`, { exact: true }).fill(question.prompt)
      await page.getByRole('group', { name: `Tandai jawaban benar soal ${number}`, exact: true }).getByRole('button', { name: question.answer ? /^Benar/ : /^Salah/ }).click()
      break
    case 'memory': case 'matching':
      while (await page.getByLabel(/^Kiri pasangan \d+$/).count() < question.pairs.length) await page.getByRole('button', { name: 'Tambah pasangan', exact: true }).click()
      for (const [i, pair] of question.pairs.entries()) {
        await page.getByLabel(`Kiri pasangan ${i + 1}`, { exact: true }).fill(pair.left)
        await page.getByLabel(`Kanan pasangan ${i + 1}`, { exact: true }).fill(pair.right)
      }
      break
    case 'scramble':
      await page.getByLabel(`Kalimat benar soal ${number}`, { exact: true }).fill(question.tokens.join(' '))
      break
    case 'fill':
      await page.getByText('Jawaban berupa frasa', { exact: true }).click()
      await page.getByLabel(`Kalimat rumpang soal ${number} (format teks)`, { exact: true }).fill(question.sentence)
      await page.getByLabel(`Kata pengecoh soal ${number}`, { exact: true }).fill(question.distractors.join('\n'))
      break
    case 'grouping':
      for (const [i, group] of question.groups.entries()) {
        if (i >= 2) await page.getByRole('button', { name: 'Tambah kategori', exact: true }).click()
        await page.getByLabel(`Nama kategori ${i + 1}`, { exact: true }).fill(group.title)
        await page.getByLabel(`Item kategori ${i + 1}`, { exact: true }).fill(group.items.join(', '))
      }
      break
    case 'ordering': {
      await page.getByLabel(`Pertanyaan soal ${number}`, { exact: true }).fill(question.prompt)
      const rows = page.locator('.arcade-ordering-builder .studio-builder-row')
      while (await rows.count() < question.items.length) await page.getByRole('button', { name: 'Tambah item', exact: true }).click()
      for (const [i, item] of question.items.entries()) await rows.nth(i).locator('input').fill(item)
      break
    }
    case 'hotspot': {
      await page.getByLabel(`Pertanyaan soal ${number}`, { exact: true }).fill(question.prompt)
      await page.getByLabel(`URL gambar soal ${number}`, { exact: true }).fill(question.imageUrl!)
      await page.getByLabel(`Deskripsi gambar soal ${number}`, { exact: true }).fill(question.imageAlt!)
      const canvas = page.locator('.studio-hotspot-canvas')
      await expect(canvas.locator('img')).toBeVisible()
      await expect.poll(() => canvas.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
      for (const spot of question.spots) {
        const box = (await canvas.boundingBox())!
        await canvas.click({ position: { x: box.width * spot.x / 100, y: box.height * spot.y / 100 } })
      }
      const rows = page.locator('.studio-hotspot-rows .studio-builder-row')
      for (const [i, spot] of question.spots.entries()) await rows.nth(i).locator('input').fill(spot.label)
      break
    }
  }
}

export async function addArcadeQuestion(page: Page, question: ArcadeQuestion) {
  await page.getByRole('tab', { name: /^2 Soal/ }).click()
  await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
  await page.getByRole('dialog', { name: 'Tambah soal', exact: true }).getByRole('button', { name: 'Tambah soal ' + QUESTION_LABELS[question.type], exact: true }).click()
  const number = await page.locator('.arcade-question-numbers button').count()
  await fillArcadeQuestion(page, number, question)
}

export async function createSampleArcadeQuestions(page: Page) {
  for (const question of SAMPLE_ARCADE_PACK.questions) await addArcadeQuestion(page, question)
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
}

export async function openArcadeQuestion(page: Page, number: number) {
  await page.getByRole('tab', { name: /^2 Soal/ }).click()
  await showArcadeQuestionNumbers(page)
  await page.getByRole('navigation', { name: 'Daftar soal Arcade' }).getByRole('button', { name: new RegExp(`^Buka soal ${number} ·`) }).click()
}

export async function showArcadeQuestionNumbers(page: Page) {
  const drawer = page.getByRole('dialog', { name: 'Nomor soal', exact: true })
  const trigger = page.getByRole('button', { name: /^Buka daftar nomor soal/ })
  if (!await drawer.isVisible() && await trigger.isVisible()) await trigger.click()
}

export async function openArcadeFlow(page: Page) {
  const mode = page.getByLabel('Mode permainan', { exact: true })
  if (!await mode.isVisible()) await page.getByRole('button', { name: 'Ubah alur permainan', exact: true }).click()
  return mode
}

export async function closeArcadeFlow(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Atur alur permainan', exact: true })
  if (await dialog.isVisible()) await dialog.locator('footer').getByRole('button', { name: 'Selesai', exact: true }).click()
}

export async function setArcadeFlowMode(page: Page, mode: 'sprint' | 'staged' | 'learn') {
  await openArcadeFlow(page)
  await page.getByLabel('Mode permainan', { exact: true }).selectOption(mode)
  await closeArcadeFlow(page)
}

export async function openArcadeAccess(page: Page) {
  if (!await page.getByRole('button', { name: /^Jam mulai buka:/ }).isVisible()) {
    await page.getByRole('button', { name: 'Ubah akses & jadwal', exact: true }).click()
  }
}

export async function closeArcadeAccess(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Atur akses & jadwal', exact: true })
  if (await dialog.isVisible()) await dialog.locator('footer').getByRole('button', { name: 'Selesai', exact: true }).click()
}

export async function openArcadeCover(page: Page) {
  if (!await page.getByLabel('Unggah cover sendiri', { exact: true }).isVisible()) {
    await page.getByRole('button', { name: 'Ganti cover', exact: true }).click()
  }
}

export async function closeArcadeCover(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Cover paket', exact: true })
  if (await dialog.isVisible()) await dialog.locator('footer').getByRole('button', { name: 'Selesai', exact: true }).click()
}

export async function openArcadeProperties(page: Page, number: number) {
  if (!await page.getByLabel(`Judul soal ${number}`, { exact: true }).isVisible()) {
    await page.getByRole('button', { name: 'Properti soal', exact: true }).click()
  }
}

export async function closeArcadeProperties(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Properti soal', exact: true })
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Tutup detail', exact: true }).click()
}

export async function deleteArcadeQuestion(page: Page, number: number) {
  await openArcadeQuestion(page, number)
  await page.getByRole('button', { name: `Arsipkan soal ${number}`, exact: true }).click()
}
