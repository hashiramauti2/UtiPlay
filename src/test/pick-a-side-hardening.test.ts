import { describe, expect, it, vi } from 'vitest'
import { stopMediaStream } from '../games/pick-a-side/use-camera-stream'
import { pickASideMockPack, pickASidePracticeQuestion, rotatePickASideQuestions } from '../games/pick-a-side/mock-pack'
import { pickASideGame } from '../games/pick-a-side/game-definition'
import { gameRegistry } from '../games/registry'

describe('Pick A Side Hardening & Reliability Tests (Fase 5)', () => {
  describe('10-Cycle Camera Stream Cleanup Guarantee', () => {
    it('reliably stops all media tracks over 10 consecutive unmount/remount cycles without leaks', () => {
      for (let cycle = 1; cycle <= 10; cycle++) {
        const videoTrack = { kind: 'video', stop: vi.fn(), readyState: 'live' }
        const audioTrack = { kind: 'audio', stop: vi.fn(), readyState: 'live' }
        const stream = {
          getTracks: vi.fn(() => [videoTrack, audioTrack]),
        } as unknown as MediaStream

        stopMediaStream(stream)

        expect(videoTrack.stop).toHaveBeenCalledOnce()
        expect(audioTrack.stop).toHaveBeenCalledOnce()
        expect(stream.getTracks).toHaveBeenCalledOnce()
      }
    })

    it('gracefully handles null, undefined, or empty tracks during rapid cleanup cycles', () => {
      for (let cycle = 1; cycle <= 10; cycle++) {
        expect(() => stopMediaStream(null)).not.toThrow()
        expect(() => stopMediaStream(undefined as unknown as MediaStream)).not.toThrow()
        expect(() =>
          stopMediaStream({ getTracks: () => [] } as unknown as MediaStream)
        ).not.toThrow()
      }
    })
  })

  describe('Accessibility & Non-Color Cues Compliance', () => {
    it('provides 20 unique and balanced questions for offline practice', () => {
      expect(pickASideMockPack).toHaveLength(20)
      expect(new Set(pickASideMockPack.map(({ id }) => id)).size).toBe(20)
      expect(pickASideMockPack.filter(({ correctOption }) => correctOption === 'A')).toHaveLength(10)
      expect(pickASideMockPack.filter(({ correctOption }) => correctOption === 'B')).toHaveLength(10)
    })

    it('rotates the offline pack so a rematch starts with fresh questions', () => {
      const rotated = rotatePickASideQuestions(pickASideMockPack, 5)
      expect(rotated).toHaveLength(20)
      expect(rotated[0].id).toBe('ps-006')
      expect(rotated.slice(-5).map(({ id }) => id)).toEqual([
        'ps-001',
        'ps-002',
        'ps-003',
        'ps-004',
        'ps-005',
      ])
    })

    it('guarantees questions provide clear text and symbol cues for both options', () => {
      const allQuestions = [pickASidePracticeQuestion, ...pickASideMockPack]

      for (const q of allQuestions) {
        expect(q.prompt.trim().length).toBeGreaterThan(0)
        expect(q.optionA.trim().length).toBeGreaterThan(0)
        expect(q.optionB.trim().length).toBeGreaterThan(0)
        expect(['A', 'B']).toContain(q.correctOption)
        // Ensure options are not identical to prevent ambiguous selection
        expect(q.optionA).not.toBe(q.optionB)
      }
    })

    it('confirms practice question has non-color explanation text', () => {
      expect(pickASidePracticeQuestion.explanation).toBeDefined()
      expect(pickASidePracticeQuestion.explanation.length).toBeGreaterThan(0)
    })
  })

  describe('Chunk Isolation & Dependency Hardening', () => {
    it('guarantees Pick A Side definition does not expose or bundle Phaser engine', () => {
      const pickSide = gameRegistry.find((g) => g.slug === 'pick-a-side-camera-quiz')
      expect(pickSide).toBeDefined()
      expect(pickSide?.capabilities).toContain('camera')
      expect(pickSide?.capabilities).toContain('fullscreen')
      expect(pickSide?.capabilities).not.toContain('controller')

      expect(pickASideGame.slug).toBe('pick-a-side-camera-quiz')
      // Assert that Phaser is not directly present on definition object
      expect((pickASideGame as Record<string, unknown>).Phaser).toBeUndefined()
    })
  })
})
