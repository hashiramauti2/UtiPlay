import { describe, expect, it } from 'vitest'
import type { UtiPlayPack } from '../services/utiplay-api'
import { selectInitialPack } from '../games/word-pull/pack-selection'

const packs: UtiPlayPack[] = [
  { slug: 'system-pack', name: 'System', description: null, source: 'system', prompt_count: 20, visual_ready_count: 20, pilot_ready: true },
  { slug: 'teacher-pack', name: 'Teacher', description: null, source: 'own', prompt_count: 10, visual_ready_count: 10, pilot_ready: true },
]

describe('Word Pull pack selection', () => {
  it('keeps an empty catalog empty instead of inventing a fallback', () => {
    expect(selectInitialPack([], null)).toEqual({ selectedPack: '', state: 'empty' })
  })

  it('treats a catalog with only unready packs as empty', () => {
    expect(selectInitialPack([{ ...packs[0], pilot_ready: false }], null)).toEqual({ selectedPack: '', state: 'empty' })
  })

  it('selects the first authorized pack only when no preselection was requested', () => {
    expect(selectInitialPack(packs, null)).toEqual({ selectedPack: 'system-pack', state: 'ready' })
  })

  it('preselects an exact authorized slug', () => {
    expect(selectInitialPack(packs, 'teacher-pack')).toEqual({ selectedPack: 'teacher-pack', state: 'ready' })
  })

  it('does not silently replace an unavailable preselection', () => {
    expect(selectInitialPack(packs, 'another-teacher-pack')).toEqual({ selectedPack: '', state: 'missing' })
  })
})
