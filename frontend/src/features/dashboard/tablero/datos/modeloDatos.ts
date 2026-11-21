/**
 * Lecturas de la sección Datos (etapa E3): qué preguntas se listan, cuáles pueden
 * ser filtro, qué escalas admiten extremos y qué ejemplos reales sirven para explicar
 * el mínimo de casos. Todo sale de la fuente que da R (`GET /fuente`) y del
 * documento; nada se calcula aquí.
 *
 * Puro: lo prueba `modeloDatos.test.ts`.
 */

import { extremosDeEscala } from "../modelo/operaciones";
import type { Agrupacion, CategoriaDeCorte, Consulta, FuenteDelTablero, MinimoCasos, Resultado, Tablero, VariableDeFuente } from "../modelo/tipos";

export const NOMBRE_TIPO: Record<VariableDeFuente["tipo"], string> = {
  unica: "Una opción",
  multiple: "Varias opciones",
  escala: "Escala",
  numerica: "Numérica",
};

export type GrupoDePreguntas = { id: string; seccion: string; preguntas: VariableDeFuente[] };

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Preguntas por sección del cuestionario, en el orden de la fuente, filtradas por la búsqueda. */
export function preguntasPorSeccion(fuente: FuenteDelTablero, tablero: Pick<Tablero, "rotulos">, busqueda: string): GrupoDePreguntas[] {
  const q = sinTildes(busqueda.trim());
  const grupos = new Map<string, GrupoDePreguntas>();
  for (const v of fuente.variables) {
    const seccion = v.seccion_raiz?.etiqueta ?? "Sin sección";
    const texto = sinTildes([v.etiqueta, tablero.rotulos[v.variable] ?? "", seccion, NOMBRE_TIPO[v.tipo]].join(" "));
    if (q && !texto.includes(q)) continue;
    const id = v.seccion_raiz?.id ?? "";
    let g = grupos.get(id);
    if (!g) {
      g = { id, seccion, preguntas: [] };
      grupos.set(id, g);
    }
    g.preguntas.push(v);
  }
  return [...grupos.values()];
}

/** Preguntas que R acepta como filtro del lector (`sirve_como_corte`). */
export function filtrosCandidatos(fuente: FuenteDelTablero): VariableDeFuente[] {
  return fuente.variables.filter((v) => v.sirve_como_corte);
}

/** Categorías de un filtro con menos casos que el mínimo: el lector no las puede elegir. */
export function categoriasChicas(v: VariableDeFuente): CategoriaDeCorte[] {
  return v.categorias.filter((c) => c.menos_del_minimo);
}

/** Nombre de una pregunta para el analista: el rótulo del tablero o el enunciado. */
export function nombreDe(v: VariableDeFuente, tablero: Pick<Tablero, "rotulos">): string {
  return tablero.rotulos[v.variable] ?? v.etiqueta ?? v.variable;
}

export type EscalaConExtremos = {
  /** Lista de opciones que comparten las preguntas (o la pregunta, si no declara lista). */
  clave: string;
  preguntas: VariableDeFuente[];
  extremos: { favorable: Agrupacion; desfavorable: Agrupacion };
};

/**
 * Escalas a las que se les pueden sumar los extremos: solo preguntas declaradas como
 * escala (`ordinal`, decisión del dueño del 2026-11-21), agrupadas por su lista de
 * opciones, con los extremos que salen de sus códigos.
 */
export function escalasConExtremos(fuente: FuenteDelTablero): EscalaConExtremos[] {
  const porLista = new Map<string, EscalaConExtremos>();
  for (const v of fuente.variables) {
    if (v.ordinal !== true || (v.tipo !== "escala" && v.tipo !== "unica")) continue;
    const extremos = extremosDeEscala(v.opciones);
    if (!extremos) continue;
    const clave = v.lista ?? v.variable;
    const ya = porLista.get(clave);
    if (ya) ya.preguntas.push(v);
    else porLista.set(clave, { clave, preguntas: [v], extremos });
  }
  return [...porLista.values()];
}

/** Consulta de la distribución de una pregunta en todo el estudio, sin filtros. */
export function consultaDeFrecuencia(variable: string): Consulta {
  return { medida: "frecuencia", variables: [variable], cruce: null, cortes: false, filtro: null, items: [], comparar_total: false };
}

/** Opciones que el tablero publicado oculta en todo el estudio por tener de 1 a 4 casos. */
export function opcionesOcultas(r: Resultado | null | undefined): string[] {
  if (!r) return [];
  return r.celdas.filter((c) => c.estado === "suprimida" && c.codigo !== null && !c.segmento_codigo).map((c) => c.codigo as string);
}

export type EjemploDelMinimo = { pregunta: string; categoria: string; casos: number | null };

/**
 * Ejemplos reales para explicar el mínimo de casos, tomados de las categorías de los
 * filtros (las únicas con su número de casos en la fuente): una con menos de
 * `suprimir`, una entre `suprimir` e `insuficiente` y una con `insuficiente` o más.
 */
export function ejemplosDelMinimo(
  fuente: FuenteDelTablero,
  tablero: Pick<Tablero, "rotulos" | "cortes">,
  minimo: MinimoCasos,
): { chica: EjemploDelMinimo | null; media: EjemploDelMinimo | null; grande: EjemploDelMinimo | null } {
  const orden = [
    ...tablero.cortes.variables.map((v) => fuente.variables.find((x) => x.variable === v)).filter((v): v is VariableDeFuente => !!v),
    // De las candidatas, solo las que el lector podría usar: dos o más categorías con casos.
    ...filtrosCandidatos(fuente).filter((v) => v.categorias.filter((c) => !c.menos_del_minimo).length >= 2),
  ];
  const buscar = (cumple: (c: CategoriaDeCorte) => boolean): EjemploDelMinimo | null => {
    for (const v of orden) {
      const c = v.categorias.find(cumple);
      if (c) return { pregunta: nombreDe(v, tablero), categoria: c.etiqueta ?? c.codigo, casos: c.menos_del_minimo ? null : c.n };
    }
    return null;
  };
  return {
    chica: buscar((c) => c.menos_del_minimo || (c.n > 0 && c.n < minimo.suprimir)),
    media: buscar((c) => !c.menos_del_minimo && c.n >= minimo.suprimir && c.n < minimo.insuficiente),
    grande: buscar((c) => !c.menos_del_minimo && c.n >= minimo.insuficiente),
  };
}
