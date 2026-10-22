import { expect, it } from 'vitest'
import { arenaDuration, readArcadeCatalogFilters } from '../games/arcade/arena'

it('restores shareable filters and rejects unknown mode or invalid pagination', () => {
  expect(readArcadeCatalogFilters('?mode=sprint&subject=IPA&search=Planet&page=2')).toEqual({ mode: 'sprint', subject: 'IPA', search: 'Planet', page: 2 })
  expect(readArcadeCatalogFilters('?mode=bogus&page=-10')).toEqual({ mode: 'all', subject: 'Semua', search: '', page: 1 })
})
it('labels shared time separately from per-question time and legacy behavior', () => {
  expect(arenaDuration()).toBe('Waktu per soal')
  expect(arenaDuration({ mode: 'sprint', seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 })).toBe('3 menit total')
  expect(arenaDuration({ mode: 'staged', seconds: 90, bonusSeconds: 10, bonusCapSeconds: 60 })).toBe('1 menit 30 detik / babak')
})
