/**
 * Lo que el inspector edita de dos gráficos de resumen, sin React:
 *
 * - Total y línea por nivel: sus series (hasta `LINEAS_NIVEL_SERIES`), cada una una agrupación de la pregunta o una de
 *   sus opciones; sin ninguna el motor toma la primera agrupación.
 * - Panorama de varios públicos: la batería de cada base (`comparar_bases[].variables`), de 2 a 12 preguntas con la
 *   primera fija (`variable`).
 *
 * Los topes son los de la tabla de capacidad (`CAPACIDAD_DE_RESUMENES`); aquí no se escribe otro número.
 */

import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import { preguntasQueSeSuman } from "../../modelo/compatibles";
import { LINEAS_NIVEL_SERIES, type Agrupacion, type BaseComparada, type Consulta, type Resultado, type VariableDeFuente } from "../../modelo/tipos";

export type SerieOfrecida = { valor: string; rotulo: string; tipo: "agrupacion" | "opcion" };

/** Las series que ofrece la pregunta de la línea: sus agrupaciones y, después, sus opciones. */
export function seriesOfrecidas(variable: Pick<VariableDeFuente, "opciones"> | undefined, agrupaciones: readonly Agrupacion[]): SerieOfrecida[] {
  return [
    ...agrupaciones.map((g): SerieOfrecida => ({ valor: g.id, rotulo: g.etiqueta, tipo: "agrupacion" })),
    ...(variable?.opciones ?? []).map((o): SerieOfrecida => ({ valor: o.codigo, rotulo: o.etiqueta || o.codigo, tipo: "opcion" })),
  ];
}

/** Lo que el inspector muestra de las series: las ofrecidas con su rótulo y las que se ven encendidas. */
export type SeriesDelInspector = {
  ofrecidas: SerieOfrecida[];
  encendidas: string[];
  /** Sin series elegidas: las encendidas son las que el motor dibuja por defecto. */
  porDefecto: boolean;
};

/**
 * Las series como las dibuja el gráfico. Sin series elegidas, el motor dibuja las suyas (`lineas_nivel.series` del
 * resultado): esas se ven encendidas, no apagadas. Cada rótulo es el del resultado del motor (sus celdas y sus grupos),
 * el mismo que dice el gráfico; sin resultado, el de la pregunta.
 */
export function seriesDelInspector(
  ofrecidas: readonly SerieOfrecida[],
  elegidas: readonly string[],
  resultado: Pick<Resultado, "celdas" | "grupos" | "lineas_nivel"> | null,
): SeriesDelInspector {
  const rotulos = new Map<string, string>();
  for (const c of [...(resultado?.celdas ?? []), ...(resultado?.grupos ?? [])]) if (c.codigo !== null && c.etiqueta && !rotulos.has(c.codigo)) rotulos.set(c.codigo, c.etiqueta);
  for (const s of resultado?.lineas_nivel?.series ?? []) if (s.etiqueta) rotulos.set(s.codigo, s.etiqueta);
  const porDefecto = elegidas.length === 0;
  return {
    ofrecidas: ofrecidas.map((s) => ({ ...s, rotulo: rotulos.get(s.valor) ?? s.rotulo })),
    encendidas: porDefecto ? (resultado?.lineas_nivel?.series ?? []).map((s) => s.codigo) : [...elegidas],
    porDefecto,
  };
}

/** Las series con `valor` encendido o apagado; con el tope lleno, una más no entra. */
export function conSerie(series: readonly string[], valor: string, encendida: boolean): string[] {
  if (!encendida) return series.filter((s) => s !== valor);
  if (series.includes(valor) || series.length >= LINEAS_NIVEL_SERIES) return [...series];
  return [...series, valor];
}

/** La consulta con otra pregunta de niveles y las mismas series. */
export function consultaConNiveles(c: Consulta, niveles: string): Consulta {
  return { ...c, cruce: niveles };
}

/** La consulta con otras series; sin ninguna, el motor elige la primera agrupación. */
export function consultaConSeries(c: Consulta, series: readonly string[]): Consulta {
  return { ...c, lineas_nivel: { series: [...series] } };
}

/** La batería de una base: sus preguntas con la primera de partida (`variable`) siempre al frente. */
export function bateriaDeLaBase(parte: BaseComparada): string[] {
  const resto = (parte.variables ?? []).filter((v) => v !== parte.variable);
  return [parte.variable, ...resto];
}

/** Las preguntas que puede llevar la batería de una base: las de la escala de su primera pregunta. */
export function candidatasDeLaBateria(primera: VariableDeFuente | undefined, variables: readonly VariableDeFuente[], excluidas: readonly string[]): VariableDeFuente[] {
  if (!primera) return [];
  return [primera, ...preguntasQueSeSuman(primera, variables, [primera.variable], excluidas)];
}

/** Los topes de la batería de un panorama: los de la tabla. */
export function topesDeLaBateria(): { minimo: number; maximo: number; causa: string } {
  const t = CAPACIDAD_DE_RESUMENES.panorama.topes.preguntas;
  return { minimo: t?.minimo ?? 2, maximo: t?.maximo ?? 12, causa: t?.causa ?? "" };
}

/** La consulta con la batería de la base `base` en `variables`; la primera pregunta no se quita ni se mueve. */
export function consultaConBateriaDeBase(c: Consulta, base: string, variables: readonly string[]): Consulta {
  const partes = c.comparar_bases ?? [];
  return {
    ...c,
    comparar_bases: partes.map((p) => {
      if (p.base_datos !== base) return p;
      const resto = [...new Set(variables)].filter((v) => v !== p.variable);
      return { ...p, variables: [p.variable, ...resto] };
    }),
  };
}

/** La batería con `variable` encendida o apagada, dentro de los topes. */
export function conPreguntaDeLaBateria(bateria: readonly string[], variable: string, encendida: boolean): string[] {
  const { minimo, maximo } = topesDeLaBateria();
  if (!encendida) return bateria.length <= minimo || variable === bateria[0] ? [...bateria] : bateria.filter((v) => v !== variable);
  if (bateria.includes(variable) || bateria.length >= maximo) return [...bateria];
  return [...bateria, variable];
}
