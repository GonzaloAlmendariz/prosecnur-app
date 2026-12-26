// Los textos del resumen de "Respuestas" (modo de una base): cómo calza el
// archivo con el formulario y qué ajustó la app al leerlo. Plurales escritos,
// sin "(s)", y sin mencionar lo que vale cero.

import { formatoConteo } from "../../lib/formatoNumero";
import type { DataPreview } from "./RespuestasResumen";

type Compatibilidad = {
  applied: boolean;
  ok: boolean | null;
  expected_columns?: number;
  matched_columns: number;
  // Con un solo elemento el backend lo manda como texto, no como lista.
  missing_columns: string[] | string;
  extra_columns: string[] | string;
  n_missing?: number;
  n_extra?: number;
};

function comoLista(valor: string[] | string | null | undefined): string[] {
  if (Array.isArray(valor)) return valor;
  return typeof valor === "string" && valor ? [valor] : [];
}

export type LecturaDeCompatibilidad = {
  ok: boolean;
  /** Preguntas del formulario que trae la base; `null` si el motor no dice el total. */
  preguntas: { leidas: number; total: number } | null;
  /** Columnas de la base que no son del formulario. */
  ajenas: number;
  /** "Faltan 2 preguntas del formulario: p3, p7"; `null` si no falta ninguna. */
  faltantes: string | null;
};

/** Cómo calza la base con el formulario; `null` si no se comparó. */
export function lecturaDeCompatibilidad(c: Compatibilidad | null | undefined): LecturaDeCompatibilidad | null {
  if (!c?.applied) return null;
  const nombres = comoLista(c.missing_columns);
  const faltan = c.n_missing ?? nombres.length;
  const muestra = nombres.slice(0, 6).join(", ");
  const resto = faltan > 6 ? ` y ${formatoConteo(faltan - 6)} más` : "";
  const cuantas = faltan === 1 ? "Falta 1 pregunta del formulario" : `Faltan ${formatoConteo(faltan)} preguntas del formulario`;
  return {
    ok: !!c.ok,
    preguntas: typeof c.expected_columns === "number" ? { leidas: c.matched_columns, total: c.expected_columns } : null,
    ajenas: c.n_extra ?? comoLista(c.extra_columns).length,
    faltantes: faltan > 0 ? `${cuantas}${muestra ? `: ${muestra}${resto}` : ""}` : null,
  };
}

/**
 * La base ya se leyó con su formulario. `normalizacion.applied` no basta para saberlo: solo dice si hubo algo que
 * ajustar, y una base que llega limpia no lo tiene.
 */
export function baseLeidaConFormulario(vista: Pick<DataPreview, "compatibilidad" | "normalizacion">): boolean {
  return vista.compatibilidad?.applied === true || vista.normalizacion?.applied === true;
}

/**
 * Los pares de un mapa por nombre. Un vector sin nombres llega como texto o
 * lista, y recorrerlo con `Object.entries` escribía "alias i -> 0" letra por
 * letra: sin nombres no hay par que mostrar.
 */
function paresPorNombre(mapa: unknown): Array<[string, unknown]> {
  return mapa !== null && typeof mapa === "object" && !Array.isArray(mapa) ? Object.entries(mapa) : [];
}

export type GrupoDeAjustes = { id: string; titulo: string; filas: { variable: string; detalle: string }[] };

/** Lo que la app ajustó al leer las respuestas, por tipo de ajuste. Sin ajustes, lista vacía. */
export function gruposDeAjustes(n: DataPreview["normalizacion"] | null): GrupoDeAjustes[] {
  if (!n) return [];
  const mapas = n.choice_code_maps?.applied && Array.isArray(n.choice_code_maps.maps) ? n.choice_code_maps.maps : [];
  const grupos: GrupoDeAjustes[] = [
    {
      id: "nombres",
      titulo: "Nombres de columna ajustados",
      filas: paresPorNombre(n.alias_columns).map(([variable, enElArchivo]) => ({ variable, detalle: `${String(enElArchivo)} en el archivo` })),
    },
    {
      id: "multiples",
      titulo: "Preguntas de selección múltiple reunidas",
      filas: paresPorNombre(n.select_multiple_columns).map(([variable, fuentes]) => ({
        variable,
        detalle: (Array.isArray(fuentes) ? fuentes : [String(fuentes)]).join(", "),
      })),
    },
    {
      id: "escalas",
      titulo: "Columnas reunidas en una pregunta",
      filas: paresPorNombre(n.single_child_collapse_columns).map(([variable, enElArchivo]) => ({ variable, detalle: String(enElArchivo) })),
    },
    {
      id: "codigos",
      titulo: "Códigos ajustados por su etiqueta",
      filas: mapas.map((m) => ({ variable: m.variable, detalle: m.mappings.length === 1 ? "1 opción" : `${formatoConteo(m.mappings.length)} opciones` })),
    },
  ];
  return grupos.filter((g) => g.filas.length > 0);
}

const TIPO_LEGIBLE: Record<string, string> = {
  character: "texto",
  numeric: "número",
  double: "número",
  integer: "número",
  logical: "sí o no",
  Date: "fecha",
  POSIXct: "fecha y hora",
};

/** El tipo de una columna en palabras; uno que no se conoce se deja como llega. */
export function tipoLegible(tipo: string): string {
  return TIPO_LEGIBLE[tipo] ?? tipo;
}
