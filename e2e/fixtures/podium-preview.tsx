import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { TournamentStage } from '../../src/games/live-arena/TournamentStage'
import type { TournamentSnapshot } from '../../src/services/tournament-api'
import '../../src/ui/ui.css'
import { TOURNAMENT_CHARACTERS } from '../../src/games/live-arena/tournament-characters'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 54)
const ranking = Array.from({ length: count }, (_, i) => ({
  id: 'podium-player-' + i,
  name: (params.has('long') ? ['Muhammad Rizky Pratama Putra Abdullah', 'Siti Nur Aisyah Putri Ramadhani', 'Andi Muhammad Fathir Alfarizi'] : ['Nayla Putri', 'Rizky Pratama', 'Aisyah Zahra'])[i] ?? 'Pemain ' + (i + 1),
  class_name: ['IX A', 'VIII B', 'IX C'][i % 3],
  character_id: TOURNAMENT_CHARACTERS[i % TOURNAMENT_CHARACTERS.length].id,
  score: 18750 - i * 725,
  tie_score: params.has('ties') || params.has('mixed-ties') ? 100 : 0,
  rank: params.has('ties') ? 1 : i + 1,
}))
const snapshot: TournamentSnapshot = {
  id: 'podium-preview', title: 'Lomba Cerdas Cermat · Sumpah Pemuda', pin: 'T081028', role: params.has('projection') ? 'projection' : 'host',
  status: 'finished', phase: 'finished', sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null,
  round: 1, index: 19, count: 20, kind: 'main', remaining_questions: 130, reserve_count: 0, capacity: 60, questions_per_round: 20, identity_mode: 'guest',
  result_state: params.has('provisional') ? 'provisional' : 'final', result_revision: 1, joined_count: count, expected_count: count, ready_count: count, answered_count: count,
  question: null, ranking, participants: [], me: null, presentation: { display_mode: 'projector', total_questions: 20 },
  bank_cycle: params.has('cycle') ? { bank_id: 'bank-preview', number: 1, remaining: 110, total: 150 } : null,
}
export function Preview() {
  const [current, setCurrent] = useState(snapshot)
  useEffect(() => {
    if (!params.has('poll')) return
    const timer = setInterval(() => setCurrent(value => ({ ...value, sequence: value.sequence + 1, ranking: value.ranking.map(player => ({ ...player, score: player.score + 1 })) })), 700)
    return () => clearInterval(timer)
  }, [])
  return <TournamentStage snapshot={current} results={{ records: ranking.map(p => ({ ...p, revoked: false, correct: 18, wrong: 2, blank: 0, answers: {}, round_scores: {} })), questions: [], result_state: snapshot.result_state, result_revision: 1 }} remaining={0} busy={false} connected error="" qr="" fullscreen={{ active: false, error: '', toggle: async () => {} }} execute={async () => false} answer={async () => {}} refresh={async () => {}} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><Preview /></StrictMode>)
