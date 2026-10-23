import { describe, expect, it } from 'vitest'
import { SAMPLE_ARCADE_PACK, validateArcadePack } from '../games/arcade/engine'
import { ARCADE_COVERS, validateArcadeCover } from '../games/arcade/covers'
import { draftOf, packOf } from '../studio/arcade-draft'

describe('Arcade covers', () => {
  it('keeps existing packages compatible and preserves selected covers through the editor', () => {
    expect(validateArcadePack({ ...SAMPLE_ARCADE_PACK, cover: undefined }).cover).toBeUndefined()
    for (const { id: preset } of ARCADE_COVERS) {
      const cover = { preset, image: 'https://api.example.test/storage/arcade/cover.webp' }
      expect(packOf(draftOf({ ...SAMPLE_ARCADE_PACK, cover })).cover).toEqual(cover)
    }
  })
  it('preserves uploaded raster data while rejecting active and invalid sources', () => {
    expect(validateArcadeCover({ preset: 'cards', image: 'data:image/png;base64,aGVsbG8=' })).toEqual({ preset: 'cards', image: 'data:image/png;base64,aGVsbG8=' })
    for (const image of ['javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zy8+', 'file:///cover.png', 'https://user:password@example.test/cover.png']) expect(() => validateArcadeCover({ preset: 'cards', image })).toThrow()
    expect(() => validateArcadeCover({ preset: 'unavailable' })).toThrow()
  })
})
