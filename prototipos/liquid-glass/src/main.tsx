import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { setGlassControlOptics } from '@/components/liquid-glass'

import { OPTICA_CONTROLES } from './optica'

setGlassControlOptics(OPTICA_CONTROLES)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
