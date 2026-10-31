export const TOURNAMENT_CHARACTERS = [
  { id: 'momo', name: 'Momo', color: '#65e4df', shape: 'blob' },
  { id: 'lumi', name: 'Lumi', color: '#c8b8ff', shape: 'bunny' },
  { id: 'pipi', name: 'Pipi', color: '#ffb4a3', shape: 'cat' },
  { id: 'boba', name: 'Boba', color: '#ffd864', shape: 'bear' },
  { id: 'kiki', name: 'Kiki', color: '#9bdf91', shape: 'sprout' },
  { id: 'nino', name: 'Nino', color: '#88c9ff', shape: 'cloud' },
  { id: 'toto', name: 'Toto', color: '#ffacd0', shape: 'bear' },
  { id: 'zuzu', name: 'Zuzu', color: '#b9e4a3', shape: 'cat' },
] as const

export type TournamentCharacterId = typeof TOURNAMENT_CHARACTERS[number]['id']
const preferenceKey = 'utiplay:tournament-character:v1'

export function tournamentCharacter(id: string, characterId?: string | null) {
  const chosen = TOURNAMENT_CHARACTERS.find(character => character.id === characterId)
  if (chosen) return chosen
  const seed = Array.from(id).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
  return TOURNAMENT_CHARACTERS[seed % TOURNAMENT_CHARACTERS.length]
}

export function rememberTournamentCharacter(id: TournamentCharacterId) {
  try { localStorage.setItem(preferenceKey, id) } catch { /* Joining also works with browser storage disabled. */ }
}

export function preferredTournamentCharacter(): TournamentCharacterId {
  try {
    const saved = localStorage.getItem(preferenceKey)
    const character = TOURNAMENT_CHARACTERS.find(item => item.id === saved)
    if (character) return character.id
  } catch { /* The server stores the selected character after joining. */ }
  return tournamentCharacter(crypto.randomUUID()).id
}
