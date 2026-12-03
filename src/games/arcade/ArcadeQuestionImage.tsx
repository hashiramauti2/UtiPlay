import { useLayoutEffect, useRef, useState } from 'react'
import { useElementSize } from '../shared/use-element-size'
import { ReadMore } from './ArenaContent'
import './arcade-image-zoom.css'

const fitZoom = 100

export function ArcadeQuestionImage({ src, alt, title, className }: { src: string; alt: string; title: string; className: string }) {
  const [failed, setFailed] = useState(false)
  return <div className={`ap-picture ${className}`}>
    <div className="am-quiz-image">{failed ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <>
      <img src={src} alt={alt} onError={() => setFailed(true)} />
      <div className="ap-image-inspect">
        <ReadMore title={title} label="Lihat gambar"><ArcadeImageZoom src={src} alt={alt} /></ReadMore>
      </div>
    </>}</div>
  </div>
}

function ArcadeImageZoom({ src, alt }: { src: string; alt: string }) {
  const [stageRef, stage] = useElementSize<HTMLDivElement>()
  const scrollRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const center = useRef<{ x: number; y: number } | null>(null)
  const [natural, setNatural] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(fitZoom)
  const [failed, setFailed] = useState(false)
  const ready = !failed && natural.width > 0 && natural.height > 0 && stage.width > 0 && stage.height > 0
  const scale = ready ? Math.min(stage.width / natural.width, stage.height / natural.height) * zoom / fitZoom : 0

  function changeZoom(next: number) {
    const scroll = scrollRef.current
    const image = imageRef.current
    if (next === zoom || !scroll || !image || !ready) return
    const { width, height } = image.getBoundingClientRect()
    center.current = {
      x: (scroll.scrollLeft + scroll.clientWidth / 2 - image.offsetLeft) / width,
      y: (scroll.scrollTop + scroll.clientHeight / 2 - image.offsetTop) / height,
    }
    setZoom(next)
  }

  useLayoutEffect(() => {
    const scroll = scrollRef.current
    const image = imageRef.current
    const anchor = center.current
    if (!scroll || !image || !anchor) return
    const { width, height } = image.getBoundingClientRect()
    scroll.scrollTo(
      image.offsetLeft + width * anchor.x - scroll.clientWidth / 2,
      image.offsetTop + height * anchor.y - scroll.clientHeight / 2,
    )
    center.current = null
  }, [zoom])

  return <div className="ap-image-zoom">
    <div className="ap-image-zoom-stage" ref={stageRef}>
      <div ref={scrollRef} className="ap-image-zoom-window arcade-scrollbar" tabIndex={0} role="region" aria-label="Gambar yang dapat digeser">
        {failed ? <p role="alert">Gambar belum dapat dimuat.</p> : <img
          ref={imageRef} src={src} alt={alt} draggable={false}
          onLoad={({ currentTarget: image }) => setNatural({ width: image.naturalWidth, height: image.naturalHeight })}
          onError={() => setFailed(true)}
          style={{ width: natural.width * scale, height: natural.height * scale }}
        />}
      </div>
    </div>
    <div className="ap-image-zoom-controls">
      <label>Zoom <input type="range" aria-label="Tingkat zoom gambar" aria-valuetext={`${zoom}%`} min={fitZoom} max={400} step={25} value={zoom} disabled={!ready} onChange={event => changeZoom(event.currentTarget.valueAsNumber)} /></label>
      <output aria-hidden="true">{zoom}%</output>
      <button type="button" className="ap-read-button" disabled={!ready || zoom === fitZoom} onClick={() => changeZoom(fitZoom)}>Pas layar</button>
    </div>
  </div>
}
