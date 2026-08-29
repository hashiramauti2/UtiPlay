export const TARGET_PULLS = 5
export const ROUND_SECONDS = 20

export type MatchPhase = 'idle' | 'countdown' | 'active' | 'correct' | 'wrong' | 'timeout' | 'victory'
export type TeamId = 'aurora' | 'solar'

export type Prompt = {
  id: string
  emoji: string
  clue: string
  answer: string
}

export const PROMPTS: readonly Prompt[] = [
  { id: 'apple', emoji: '🍎', clue: 'A red fruit that can be crunchy.', answer: 'apple' },
  { id: 'book', emoji: '📚', clue: 'You read stories and learn from it.', answer: 'book' },
  { id: 'butterfly', emoji: '🦋', clue: 'An insect with colorful wings.', answer: 'butterfly' },
  { id: 'sun', emoji: '☀️', clue: 'It lights the sky during the day.', answer: 'sun' },
  { id: 'rocket', emoji: '🚀', clue: 'It flies beyond the Earth.', answer: 'rocket' },
] as const

export type MatchState = {
  phase: MatchPhase
  countdown: number
  timeLeft: number
  round: number
  promptIndex: number
  pullPosition: number
  winner: TeamId | null
  lastTeam: TeamId | null
  cooldowns: Record<TeamId, boolean>
  message: string
}

export const INITIAL_MATCH_STATE: MatchState = {
  phase: 'idle',
  countdown: 0,
  timeLeft: ROUND_SECONDS,
  round: 1,
  promptIndex: 0,
  pullPosition: 0,
  winner: null,
  lastTeam: null,
  cooldowns: { aurora: false, solar: false },
  message: 'Siap bermain? Host mulai pertandingan ketika kelas sudah terhubung.',
}

export type MatchAction =
  | { type: 'START' }
  | { type: 'TICK' }
  | { type: 'SUBMIT'; team: TeamId; answer: string }
  | { type: 'COOLDOWN_END'; team: TeamId }
  | { type: 'ADVANCE' }
  | { type: 'RESET' }

export function normalizeAnswer(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
}

export function reduceMatch(state: MatchState, action: MatchAction): MatchState {
  switch (action.type) {
    case 'RESET':
      return INITIAL_MATCH_STATE
    case 'START':
      if (state.phase !== 'idle' && state.phase !== 'victory') return state
      return { ...INITIAL_MATCH_STATE, phase: 'countdown', countdown: 3, message: 'Bersiap… pertandingan dimulai!' }
    case 'TICK':
      if (state.phase === 'countdown') {
        if (state.countdown > 1) return { ...state, countdown: state.countdown - 1 }
        return { ...state, phase: 'active', countdown: 0, timeLeft: ROUND_SECONDS, message: 'Tarik Word Star dengan jawaban tercepat!' }
      }
      if ((state.phase === 'active' || state.phase === 'wrong') && state.timeLeft > 1) return { ...state, timeLeft: state.timeLeft - 1 }
      if (state.phase === 'active' || state.phase === 'wrong') return { ...state, phase: 'timeout', timeLeft: 0, message: `Waktu habis. Jawaban yang benar: ${PROMPTS[state.promptIndex].answer.toUpperCase()}.` }
      return state
    case 'SUBMIT': {
      if ((state.phase !== 'active' && state.phase !== 'wrong') || state.cooldowns[action.team]) return state
      const prompt = PROMPTS[state.promptIndex]
      const correct = normalizeAnswer(action.answer) === normalizeAnswer(prompt.answer)
      if (!correct) return { ...state, phase: 'wrong', lastTeam: action.team, cooldowns: { ...state.cooldowns, [action.team]: true }, message: `${action.team === 'aurora' ? 'Aurora' : 'Solar'} belum tepat dan cooldown 2 detik. Tim lawan masih dapat menjawab.` }
      const nextPosition = state.pullPosition + (action.team === 'aurora' ? -1 : 1)
      if (Math.abs(nextPosition) >= TARGET_PULLS) {
        return { ...state, phase: 'victory', pullPosition: nextPosition, winner: action.team, lastTeam: action.team, cooldowns: { aurora: false, solar: false }, message: `${action.team === 'aurora' ? 'Aurora' : 'Solar'} memenangkan Duel Rasi!` }
      }
      return { ...state, phase: 'correct', pullPosition: nextPosition, lastTeam: action.team, cooldowns: { aurora: false, solar: false }, message: `${action.team === 'aurora' ? 'Aurora' : 'Solar'} benar: ${prompt.answer.toUpperCase()}. Word Star tertarik satu langkah!` }
    }
    case 'COOLDOWN_END': {
      if (!state.cooldowns[action.team]) return state
      const cooldowns = { ...state.cooldowns, [action.team]: false }
      const hasCooldown = cooldowns.aurora || cooldowns.solar
      return { ...state, phase: state.phase === 'wrong' && !hasCooldown ? 'active' : state.phase, cooldowns, message: hasCooldown ? state.message : 'Cooldown selesai. Kedua tim dapat menjawab.' }
    }
    case 'ADVANCE':
      if (state.phase !== 'correct' && state.phase !== 'timeout') return state
      return { ...state, phase: 'active', promptIndex: (state.promptIndex + 1) % PROMPTS.length, round: state.round + 1, timeLeft: ROUND_SECONDS, lastTeam: null, cooldowns: { aurora: false, solar: false }, message: 'Ronde aktif. Temukan kata yang tepat!' }
    default:
      return state
  }
}
