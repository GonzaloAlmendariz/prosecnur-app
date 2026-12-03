// Qué armador específico entiende entera la regla de una pregunta (Gonzalo, 2026-12-03: "como si dos editores vivieran
// a la vez"). Si uno la entiende (rango, formato, opciones que van solas o cuántas marcar), el editor muestra ese y el
// armador general de condiciones queda plegado: la misma regla no aparece dos veces, una en cada editor.

import { bloquesDesdePatron, cuerpoDeConstraint } from "../../pestanas/armador/armadorModelo";
import { leerCuantas } from "../../pestanas/armador/cuantasOpcionesModelo";
import { leerSolas } from "../../pestanas/armador/opcionesSolasModelo";
import { leerRango } from "../../pestanas/armador/rangoModelo";

export function armadorQueCubre(base: string, constraint: string): "rango" | "formato" | "opciones" | null {
  const raw = constraint.trim();
  if (!raw) return null;
  if (base === "integer" || base === "decimal") {
    const { rango, resto } = leerRango(raw);
    return (rango.desde !== null || rango.hasta !== null) && !resto.length ? "rango" : null;
  }
  if (base === "text") {
    const cuerpo = cuerpoDeConstraint(raw);
    return cuerpo !== null && bloquesDesdePatron(cuerpo) ? "formato" : null;
  }
  if (base === "select_multiple") {
    const solas = leerSolas(raw);
    const sinSolas = solas.solas.length ? solas.resto.join(" and ") : raw;
    if (!sinSolas.trim()) return "opciones";
    const cuantas = leerCuantas(sinSolas);
    return cuantas.limite.modo !== "libre" && !cuantas.resto.length ? "opciones" : null;
  }
  return null;
}
