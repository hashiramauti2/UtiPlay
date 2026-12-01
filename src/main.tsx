import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AccountLinkNotice } from './auth/AccountLinkNotice'
import { AccountMergePrompt } from './auth/AccountMergePrompt'
import { UiProvider } from './ui/UiProvider'
import { PageLoadingProvider } from './ui/PageLoadingProvider'
import { registerPwa } from './pwa/register'
import './ui/ui.css'
import './ui/arcade-scrollbar.css'
import './ui/mobile-inputs.css'

registerPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiProvider><PageLoadingProvider><App /><AccountLinkNotice /><AccountMergePrompt /></PageLoadingProvider></UiProvider>
  </StrictMode>,
)
