import type { ReactNode } from 'react'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { coverStyle, defaultArcadeCover, type ArcadeCover } from '../games/arcade/covers'
import './arcade-library.css'

type Props = { id: string; title: string; count: number; subject: string; cover?: ArcadeCover | null; status: string; badge: string; editLabel: string; onOpen?: () => void; selection?: ReactNode; selected?: boolean; locked?: boolean; disabled?: boolean; coverAction?: ReactNode; quickAction?: ReactNode; menu?: ReactNode }

export function ArcadeLibraryCard({ id, title, count, subject, cover, status, badge, editLabel, onOpen, selection, selected, locked, disabled, coverAction, quickAction, menu }: Props) {
  const art = cover ?? defaultArcadeCover(id)
  return <li className={'al-card' + (selected ? ' is-selected' : '') + (locked ? ' is-locked' : '')} data-status={status}>
    <div className={'al-card-cover am-pack-cover al-tone-' + coverStyle(art).tone}>
      {onOpen ? <button type="button" className="al-cover-open" disabled={disabled} aria-label={'Buka editor ' + title} onClick={onOpen}><ArcadeCoverArt cover={art} /></button> : <div className="al-cover-open"><ArcadeCoverArt cover={art} /></div>}
      {selection && <span className="al-card-selection">{selection}</span>}
      {coverAction}
      <span className="al-card-count">{count} soal</span>
    </div>
    <div className="al-card-copy"><span className={'al-card-badge al-status-' + status + (locked ? ' is-locked' : '')}>{badge}</span><h3 title={title}>{onOpen ? <button type="button" disabled={disabled} onClick={onOpen}>{title}</button> : title}</h3><p title={subject}>{subject}</p></div>
    <div className="al-card-actions" inert={disabled}>{onOpen && <button type="button" className="studio-button" disabled={disabled} onClick={onOpen}>{editLabel}</button>}{quickAction}{menu && <details className="al-card-menu"><summary aria-label={'Tindakan untuk ' + title} aria-disabled={disabled} onClick={event => { if (disabled) event.preventDefault() }}><span aria-hidden="true">⋮</span></summary><div>{menu}</div></details>}</div>
  </li>
}
