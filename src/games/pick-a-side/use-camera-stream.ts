import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraStatus = 'idle' | 'requesting' | 'streaming' | 'denied' | 'unavailable' | 'error' | 'ended'

export function stopMediaStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop())
}

export function mapCameraError(error: unknown): { status: CameraStatus; message: string } {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return { status: 'denied', message: 'Izin kamera belum diberikan.' }
    }
    if (error.name === 'NotFoundError') {
      return { status: 'unavailable', message: 'Kamera tidak ditemukan pada perangkat ini.' }
    }
    if (error.name === 'NotReadableError') {
      return { status: 'error', message: 'Kamera sedang dipakai aplikasi lain atau tidak dapat dibaca.' }
    }
    if (error.name === 'OverconstrainedError') {
      return { status: 'error', message: 'Kamera tidak mendukung resolusi atau pengaturan yang diminta.' }
    }
  }
  return { status: 'error', message: 'Kamera belum dapat digunakan. Coba lagi, pilih kamera lain, atau lanjut tanpa kamera.' }
}

export function useCameraStream() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null)

  // Ref to hold the current active stream for race-free cleanup
  const currentStreamRef = useRef<MediaStream | null>(null)

  const stop = useCallback(() => {
    if (currentStreamRef.current) {
      stopMediaStream(currentStreamRef.current)
      currentStreamRef.current = null
    }
    setStream(null)
    setActiveDeviceId(null)
    setStatus('idle')
    setMessage(null)
  }, [])

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return []
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = allDevices.filter((device) => device.kind === 'videoinput')
      setDevices(videoDevices)
      return videoDevices
    } catch {
      return []
    }
  }, [])

  const start = useCallback(async (targetDeviceId?: string): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      setMessage('Browser ini tidak menyediakan akses kamera.')
      return false
    }

    setStatus('requesting')
    setMessage(null)

    // Stop current stream before acquiring the new one to prevent hardware busy errors
    if (currentStreamRef.current) {
      stopMediaStream(currentStreamRef.current)
      currentStreamRef.current = null
      setStream(null)
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 24, max: 30 },
          ...(targetDeviceId ? { deviceId: { exact: targetDeviceId } } : {}),
        },
      }

      const nextStream = await navigator.mediaDevices.getUserMedia(constraints)
      currentStreamRef.current = nextStream
      setStream(nextStream)
      setStatus('streaming')
      setMessage(null)

      const videoTrack = nextStream.getVideoTracks()[0]
      if (videoTrack) {
        const settings = videoTrack.getSettings()
        setActiveDeviceId(settings.deviceId || targetDeviceId || null)
        videoTrack.addEventListener('ended', () => {
          setStatus('ended')
          setMessage('Kamera terputus atau dinonaktifkan. Pilih kamera lain atau lanjut tanpa kamera.')
        }, { once: true })
      }

      // Refresh devices list once permission is granted so device labels are available
      await refreshDevices()
      return true
    } catch (error) {
      const failure = mapCameraError(error)
      setStatus(failure.status)
      setMessage(failure.message)
      return false
    }
  }, [refreshDevices])

  const switchDevice = useCallback(async (newDeviceId: string): Promise<boolean> => {
    if (newDeviceId === activeDeviceId && status === 'streaming') return true
    return start(newDeviceId)
  }, [activeDeviceId, status, start])

  // Listen for device changes (hotplug / unplug of USB cameras)
  useEffect(() => {
    if (!navigator.mediaDevices?.addEventListener) return
    const handleDeviceChange = () => {
      void refreshDevices()
    }
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange)
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange)
    }
  }, [refreshDevices])

  // Handle pagehide and unmount
  useEffect(() => {
    const handlePageHide = () => {
      if (currentStreamRef.current) {
        stopMediaStream(currentStreamRef.current)
        currentStreamRef.current = null
      }
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      if (currentStreamRef.current) {
        stopMediaStream(currentStreamRef.current)
        currentStreamRef.current = null
      }
    }
  }, [])

  return {
    stream,
    status,
    message,
    devices,
    activeDeviceId,
    start,
    stop,
    switchDevice,
    refreshDevices,
  }
}
