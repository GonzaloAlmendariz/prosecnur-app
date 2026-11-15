import type { ColumnaDeLaBase, EstadoDeColumna, FilaDeMapeo, MapeoDeDimensiones } from "../../../../../api/monitoreoTerritorialCuotas";

/**
 * Insumos › Mapeo, bloque "Dimensiones de cuota" (ADR 0147 §8): qué columna de la base trae cada dimensión que
 * declaró Hojas de ruta. Puro: arma las filas, el borrador y lo que cambia al guardar.
 */

export type FilaDeDimension = FilaDeMapeo & {
  /** Sexo y edad se leen de sus variables del mapeo; las demás (y las especiales) se eligen aquí. */
  editable: boolean;
  /** "Sexo, de la variable de sexo del mapeo" o vacío. */
  origen: string;
};

/** Las filas que se muestran: las dimensiones del envío y las especiales que aplican (ficha, centro poblado). */
export function filasDeDimensiones(m: MapeoDeDimensiones | null): FilaDeDimension[] {
  if (!m) return [];
  const dims = m.dimensiones.map((d): FilaDeDimension => ({
    ...d,
    editable: d.fuente === "mapeo",
    origen: d.fuente === "sex_var" ? "Se lee de la variable de sexo del mapeo" : d.fuente === "age_var" ? "Se lee de la variable de edad del mapeo" : "",
  }));
  const especiales = m.especiales.filter((e) => e.aplica).map((e): FilaDeDimension => ({ ...e, editable: true, origen: "" }));
  return [...dims, ...especiales];
}

export type Borrador = Record<string, string>;

/** Lo guardado de las filas editables: el punto de partida del borrador. */
export function borradorDe(filas: readonly FilaDeDimension[]): Borrador {
  const b: Borrador = {};
  for (const f of filas) if (f.editable) b[f.clave] = f.columna;
  return b;
}

/** Sólo las claves que cambiaron; `""` quita el mapeo de esa clave. */
export function cambiosDe(filas: readonly FilaDeDimension[], borrador: Borrador): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of filas) {
    if (!f.editable) continue;
    const nuevo = borrador[f.clave] ?? "";
    if (nuevo !== f.columna) out[f.clave] = nuevo;
  }
  return out;
}

export const ROTULO_DE_COLUMNA: Record<EstadoDeColumna, string> = {
  mapeada: "Con columna",
  sin_variable: "Sin columna",
  columna_ausente: "No está en la base",
};

/** Los valores que la base debe traer para una dimensión categórica: sus códigos. */
export const valoresEsperados = (f: Pick<FilaDeMapeo, "niveles" | "tipo">): string =>
  f.tipo === "categorica" ? f.niveles.map((n) => n.codigo).filter(Boolean).join(", ") : "";

/** La opción del selector: el nombre de la columna y, si hay, un valor de ejemplo. */
export function opcionDeColumna(c: ColumnaDeLaBase): { value: string; label: string; textValue: string } {
  return { value: c.nombre, label: c.ejemplo ? `${c.nombre} (ej. ${c.ejemplo})` : c.nombre, textValue: `${c.nombre} ${c.ejemplo}` };
}

/** Cuántas filas quedan sin columna (o apuntan a una que la base no trae). */
export const pendientesDeMapeo = (filas: readonly FilaDeDimension[]): number => filas.filter((f) => f.estado !== "mapeada").length;
