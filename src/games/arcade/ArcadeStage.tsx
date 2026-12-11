import type { ReactNode } from 'react'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { GameViewport } from '../shared/GameViewport'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { ArcadeSoundButton } from './ArcadeAudio'
import { ArcadeShareButton, type ArcadeSharePack } from './ArcadeShareDialog'
import './arcade-stage.css'

export function ArcadeStage({ children, onBack, onHistory, backLabel = 'Semua tantangan', label = 'Tantangan Arcade', hideFullscreen = false, sharePack }: { children: ReactNode; onBack: () => void; onHistory?: () => void; backLabel?: string; label?: string; hideFullscreen?: boolean; sharePack?: ArcadeSharePack }) {
  const fullscreen = useGameFullscreen()
  return <GameViewport className="am-stage-shell" label={label}>
    <header className="am-stage-header">
      <button type="button" className="ws-icon-button" aria-label={backLabel} title={backLabel} onClick={onBack}><Icon name="arrowLeft" /></button>
      <Brand variant="landscape" linked={false} />
      <span className="am-stage-label">ARCADE</span>
      {onHistory && <button type="button" className="am-stage-history" aria-label="Riwayat belajar" onClick={onHistory}><Icon name="layers" /><span>Riwayat belajar</span></button>}
      {sharePack && <ArcadeShareButton key={sharePack.id} pack={sharePack} className="ws-icon-button am-stage-share" showLabel />}
      <ArcadeSoundButton compact />
      {!hideFullscreen && <button type="button" className="ws-icon-button" aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} aria-pressed={fullscreen.active} disabled={fullscreen.pending} onClick={() => { void fullscreen.toggle() }}><Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} /></button>}
    </header>
    <main className="am-stage-content arcade-scrollbar">{children}</main>
    {fullscreen.error && <p className="am-stage-notice" role="status">{fullscreen.error}</p>}
  </GameViewport>
}
