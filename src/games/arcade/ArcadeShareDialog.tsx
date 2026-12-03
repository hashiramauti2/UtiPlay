import { useRef, useState } from 'react'
import { arcadeChallengePath, type ArcadeCatalogPack } from '../../services/arcade-api'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'

export function ArcadeShareDialog({ pack, onClose }: { pack: ArcadeCatalogPack; onClose: () => void }) {
  const url = new URL(arcadeChallengePath(pack.id, pack.short_code), window.location.origin).href
  const message = `Ayo main ${pack.title} di UtiPlay Arcade!\n${url}`
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('Tautan disalin.')
    } catch {
      input.current?.focus()
      input.current?.select()
      setStatus('Salin tautan yang sudah dipilih.')
    }
  }

  return <GameDialog title="Bagikan tantangan" onClose={onClose}>
    <section className="am-share-dialog">
      <h3>{pack.title}</h3>
      <input ref={input} type="url" readOnly aria-label="Tautan tantangan" value={url} onFocus={event => event.currentTarget.select()} />
      <div className="am-share-actions">
        <a className="ui-button ui-button-primary" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><Icon name="arrowUpRight" />Bagikan ke WhatsApp</a>
        <button type="button" className="ui-button" onClick={() => { void copy() }}>Salin tautan</button>
      </div>
      {status && <p role="status">{status}</p>}
    </section>
  </GameDialog>
}
