import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { setGlassTempo } from '@/components/liquid-glass'

// Ritmo rápido de la librería (los tiempos de Emil Kowalski): la misma animación, más corta.
setGlassTempo('quick')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
