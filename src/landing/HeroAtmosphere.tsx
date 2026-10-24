import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../ui/Icon'

// Fixed positions keep the scene stable across renders and spread out the loops.
const motes = Array.from({ length: 30 }, (_, index) => ({
  '--mote-x': `${8 + ((index * 31) % 87)}%`,
  '--mote-y': `${12 + ((index * 19) % 82)}%`,
  '--mote-size': `${2 + (index % 4)}px`,
  '--mote-drift': `${(index % 2 ? 1 : -1) * (14 + (index % 5) * 8)}px`,
  '--mote-duration': `${7 + (index % 7) * 1.3}s`,
  '--mote-delay': `${-index * 1.7}s`,
}) as CSSProperties)

const sparkles = [
  [38, 19], [55, 36], [67, 12], [83, 28], [92, 48], [72, 71], [46, 80],
].map(([x, y], index) => ({
  '--spark-x': `${x}%`,
  '--spark-y': `${y}%`,
  '--spark-delay': `${-index * 1.1}s`,
}) as CSSProperties)

export function HeroAtmosphere() {
  const sceneRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !window.IntersectionObserver) return

    let inView = false
    const updatePlayback = () => {
      scene.dataset.running = String(inView && !document.hidden)
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio > .2
      updatePlayback()
    }, { threshold: .2 })

    observer.observe(scene)
    document.addEventListener('visibilitychange', updatePlayback)
    updatePlayback()

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', updatePlayback)
    }
  }, [])

  return <>
    <div ref={sceneRef} className="arcade-atmosphere" data-paused={paused} aria-hidden="true">
      <div className="arcade-nebula arcade-nebula-cyan" />
      <div className="arcade-nebula arcade-nebula-violet" />
      <div className="arcade-motes">
        {motes.map((style, index) => <span key={index} className="arcade-mote" style={style} />)}
      </div>
      <div className="arcade-sparkles">
        {sparkles.map((style, index) => <span key={index} className="arcade-sparkle" style={style} />)}
      </div>
      <span className="arcade-shooting-star arcade-shooting-star-first" />
      <span className="arcade-shooting-star arcade-shooting-star-second" />
    </div>
    <button
      className="arcade-motion-toggle"
      type="button"
      onClick={() => setPaused((value) => !value)}
      aria-label={paused ? 'Aktifkan animasi latar' : 'Jeda animasi latar'}
    >
      <Icon name={paused ? 'play' : 'pause'} />
      <span>{paused ? 'Aktifkan animasi' : 'Jeda animasi'}</span>
    </button>
  </>
}
