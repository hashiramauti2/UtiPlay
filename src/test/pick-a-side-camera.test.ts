import { describe, expect, it, vi } from 'vitest'
import { stopMediaStream } from '../games/pick-a-side/use-camera-stream'

describe('Pick A Side camera cleanup', () => {
  it('stops every media track', () => {
    const first = { stop: vi.fn() }
    const second = { stop: vi.fn() }
    const stream = { getTracks: () => [first, second] } as unknown as MediaStream

    stopMediaStream(stream)

    expect(first.stop).toHaveBeenCalledOnce()
    expect(second.stop).toHaveBeenCalledOnce()
  })

  it('accepts a missing stream during fallback cleanup', () => {
    expect(() => stopMediaStream(null)).not.toThrow()
  })
})
