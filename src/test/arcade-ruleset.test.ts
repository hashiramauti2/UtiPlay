import { describe, expect, it } from 'vitest'
import { ACCURACY_RULESET, isAccuracyRuleset } from '../games/arcade/ranking-time'
import { ARCADE_RULESET, MEMORY_MISTAKE_MS, MEMORY_MISTAKE_POINTS } from '../games/arcade/engine'

describe('Arcade ruleset helpers', () => {
  it('treats v6 and v7 as accuracy rulesets, keeps older rulesets separate, and exposes the Memory penalty', () => {
    expect(ACCURACY_RULESET).toBe('arcade.competitive.v7')
    expect(ARCADE_RULESET).toBe('arcade.practice.v6')
    expect(isAccuracyRuleset('arcade.competitive.v7')).toBe(true)
    expect(isAccuracyRuleset('arcade.competitive.v6')).toBe(true)
    expect(isAccuracyRuleset('arcade.competitive.v5')).toBe(false)
    expect(isAccuracyRuleset(null)).toBe(false)
    expect([MEMORY_MISTAKE_POINTS, MEMORY_MISTAKE_MS]).toEqual([10, 2000])
  })
})
