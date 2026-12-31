// Qué ranuras de una lámina citan indicadores (ADR 0153 §5, F3.2 y F3.4). Un solo mapa para el selector de pregunta, la
// lista de preguntas y el rótulo del campo: sumar un graficador de indicadores es una línea aquí.
//
// `soloIndicadores`: la ranura no admite preguntas de la base, porque la cifra sale de `indicadores_resumen()` y no de
// una columna. `excluirTipos`: tipos que el motor rechaza en ese gráfico (una cifra única no tiene clasificación; una
// barra con tope no dibuja un neto negativo; una celda de la tabla no lleva una distribución).

import type { TipoIndicador } from "../../api/indicadores";

type IndicadoresDelGraficador = {
  /** Args que citan indicadores. */
  args: readonly string[];
  soloIndicadores: boolean;
  excluirTipos: readonly TipoIndicador[];
};

const INDICADORES_EN_LAMINA: Readonly<Record<string, IndicadoresDelGraficador>> = {
  p_cifra: { args: ["var"], soloIndicadores: false, excluirTipos: ["clasificacion"] },
  p_barras_indicadores: { args: ["vars"], soloIndicadores: true, excluirTipos: ["neto"] },
  // La tabla admite unidades distintas y netos; una clasificación no tiene una cifra por celda.
  p_tabla_indicadores: { args: ["vars"], soloIndicadores: true, excluirTipos: ["clasificacion"] },
  // Los cuadrantes van de 0 a 100 en los dos ejes: porcentajes, puntajes e índices (el motor rechaza un índice que no lo esté).
  p_cuadrantes_indicadores: {
    args: ["vars"], soloIndicadores: true, excluirTipos: ["neto", "promedio", "suma", "razon", "clasificacion", "formula"],
  },
};

export type IndicadoresDeRanura = {
  admiteIndicadores: boolean;
  soloIndicadores: boolean;
  excluirTiposIndicador: readonly TipoIndicador[] | undefined;
};

const SIN_INDICADORES: IndicadoresDeRanura = { admiteIndicadores: false, soloIndicadores: false, excluirTiposIndicador: undefined };

/** Cómo la ranura `arg` del graficador cita indicadores; sin entrada en el mapa, no los admite. */
export function indicadoresDeRanura(graficador: string | null | undefined, arg: string): IndicadoresDeRanura {
  const e = graficador ? INDICADORES_EN_LAMINA[graficador] : undefined;
  if (!e || !e.args.includes(arg)) return SIN_INDICADORES;
  return {
    admiteIndicadores: true,
    soloIndicadores: e.soloIndicadores,
    excluirTiposIndicador: e.excluirTipos.length ? e.excluirTipos : undefined,
  };
}

/** Graficadores cuya lista `vars` es sólo de indicadores: su campo se rotula "Indicadores". */
export const GRAFICADORES_SOLO_INDICADORES: readonly string[] = Object.entries(INDICADORES_EN_LAMINA)
  .filter(([, e]) => e.soloIndicadores && e.args.includes("vars"))
  .map(([g]) => g);

/** ¿El gráfico toma sus cifras solo de indicadores? Una pregunta o una columna de la base no le sirve. */
export const esSoloDeIndicadores = (graficador: string | null | undefined): boolean =>
  !!graficador && GRAFICADORES_SOLO_INDICADORES.includes(graficador);
