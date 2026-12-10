import type { GlassOptics } from '@/components/liquid-glass'

/** Vidrio moderado de los controles: bisel, borde, brillo y sombra bajos, casi sin reflejo del entorno. */
export const OPTICA_CONTROLES: GlassOptics = { bevel: 0.3, bendDepth: 0.35, rim: 0.4, fresnel: 0.4, inner: 0.4, mirror: 0.1, shadow: 0.4 }
