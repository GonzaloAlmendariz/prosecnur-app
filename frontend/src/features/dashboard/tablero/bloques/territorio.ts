/**
 * Lecturas puras de los mapas y las áreas ordenadas (etapa E6, contrato 12.3).
 *
 * El resultado de un bloque de mapa trae `territorio.areas`: por categoría
 * territorial, su área (ubigeo), su cifra (`valor`), su base y su estado. Aquí
 * solo se elige qué cifra se muestra (el resultado o los casos del área, que
 * son su base), se ordena y se escribe; nada se calcula.
 *
 * Archivo puro: sin React.
 */

import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { AreaDelResultado, Celda, MinimoCasos, Resultado, TerritorioDelResultado } from "../modelo/tipos";

/** Qué muestra el mapa: la cifra del bloque o los casos de cada área. */
export type MedidaDelMapa = "cifra" | "casos";

/** Cifra que se dibuja en un área con la medida elegida, o `null` si no tiene. */
export function valorDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado): number | null {
  if (a.estado === "sin_casos") return null;
  if (medida === "casos") return t.cifra?.tipo === "cobertura" ? (a.n ?? null) : a.base !== null && a.base > 0 ? a.base : null;
  if (t.cifra?.tipo === "cobertura") return a.n ?? (a.estado === "publicable" ? a.valor : null);
  return a.estado === "publicable" ? a.valor : null;
}

/** ¿La cifra del área se escribe como casos? Los casos del área, o la cobertura cuando R manda los casos. */
export function enCasos(medida: MedidaDelMapa, t: TerritorioDelResultado, a?: AreaDelResultado): boolean {
  if (medida === "casos") return true;
  return t.cifra?.tipo === "cobertura" && (a ? a.n !== null : t.areas.some((x) => x.n !== null));
}

/** La cifra de un área en palabras: "21.6 %", "210 casos", "2.85" o su causa ("Sin casos", "Menos de 5 casos"). */
export function textoDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, minimo: MinimoCasos): string {
  if (a.estado === "sin_casos") return "Sin casos";
  const v = valorDelArea(a, medida, t);
  if (v !== null) {
    if (enCasos(medida, t, a)) return formatoCasos(v);
    return t.cifra?.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v);
  }
  if (t.cifra === null && medida === "cifra") return "Sin cifra elegida";
  if (a.estado === "base_insuficiente") return a.n !== null ? `${formatoCasos(a.n)}, sin porcentaje` : "Sin porcentaje";
  if (a.estado === "suprimida") return `Menos de ${minimo.suprimir} casos`;
  return "Sin cifra";
}

/** Áreas de mayor a menor cifra; las que no tienen van al final, en su orden. */
export function ordenarAreas(areas: readonly AreaDelResultado[], medida: MedidaDelMapa, t: TerritorioDelResultado): AreaDelResultado[] {
  return areas
    .map((a, i) => ({ a, i, v: valorDelArea(a, medida, t) }))
    .sort((x, y) => (x.v === null ? (y.v === null ? x.i - y.i : 1) : y.v === null ? -1 : y.v - x.v || x.i - y.i))
    .map((x) => x.a);
}

/** Nombre de un área: el rótulo de su categoría, o su código si no lo tiene. */
export const nombreDelArea = (a: AreaDelResultado) => a.etiqueta?.trim() || a.codigo;

/**
 * El área como celda, para el detalle del puntero: con los casos, el valor es la base del área y la escala es
 * de conteo; con la cifra, la de R. Un área sin casos llega publicable y sin valor ("Sin casos").
 */
export function celdaDelArea(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, r: Resultado): { celda: Celda; resultado: Resultado } {
  const casos = enCasos(medida, t, a);
  const valor = valorDelArea(a, medida, t);
  const estado = a.estado === "sin_casos" || a.estado === null ? "publicable" : a.estado;
  const celda: Celda = {
    codigo: a.codigo,
    etiqueta: nombreDelArea(a),
    segmento_codigo: null,
    segmento_etiqueta: null,
    valor: estado === "publicable" ? valor : null,
    n: casos ? null : a.n,
    denominador: a.base,
    estado,
    estado_crudo: null,
    valor_total: null,
    diferencia: null,
  };
  return { celda, resultado: { ...r, base: a.base, escala: casos ? "conteo" : t.cifra?.tipo === "promedio" ? "media" : "proporcion", corte: r.corte } };
}

/** Las áreas con base pequeña (modo aviso), para una sola nota al pie. */
export function notaDeBasePequena(areas: readonly AreaDelResultado[], umbral: number): string | null {
  const chicas = areas.filter((a) => a.base_pequena).map(nombreDelArea);
  if (!chicas.length) return null;
  const lista = chicas.length === 1 ? chicas[0] : `${chicas.slice(0, -1).join(", ")} y ${chicas[chicas.length - 1]}`;
  return `Base pequeña en ${lista} (menos de ${umbral} casos): leer con cuidado`;
}

/** Áreas del filtro sobre la propia pregunta territorial (aviso `filtro_territorial_marcado`). */
export function codigosMarcados(r: Resultado): string[] {
  return r.avisos.filter((a) => a.codigo === "filtro_territorial_marcado").flatMap((a) => a.codigos);
}
