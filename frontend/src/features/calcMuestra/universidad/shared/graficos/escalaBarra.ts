// Barras de proporción de Cálculo de muestra con transform (M2, 19 nov 2026).
// Antes cada barra animaba `width` con un porcentaje en línea: rehacía el layout en cada cambio de dato. Ahora
// el componente entrega la fracción como variable CSS `--p` y `barrasEscala.css` la dibuja con scaleX desde el
// borde izquierdo, con el gesto canónico de llenado al montar. Las barras apiladas (varios segmentos que suman
// 100 %) y la del rango con dos extremos no pasan por aquí: ver `calcMuestra/barrasSinLayout.contract.test.ts`.

import type { CSSProperties } from "react";

import "./barrasEscala.css";

/** Fracción 0..1 de la barra como variable CSS. Un valor que no es número o sale del rango se acota. */
export function escalaBarra(fraccion: number): CSSProperties {
  const f = Number.isFinite(fraccion) ? Math.min(1, Math.max(0, fraccion)) : 0;
  return { "--p": String(Math.round(f * 10000) / 10000) } as CSSProperties;
}
