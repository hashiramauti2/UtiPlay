import { createContext } from 'react'

export const PageLoadingContext = createContext<((id: string, pending: boolean) => void) | null>(null)
