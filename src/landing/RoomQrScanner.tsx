import { useEffect, useRef, useState } from 'react'
import { GameDialog } from '../games/shared/GameDialog'
import { scannedRoom, type ScannedRoom } from '../services/room-links'
import '../games/shared/game-viewport.css'

export function RoomQrScanner({ onClose, onRead }: { onClose: () => void; onRead: (result: ScannedRoom) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [message, setMessage] = useState('Menyiapkan kamera…')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const preview = video.current
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    let active = true
    let stream: MediaStream | undefined
    let timer: number | undefined

    const stop = () => {
      active = false
      window.clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
      if (preview) preview.srcObject = null
    }

    const start = async () => {
      if (!active) return
      if (!preview || !context || !navigator.mediaDevices?.getUserMedia) {
        setMessage('Kamera tidak tersedia. Kamu bisa memasukkan PIN secara manual.')
        setFailed(true)
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        if (!active) { stop(); return }
        preview.srcObject = stream
        await preview.play()
        const { default: decode } = await import('jsqr')
        if (!active) return
        setMessage('Arahkan kamera ke QR di layar guru atau temanmu.')

        const scan = () => {
          if (!active) return
          if (context && preview.videoWidth && preview.readyState >= 2) {
            const scale = Math.min(1, 720 / Math.max(preview.videoWidth, preview.videoHeight))
            canvas.width = Math.round(preview.videoWidth * scale)
            canvas.height = Math.round(preview.videoHeight * scale)
            context.drawImage(preview, 0, 0, canvas.width, canvas.height)
            const image = context.getImageData(0, 0, canvas.width, canvas.height)
            const qr = decode(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
            if (qr) {
              const room = scannedRoom(qr.data, window.location.origin)
              if (room) { stop(); onRead(room); return }
              setMessage('QR ini bukan kode gabung UtiPlay. Coba arahkan ke QR room.')
            }
          }
          timer = window.setTimeout(scan, 180)
        }
        scan()
      } catch (error) {
        if (!active) return
        stop()
        setFailed(true)
        setMessage(error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Izin kamera ditolak. Kamu bisa memasukkan PIN secara manual.'
          : 'Pemindai belum bisa dibuka. Kamu bisa memasukkan PIN secara manual.')
      }
    }

    void Promise.resolve().then(start)
    return stop
  }, [onRead])

  return <GameDialog title="Scan QR" onClose={onClose} footer={<button type="button" className="ui-button" onClick={onClose}>Masukkan PIN</button>}>
    <div className="join-scanner">
      <video ref={video} playsInline muted autoPlay hidden={failed} aria-label="Pratinjau kamera" />
      <p role="status">{message}</p>
    </div>
  </GameDialog>
}
