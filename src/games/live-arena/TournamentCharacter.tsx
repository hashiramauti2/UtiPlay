import { useId } from 'react'
import { TOURNAMENT_CHARACTERS, tournamentCharacter, type TournamentCharacterId } from './tournament-characters'
import './tournament-character.css'

export function PlayerAvatar({ id, characterId, className = '', animated = false, crowned = false }: {
  id: string; characterId?: string | null; className?: string; animated?: boolean; crowned?: boolean
}) {
  const character = tournamentCharacter(id, characterId)
  return <svg className={'ts-avatar tc-character ' + className + (animated ? ' tc-animated' : '')} data-character={character.id} viewBox="0 0 120 130" aria-hidden="true">
    <g className="tc-body" fill={character.color}>
      <ellipse cx="60" cy="119" rx="31" ry="4" fill="#102b4020" />
      <path className="tc-arm tc-arm-left" d="M28 78Q7 63 9 73Q11 85 29 91" />
      <path className="tc-arm tc-arm-right" d="M92 78Q113 63 111 73Q109 85 91 91" />
      {character.shape === 'bunny' && <><ellipse cx="40" cy="35" rx="11" ry="26" transform="rotate(-12 40 35)" /><ellipse cx="79" cy="35" rx="11" ry="26" transform="rotate(12 79 35)" /><path d="M40 16v24m39-24v24" stroke="#ffffff60" strokeWidth="7" strokeLinecap="round" /></>}
      {character.shape === 'cat' && <path d="m25 65-4-29q18 0 27 19h24q12-18 27-18l-5 29" />}
      {character.shape === 'bear' && <><circle cx="30" cy="52" r="15" /><circle cx="90" cy="52" r="15" /><circle cx="30" cy="52" r="8" fill="#ffffff65" /><circle cx="90" cy="52" r="8" fill="#ffffff65" /></>}
      {character.shape === 'sprout' && <><path d="M60 52q-29-3-28-25 29 0 28 25m0-5q0-27 27-30-1 26-27 30" fill="#54ae69" /><path d="M60 52V34" stroke="#398657" strokeWidth="4" strokeLinecap="round" /></>}
      {character.shape === 'cloud' ? <path d="M25 107C2 105 8 73 23 70 17 44 48 33 61 50 82 31 106 50 101 70 122 79 110 108 94 108Z" /> : <path d="M19 87C15 59 31 46 60 46s45 13 41 41c-1 21-13 28-41 28s-40-7-41-28Z" />}
      <path d="M30 65q8-10 22-10" stroke="#ffffff80" strokeWidth="6" strokeLinecap="round" fill="none" />
      <ellipse cx="37" cy="114" rx="12" ry="6" transform="rotate(-8 37 114)" /><ellipse cx="83" cy="114" rx="12" ry="6" transform="rotate(8 83 114)" />
      <g className="tc-eyes" fill="#17334a">
        {crowned ? <path d="M36 79q5-11 10 0m28 0q5-11 10 0" fill="none" stroke="#17334a" strokeWidth="4" strokeLinecap="round" /> : <><ellipse cx="41" cy="78" rx="4.5" ry="7" /><ellipse cx="79" cy="78" rx="4.5" ry="7" /><circle cx="42" cy="76" r="1.6" fill="#fff" /><circle cx="80" cy="76" r="1.6" fill="#fff" /></>}
      </g>
      <ellipse cx="29" cy="89" rx="7" ry="4" fill="#e8819190" /><ellipse cx="91" cy="89" rx="7" ry="4" fill="#e8819190" />
      <path d={crowned ? 'M49 88h22q-1 15-11 15T49 88' : 'M53 92q7 10 14 0'} fill={crowned ? '#17334a' : 'none'} stroke="#17334a" strokeWidth="3" strokeLinecap="round" />
    </g>
    {crowned && <g className="tc-crown"><path d="m41 31-6-20 15 9L60 4l10 16 15-9-6 20Z" fill="#ffd864" stroke="#dca63e" strokeWidth="2" strokeLinejoin="round" /><circle cx="60" cy="23" r="3" fill="#ff9e8b" /><path d="M42 36h36" stroke="#ffd864" strokeWidth="6" strokeLinecap="round" /></g>}
  </svg>
}

export function TournamentCharacterPicker({ value, onChange, disabled }: { value: TournamentCharacterId; onChange: (id: TournamentCharacterId) => void; disabled: boolean }) {
  const group = useId()
  const chosen = tournamentCharacter('', value)
  return <fieldset className="tc-picker" disabled={disabled}>
    <legend>Karakter kamu <span>(opsional)</span></legend>
    <details>
      <summary><PlayerAvatar id="choice" characterId={value} /><span><strong>{chosen.name}</strong><small>Sudah dipilih. Langsung masuk juga boleh!</small></span><b>Ganti</b></summary>
      <div className="tc-options">{TOURNAMENT_CHARACTERS.map(character => <label className={'tc-option' + (value === character.id ? ' is-selected' : '')} key={character.id}>
        <input type="radio" name={group} value={character.id} checked={value === character.id} onChange={() => onChange(character.id)} aria-label={character.name} />
        <PlayerAvatar id="choice" characterId={character.id} /><span>{character.name}</span><b aria-hidden="true">{value === character.id ? '✓' : ''}</b>
      </label>)}</div>
    </details>
  </fieldset>
}
