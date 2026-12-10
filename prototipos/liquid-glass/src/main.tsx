import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { setGlassControlOptics } from '@/components/liquid-glass'

// Vidrio moderado en los controles: bisel, borde, brillo y sombra bajos, casi sin reflejo del entorno.
setGlassControlOptics({ bevel: 0.3, bendDepth: 0.35, rim: 0.4, fresnel: 0.4, inner: 0.4, mirror: 0.1, shadow: 0.4 })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
