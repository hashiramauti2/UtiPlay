import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { UiProvider } from './ui/UiProvider'
import './ui/ui.css'
import './ui/arcade-scrollbar.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiProvider><App /></UiProvider>
  </StrictMode>,
)
