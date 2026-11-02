import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { UiProvider } from './ui/UiProvider'
import { PageLoadingProvider } from './ui/PageLoadingProvider'
import './ui/ui.css'
import './ui/arcade-scrollbar.css'
import './ui/mobile-inputs.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiProvider><PageLoadingProvider><App /></PageLoadingProvider></UiProvider>
  </StrictMode>,
)
