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

  const currentStreamRef = useRef<MediaStream | null>(null)
  const requestVersion = useRef(0)
  const mounted = useRef(true)

  const release = useCallback(() => {
    requestVersion.current++
    stopMediaStream(currentStreamRef.current)
    currentStreamRef.current = null
  }, [])

  const stop = useCallback(() => {
    release()
    setStream(null)
    setActiveDeviceId(null)
    setStatus('idle')
    setMessage(null)
  }, [release])

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return []
    const version = requestVersion.current
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = allDevices.filter((device) => device.kind === 'videoinput')
      if (mounted.current && version === requestVersion.current) setDevices(videoDevices)
      return videoDevices
    } catch {
      return []
    }
  }, [])

  const start = useCallback(async (targetDeviceId?: string): Promise<boolean> => {
    if (!mounted.current) return false
    release()
    const version = requestVersion.current
    setStream(null)
    setActiveDeviceId(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      setMessage('Browser ini tidak menyediakan akses kamera.')
      return false
    }

    setStatus('requesting')
    setMessage(null)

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
      if (!mounted.current || version !== requestVersion.current) {
        stopMediaStream(nextStream)
        return false
      }
      currentStreamRef.current = nextStream
      setStream(nextStream)
      setStatus('streaming')
      setMessage(null)

      const videoTrack = nextStream.getVideoTracks()[0]
      if (videoTrack) {
        const settings = videoTrack.getSettings()
        setActiveDeviceId(settings.deviceId || targetDeviceId || null)
        videoTrack.addEventListener('ended', () => {
          if (!mounted.current || currentStreamRef.current !== nextStream) return
          setStatus('ended')
          setMessage('Kamera terputus atau dinonaktifkan. Pilih kamera lain atau lanjut tanpa kamera.')
        }, { once: true })
      }

      // Refresh devices list once permission is granted so device labels are available
      await refreshDevices()
      return mounted.current && version === requestVersion.current && currentStreamRef.current === nextStream
    } catch (error) {
      if (!mounted.current || version !== requestVersion.current) return false
      const failure = mapCameraError(error)
      setStatus(failure.status)
      setMessage(failure.message)
      return false
    }
  }, [refreshDevices, release])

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
    mounted.current = true
    window.addEventListener('pagehide', stop)
    return () => {
      mounted.current = false
      window.removeEventListener('pagehide', stop)
      release()
    }
  }, [release, stop])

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
