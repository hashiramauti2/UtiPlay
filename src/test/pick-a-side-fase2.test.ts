import { describe, expect, it } from 'vitest'
import { mapCameraError } from '../games/pick-a-side/use-camera-stream'

describe('Pick A Side Fase 2 camera error mapping', () => {
  it('maps NotAllowedError to denied status with Indonesian guidance', () => {
    const error = new DOMException('Permission denied', 'NotAllowedError')
    const mapped = mapCameraError(error)
    expect(mapped.status).toBe('denied')
    expect(mapped.message).toContain('Izin kamera belum diberikan')
  })

  it('maps NotFoundError to unavailable status', () => {
    const error = new DOMException('Device not found', 'NotFoundError')
    const mapped = mapCameraError(error)
    expect(mapped.status).toBe('unavailable')
    expect(mapped.message).toContain('Kamera tidak ditemukan')
  })

  it('maps NotReadableError to error status with hardware in-use message', () => {
    const error = new DOMException('Could not start video source', 'NotReadableError')
    const mapped = mapCameraError(error)
    expect(mapped.status).toBe('error')
    expect(mapped.message).toContain('Kamera sedang dipakai aplikasi lain')
  })

  it('maps OverconstrainedError to error status with settings message', () => {
    const error = new DOMException('Overconstrained', 'OverconstrainedError')
    const mapped = mapCameraError(error)
    expect(mapped.status).toBe('error')
    expect(mapped.message).toContain('resolusi atau pengaturan yang diminta')
  })

  it('maps unknown errors to generic actionable error message', () => {
    const mapped = mapCameraError(new Error('Unknown crash'))
    expect(mapped.status).toBe('error')
    expect(mapped.message).toContain('Kamera belum dapat digunakan')
  })
})
