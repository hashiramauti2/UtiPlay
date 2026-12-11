import { useContext, useState } from 'react'
import { GameReadingContext } from '../shared/game-reading-context'
import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { arcadeImageAttributes } from './image-source'
import { useFitText } from './use-fit-text'

/** Keep complete text available when the arena cannot fit it at a readable floor. */
export function ArcadePrompt({ text, className, statement = false, imageSource, imageAlt }: { text: string; className: string; statement?: boolean; imageSource?: string; imageAlt?: string }) {
  const [overflow, setOverflow] = useState(false)
  const { inline } = useContext(GameReadingContext)
  const ref = useFitText(text, { minimum: inline ? 12 : 14, onOverflow: inline ? undefined : setOverflow })
  if (inline) return <div ref={ref} className={`ap-prompt ${className}`} data-floor-copy={text} data-dense={text.length > 240 || undefined}><p className="am-question-prompt" data-fit-text>{text}</p></div>
  const reading = overflow || text.length > (statement ? 120 : 64)
  const label = statement ? 'Baca pernyataan' : 'Baca soal'
  return <div ref={ref} className={`ap-prompt ap-fit-copy ${className}${reading ? ' has-reading-control' : ''}${overflow ? ' is-overflowing' : ''}`}>
    <p className="am-question-prompt" data-fit-text aria-hidden={overflow || undefined}>{text}</p>
    {reading && <ReadMore title={statement ? 'Pernyataan' : 'Pertanyaan'} label={overflow ? `${label} lengkap` : label} trigger={<><Icon name="search" /><span>{overflow ? `${label} lengkap` : label}</span></>}>{imageSource ? <><img {...arcadeImageAttributes(imageSource)} alt={imageAlt || 'Ilustrasi soal'} /><p>{text}</p></> : text}</ReadMore>}
  </div>
}
