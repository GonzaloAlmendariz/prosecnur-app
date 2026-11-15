/**
 * Pasos del flujo "Del universo a la población objetivo" (pestaña Población).
 *
 * El motor publica el embudo de estudiantes únicos con una caja por filtro de
 * alumno que se aplicó, cada una con el rótulo de su criterio, y la población
 * objetivo como último paso. La pantalla usa esos rótulos tal cual. Un marco
 * guardado antes de ese arreglo trae dos defectos que esta función no deja
 * pasar a la pantalla:
 *
 * - No trae el paso de la población objetivo: se completa con la población
 *   del marco y la pestaña pide reconstruir (`marcoViejo`).
 * - Con la suite de criterios activa (de alumno o solo de aula), sus pasos
 *   intermedios se contaron con los filtros heredados que la suite apaga: en
 *   HSVG2026 los cuatro pasos valían 29,083 sin recortar a nadie. Esos pasos
 *   no se enseñan; queda el universo y la población objetivo.
 */
import type { EmbudoPaso } from "../../dominio";

/** Rótulos de un marco viejo que se leen con la redacción vigente. */
const ROTULO_VIEJO: Readonly<Record<string, string>> = {
  "Todos los registros de estudiante": "Universo",
  "Condición regular": "Matrícula regular",
};

/** Solo para pasos sin rótulo. */
const ROTULO_POR_ID: Readonly<Record<string, string>> = {
  universo: "Universo",
  poblacion: "Población objetivo",
};

function rotulo(paso: EmbudoPaso): string {
  const label = (paso.label ?? "").trim();
  if (!label) return ROTULO_POR_ID[paso.id] ?? paso.id;
  if (ROTULO_VIEJO[label]) return ROTULO_VIEJO[label];
  const edad = label.match(/^Con (\d+) años o más$/);
  if (edad) return `Edad ≥ ${edad[1]} años`;
  return label;
}

function noVacio(v: unknown): boolean {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === "object") return Object.keys(v).length > 0;
  return false;
}

/**
 * Misma regla que `.cm_criterios_seleccion_activa` del motor, sobre la
 * selección que viaja en el marco: criterios por variable, mínimo de elegibles,
 * rangos de nivel o cursos-horario excluidos a mano.
 */
export function seleccionActiva(seleccion: unknown): boolean {
  if (!seleccion || typeof seleccion !== "object" || Array.isArray(seleccion)) return false;
  const s = seleccion as Record<string, unknown>;
  return noVacio(s.byVariable) || noVacio(s.minEligible) || noVacio(s.courseLevelRanges) || noVacio(s.manualExcludedClassrooms);
}

export type FlujoPoblacion = { pasos: EmbudoPaso[]; marcoViejo: boolean };

export function pasosFlujoPoblacion(
  embudo: readonly EmbudoPaso[] | null,
  { suiteActiva, poblacionN }: { suiteActiva: boolean; poblacionN: number },
): FlujoPoblacion | null {
  if (!embudo || !embudo.length) return null;
  const tienePoblacion = embudo.some((p) => p.id === "poblacion");
  const pasoPoblacion: EmbudoPaso = { id: "poblacion", label: "Población objetivo", conteo: poblacionN, porQue: "" };
  let pasos: EmbudoPaso[];
  if (tienePoblacion) {
    pasos = [...embudo];
  } else if (suiteActiva) {
    const universo = embudo.find((p) => p.id === "universo") ?? embudo[0];
    pasos = poblacionN > 0 ? [universo, pasoPoblacion] : [universo];
  } else {
    pasos = poblacionN > 0 ? [...embudo, pasoPoblacion] : [...embudo];
  }
  return { pasos: pasos.map((p) => ({ ...p, label: rotulo(p) })), marcoViejo: !tienePoblacion };
}
