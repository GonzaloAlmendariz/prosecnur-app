// El glifo de una marca de la Estructura (condición, restricción, cálculo, filtro) con la forma de un ícono de
// lucide, para que la pestaña del riel use el mismo dibujo (sin su tono) que la columna de la Estructura (pedido de Gonzalo,
// 2026-12-03: "los íconos de las pestañas deben ser los mismos que los de las columnas de la Estructura").
// Los cuatro son constantes del módulo: un forwardRef creado dentro de una función rompía el riel en desarrollo.

import { forwardRef, type CSSProperties, type Ref } from "react";
import type { LucideIcon, LucideProps } from "../../../vendor/lucide-react";
import { FormasGlifo } from "./Glifo";
import { GLIFOS_MARCA, type ClaveMarca } from "./glifosMarca";
import "./sello.css";

function dibujar(clave: ClaveMarca, { className, style, size, ...rest }: Omit<LucideProps, "ref">, ref: Ref<SVGSVGElement>) {
  return (
    <svg
      ref={ref}
      {...rest}
      width={size ?? 24}
      height={size ?? 24}
      viewBox="0 0 24 24"
      className={["xfk-marca xfk-glifo", className].filter(Boolean).join(" ")}
      // Monocromo: en el riel los íconos van sin color, según la identidad de la app (Gonzalo, 2026-12-03).
      style={{ ...style, "--xfk-c": "currentColor" } as CSSProperties}
      data-marca={clave}
    >
      <FormasGlifo formas={GLIFOS_MARCA[clave]} />
    </svg>
  );
}

export const IconoCondicion: LucideIcon = forwardRef(function IconoCondicion(p, r) { return dibujar("cond", p, r); });
export const IconoRestriccion: LucideIcon = forwardRef(function IconoRestriccion(p, r) { return dibujar("regla", p, r); });
export const IconoCalculo: LucideIcon = forwardRef(function IconoCalculo(p, r) { return dibujar("calc", p, r); });
export const IconoFiltro: LucideIcon = forwardRef(function IconoFiltro(p, r) { return dibujar("filtro", p, r); });
