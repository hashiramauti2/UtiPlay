import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../ui/Icon'
import { GameReadingContext } from '../shared/game-reading-context'
import { useElementSize } from '../shared/use-element-size'
import { ReadMore } from './ArenaContent'
import { arcadeImageAttributes } from './image-source'
import './arcade-image-zoom.css'

const fitZoom = 100

type ImageStatus = 'loading' | 'ready' | 'failed'

export function ArcadeQuestionImage({ source, alt, title, className = '', blur, controls }: {
  source: string; alt?: string; title: string; className?: string; blur?: string
  controls?: (ready: boolean) => ReactNode
}) {
  const { mediaRevision } = useContext(GameReadingContext)
  const [retry, setRetry] = useState(0)
  const request = `${mediaRevision}-${retry}`
  const [load, setLoad] = useState<{ request: string; status: ImageStatus }>()
  const status = load?.request === request ? load.status : 'loading'
  const image = arcadeImageAttributes(source, mediaRevision || retry ? request : undefined)
  const imageAlt = alt || title
  useEffect(() => {
    if (status !== 'loading') return
    const timer = window.setTimeout(() => setLoad({ request, status: 'failed' }), 10_000)
    return () => window.clearTimeout(timer)
  }, [request, status])

  return <div className={`ap-picture ${className}`}>
    <div className="am-quiz-image">
      {status !== 'failed' && <img key={request} crossOrigin={image.crossOrigin} src={image.src} alt={imageAlt} hidden={status === 'loading'} style={blur ? { filter: blur } : undefined}
        onLoad={() => setLoad({ request, status: 'ready' })} onError={() => setLoad({ request, status: 'failed' })} />}
      {status === 'loading' && <div className="ap-image-state"><p role="status">Memuat gambar…</p></div>}
      {status === 'failed' && <div className="ap-image-state">
        <p role="alert">Gambar belum dapat dimuat.</p>
        <button type="button" className="ap-read-button" onClick={() => setRetry(value => value + 1)}><Icon name="refresh" />Muat ulang gambar</button>
      </div>}
      {status === 'ready' && <div className="ap-image-inspect">
        <ReadMore title={title} label="Lihat gambar">{blur
          ? <img crossOrigin={image.crossOrigin} src={image.src} alt={imageAlt} style={{ filter: blur }} />
          : <ArcadeImageZoom image={image} alt={imageAlt} />}
        </ReadMore>
      </div>}
    </div>
    {controls?.(status === 'ready')}
  </div>
}

function ArcadeImageZoom({ image, alt }: { image: ReturnType<typeof arcadeImageAttributes>; alt: string }) {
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
          ref={imageRef} crossOrigin={image.crossOrigin} src={image.src} alt={alt} draggable={false}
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
