import type { PlaySession } from '../services/play-api'

export function canAccessStudio(session: PlaySession | null): boolean {
  return session?.status === 'active' && session.capabilities?.studio === true
}

export function authorizedReturnTo(session: PlaySession, destination: string): string {
  const url = new URL(destination, window.location.origin)
  return url.searchParams.get('view') === 'studio' && !canAccessStudio(session) ? '/' : destination
}
