import type { UtiPlayPack } from '../../services/utiplay-api'

export type PackSelection = {
  selectedPack: string
  state: 'ready' | 'empty' | 'missing'
}

export function selectInitialPack(packs: UtiPlayPack[], requestedPack: string | null): PackSelection {
  const readyPacks = packs.filter((pack) => pack.pilot_ready)
  if (readyPacks.length === 0) return { selectedPack: '', state: 'empty' }

  if (requestedPack) {
    const exists = readyPacks.some((pack) => pack.slug === requestedPack)
    return exists
      ? { selectedPack: requestedPack, state: 'ready' }
      : { selectedPack: '', state: 'missing' }
  }

  return { selectedPack: readyPacks[0].slug, state: 'ready' }
}
