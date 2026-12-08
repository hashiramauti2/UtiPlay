import type { PlaySession } from '../services/play-api'

export function canAccessStudio(session: PlaySession | null): boolean {
  return session?.status === 'active' && session.capabilities?.studio === true
}

export function canOpenStudio(session: PlaySession | null): boolean {
  return canAccessStudio(session) || session?.status === 'active' && session.capabilities?.superadmin === true
}

export function canAccessStudentAssessments(session: PlaySession | null): boolean {
  if (session?.status !== 'active' || canOpenStudio(session)) return false
  const viaUtiClass = session.school_session ?? (session.auth_provider != null
    ? session.auth_provider === 'uticlass'
    : session.identities.some((identity) => identity.provider === 'uticlass'))
  if (!viaUtiClass) return false
  return !!session.school_student || session.memberships.some((item) => item.status === 'active' && item.role === 'student')
}

export function authorizedReturnTo(session: PlaySession, destination: string): string {
  const url = new URL(destination, window.location.origin)
  return url.searchParams.get('view') === 'studio' && !canOpenStudio(session) ? '/' : destination
}
