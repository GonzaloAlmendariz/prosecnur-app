/**
 * Cifra con dígitos de ancho fijo que cuenta del valor anterior al nuevo
 * (`useCifraQueCuenta`). Para los bloques del carril B: reemplaza el texto de la
 * cifra por `<CifraQueCuenta valor={celda.valor} formato={...} reducido={contexto.movimientoReducido} />`.
 * El texto accesible es siempre el valor final, no los intermedios.
 */

import type { ReactNode } from "react";

import { useCifraQueCuenta } from "./useCifraQueCuenta";

export type CifraQueCuentaProps = {
  valor: number | null;
  formato: (n: number) => string;
  /** Texto accesible del valor final, si dice más que lo que se ve (la unidad escrita aparte). Sin él, `formato`. */
  etiqueta?: (n: number) => string;
  /** Lo que se ve sin valor (cifra oculta, sin dato). */
  sinValor?: ReactNode;
  reducido: boolean;
  className?: string;
};

export function CifraQueCuenta({ reducido, ...resto }: CifraQueCuentaProps) {
  return <CifraContada {...resto} mostrado={useCifraQueCuenta(resto.valor, reducido)} />;
}

/**
 * La cifra con el valor que ya cuenta quien la usa (`useCifraConSuBase`): así la cifra y su base salen de la misma
 * cuenta y cambian en el mismo cuadro.
 */
export function CifraContada({ valor, mostrado, formato, etiqueta, sinValor = null, className }: Omit<CifraQueCuentaProps, "reducido"> & { mostrado: number | null }) {
  if (valor === null || mostrado === null) return <>{sinValor}</>;
  return (
    // `role="img"`: un `span` sin rol no admite `aria-label` (axe, aria-prohibited-attr) y el lector de pantalla lo
    // ignoraba; con el rol lee el valor final y no los dígitos que cuentan.
    <span className={`tb-cifra-cuenta${className ? ` ${className}` : ""}`} role="img" aria-label={(etiqueta ?? formato)(valor)}>
      <span aria-hidden="true">{formato(mostrado)}</span>
    </span>
  );
}
