/**
 * Relleno de una barra que pasa del valor anterior al nuevo sin volver a cero
 * (diseño, sección 6): se dibuja con `transform: scaleX` sobre el ancho completo de
 * la pista, así que el cambio es una transición de transform (contrato `movimiento`)
 * y la barra nunca se desmonta al cambiar el filtro. La primera pintura crece desde
 * el eje (`pulso-mov-llena`). Con movimiento reducido salta al valor final.
 *
 * Para el carril B: en lugar de `<span className="tb-barra-relleno" style={{ width }}>`,
 * `<RellenoAnimado proporcion={anchoDeDibujo(celda.valor, maximo) / 100} tono={tono} />`.
 */

import type { CSSProperties } from "react";

import "./animacion.css";

export type RellenoAnimadoProps = {
  /** Fracción de la pista que ocupa, de 0 a 1. */
  proporcion: number;
  tono?: string | null;
  className?: string;
};

export function RellenoAnimado({ proporcion, tono, className }: RellenoAnimadoProps) {
  const p = Number.isFinite(proporcion) ? Math.max(0, Math.min(1, proporcion)) : 0;
  return (
    <span
      className={`tb-barra-relleno tb-relleno-animado${className ? ` ${className}` : ""}`}
      data-tono={tono ?? undefined}
      style={{ "--tb-relleno": p } as CSSProperties}
    />
  );
}
