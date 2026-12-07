// Cuántas veces se repite una repetición, dicho en corto para la Estructura y el Mapa (C8, 2026-12-06): "3 veces",
// "según Número de miembros", "por cada opción marcada en Servicios", "por cada fila de Miembros", "por cada opción de
// la lista programas". Lee `repeat_count` con las mismas formas que la ficha.

import { stripMarkdown } from "../../helpers/markdown";
import type { BuilderStructure } from "../../types";
import { leerListado } from "./modeloListado";
import { leerCuenta } from "./modeloRepeticion";

const PREFIJO_OPCIONES = "opciones_";
const CONTEO = /^count\(\s*\$\{([A-Za-z_][\w.-]*)\}\s*\)$/;

/** Texto corto de cuántas vueltas da la repetición. Vacío si lo decide el encuestador. */
export function resumenDeVueltas(raw: string | null | undefined, structure: Pick<BuilderStructure, "outline"> | BuilderStructure | null): string {
  const nombre = (codigo: string) => {
    const n = structure?.outline.find((x) => x.name === codigo);
    const t = stripMarkdown(n?.label ?? "").replace(/\s+/g, " ").trim();
    return t && !t.includes("${") ? `"${t}"` : codigo;
  };
  const s = (raw ?? "").trim();
  const listado = s.match(CONTEO);
  if (listado) return `por cada fila de ${nombre(listado[1]!)}`;
  // "Solo las que cumplen" se escribe con count-selected sobre un cálculo de filas: se dice como lo que es, un listado
  // filtrado, y no como opciones marcadas en un cálculo técnico.
  const filtrado = structure && "sections" in structure ? leerListado(s, structure) : null;
  if (filtrado?.filtro) return `por cada fila de ${nombre(filtrado.listado)} que cumple una condición`;
  const c = leerCuenta(s);
  switch (c.modo) {
    case "encuestador": return "";
    case "fijo": return c.n === 1 ? "1 vez" : `${c.n} veces`;
    case "pregunta":
      if (!c.pregunta) return "";
      if (c.conteo && c.pregunta.startsWith(PREFIJO_OPCIONES)) return `por cada opción de la lista ${c.pregunta.slice(PREFIJO_OPCIONES.length)}`;
      return c.conteo ? `por cada opción marcada en ${nombre(c.pregunta)}` : `según ${nombre(c.pregunta)}`;
    case "mano": return "según una fórmula";
  }
}
