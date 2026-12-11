import { createContext } from 'react'

export const GameReadingContext = createContext({ allowed: true, clock: '', inline: false, mediaRevision: 0 })
