import type { TeamId } from './mock-match'

export const TEAM_MASCOTS: Record<TeamId, { name: string; role: string; src: string }> = {
  aurora: {
    name: 'Aurora',
    role: 'Rubah penjaga nebula',
    src: '/assets/mascots/aurora-cosmic-guardian-v1.png',
  },
  solar: {
    name: 'Solar',
    role: 'Singa penjaga matahari',
    src: '/assets/mascots/solar-cosmic-guardian-v1.png',
  },
}

