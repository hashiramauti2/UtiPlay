import { useCallback, useEffect, useState } from 'react'

export type CameraStatus = 'idle' | 'requesting' | 'streaming' | 'denied' | 'unavailable' | 'error' | 'ended'

export function stopMediaStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}

function cameraFailure(error: unknown): { status: CameraStatus; message: string } {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return { status: 'denied', message: 'Izin kamera belum diberikan.' }
    if (error.name === 'NotFoundError') return { status: 'unavailable', message: 'Kamera tidak ditemukan pada perangkat ini.' }
    if (error.name === 'NotReadableError') return { status: 'error', message: 'Kamera sedang dipakai aplikasi lain atau tidak dapat dibaca.' }
    if (error.name === 'OverconstrainedError') return { status: 'error', message: 'Kamera tidak mendukung pengaturan yang diminta.' }
  }
  return { status: 'error', message: 'Kamera belum dapat digunakan. Coba lagi atau lanjut tanpa kamera.' }
}

export function useCameraStream() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])

  const stop = useCallback(() => {
    setStream((current) => {
      stopMediaStream(current)
      return null
    })
    setStatus('idle')
  }, [])

  const start = useCallback(async (deviceId?: string): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      setMessage('Browser ini tidak menyediakan akses kamera.')
      return false
    }

    setStatus('requesting')
    setMessage(null)
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 24, max: 30 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
      })
      setStream((current) => {
        stopMediaStream(current)
        return next
      })
      next.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => setStatus('ended'), { once: true })
      })
      setStatus('streaming')
      const available = await navigator.mediaDevices.enumerateDevices().catch(() => [])
      setDevices(available.filter((device) => device.kind === 'videoinput'))
      return true
    } catch (error) {
      const failure = cameraFailure(error)
      setStatus(failure.status)
      setMessage(failure.message)
      return false
    }
  }, [])

  useEffect(() => {
    const handlePageHide = () => stopMediaStream(stream)
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      stopMediaStream(stream)
    }
  }, [stream])

  return { stream, status, message, devices, start, stop }
}

