import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { GameDialog } from '../games/shared/GameDialog'
import type { ArcadePack } from '../games/arcade/engine'
import { Icon } from '../ui/Icon'

const PHONE_PRESETS = [
  { id: 'standard', label: 'HP (390×844)', width: 390, height: 844 },
  { id: 'compact', label: 'HP Kecil (360×640)', width: 360, height: 640 },
] as const

type PresetId = typeof PHONE_PRESETS[number]['id']

/** Renders an Arcade preview pack inside a same-origin phone-sized iframe so mobile CSS media queries apply accurately. */
export function ArcadePhonePreviewDialog({
  pack,
  title,
  onClose,
}: {
  pack: ArcadePack
  title: string
  onClose: () => void
}) {
  const [presetId, setPresetId] = useState<PresetId>('standard')
  const [nonce, setNonce] = useState(1)
  const [scale, setScale] = useState(1)
  const stageRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const preset = PHONE_PRESETS.find((item) => item.id === presetId) ?? PHONE_PRESETS[0]

  const sendPayload = useCallback(() => {
    const target = iframeRef.current?.contentWindow
    if (!target) return
    target.postMessage(
      { type: 'utiplay:arcade-preview', pack, startImmediately: true, nonce },
      window.location.origin,
    )
  }, [pack, nonce])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return
      if (event.data?.type === 'utiplay:arcade-preview-ready') sendPayload()
      if (event.data?.type === 'utiplay:arcade-preview-exit') onClose()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [sendPayload, onClose])

  useEffect(() => {
    sendPayload()
  }, [sendPayload])

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const updateScale = () => {
      const widthScale = (stage.clientWidth - 8) / preset.width
      const heightScale = (stage.clientHeight - 8) / preset.height
      if (!Number.isFinite(widthScale) || !Number.isFinite(heightScale)) return
      setScale(Math.max(0.35, Math.min(1, widthScale, heightScale)))
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [preset.width, preset.height])

  return <GameDialog title={title} onClose={onClose} autoFocusClose={false}>
    <div className="arcade-phone-preview">
      <div className="arcade-phone-preview-bar">
        <div className="arcade-phone-presets" role="group" aria-label="Ukuran layar HP">
          {PHONE_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="studio-button"
              aria-pressed={presetId === item.id}
              onClick={() => setPresetId(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="studio-button"
          data-dialog-autofocus
          onClick={() => setNonce((value) => value + 1)}
        >
          <Icon name="refresh" />
          <span>Muat ulang</span>
        </button>
      </div>
      <div ref={stageRef} className="arcade-phone-stage">
        <div
          className="arcade-phone-bezel"
          style={{
            width: `${Math.round(preset.width * scale)}px`,
            height: `${Math.round(preset.height * scale)}px`,
          }}
        >
          <iframe
            ref={iframeRef}
            title={`Pratinjau HP ${preset.width}×${preset.height}`}
            src="/arcade/phone-preview?game=arcade&view=preview-frame"
            onLoad={sendPayload}
            style={{
              width: `${preset.width}px`,
              height: `${preset.height}px`,
              transform: `scale(${scale})`,
            }}
          />
        </div>
      </div>
    </div>
  </GameDialog>
}
