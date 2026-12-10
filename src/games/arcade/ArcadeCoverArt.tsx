import { coverStyle, type ArcadeCover } from './covers'
import './arcade-covers.css'

export function ArcadeCoverArt({ cover, index = 0, eager = false }: { cover?: ArcadeCover | null; index?: number; eager?: boolean }) {
  const style = coverStyle(cover, index)
  return <span className="am-cover-art" aria-hidden="true">
    <span className={`am-cover-sprite am-cover-${style.id}`} />
    {cover?.image && <img
      key={cover.image}
      src={cover.image}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={event => { event.currentTarget.dataset.coverLoaded = 'true' }}
      onError={event => { event.currentTarget.hidden = true }}
    />}
  </span>
}
