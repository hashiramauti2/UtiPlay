import { useEffect, useState } from 'react'
import { arcadeApi, type ArcadeLeaderboard } from '../../services/arcade-api'

export function useArcadeRanking(packId?: string, version?: number, initialRanking?: ArcadeLeaderboard | null) {
  const key = `${packId ?? ''}:${version ?? ''}`
  const [state, setState] = useState<{ key: string; ranking: ArcadeLeaderboard | null; error: string }>(() => ({
    key, ranking: initialRanking && initialRanking.version === version ? initialRanking : null, error: '',
  }))
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!packId) return
    let active = true
    void arcadeApi.leaderboard(packId, version).then((ranking) => { if (active) setState({ key, ranking, error: '' }) }).catch(() => { if (active) setState({ key, ranking: null, error: 'Peringkat belum dapat dimuat. Coba lagi.' }) })
    return () => { active = false }
  }, [packId, version, attempt, key])
  return { ranking: state.key === key ? state.ranking : null, error: state.key === key ? state.error : '', refresh: () => setAttempt((value) => value + 1) }
}
