import type { ReactNode } from 'react'
import { ArcadeLoading } from '../ui/ArcadeLoading'
import { LandingPage } from './LandingPage'

export function PageLoading({ message, children }: { message: string; children?: ReactNode }) {
  return <>
    <div className="arcade-loading-page" inert aria-hidden="true">
      {children ?? <LandingPage unknownGame={null} />}
    </div>
    <ArcadeLoading message={message} />
  </>
}
