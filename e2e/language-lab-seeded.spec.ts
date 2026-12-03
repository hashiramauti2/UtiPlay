import { expect, test } from '@playwright/test'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

test.skip(process.env.E2E_SPEAKQUEST_SEEDED !== '1', 'Memerlukan API lokal yang sudah dimigrasi, di-seed, dan SpeakQuest berstatus publik.')

for (const width of [320, 1440]) {
  test('database starter topics render and open without fixtures at ' + width, async ({ page, request }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const response = await request.get(API + '/api/v1/utiplay/language-lab/catalog')
    expect(response.ok()).toBeTruthy()
    const catalog = await response.json()
    expect(catalog.data.filter((pack: { starter: boolean }) => pack.starter)).toHaveLength(4)
    await page.goto('/?game=language-lab')
    await expect(page.locator('.ll-material')).toHaveCount(catalog.data.length, { timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Mulai Greetings & Introductions', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Mulai Greetings & Introductions', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'test-results/language-lab/seeded-lobby-' + width + '.png' })
    await page.getByRole('button', { name: 'Mulai Greetings & Introductions', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Greetings & Introductions', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Hello and goodbye', exact: true })).toBeVisible()
    const heading = page.getByRole('heading', { name: 'Hello and goodbye', exact: true })
    expect(await heading.evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(150)
    await expect(page.getByRole('button', { name: 'Terkunci' })).toHaveCount(4)
    await expect(page.getByRole('link', { name: 'Masuk untuk berlatih', exact: true })).toBeVisible()
    await page.screenshot({ path: 'test-results/language-lab/seeded-journey-' + width + '.png' })
    expect(await page.locator('.ll-shell').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  })
}
