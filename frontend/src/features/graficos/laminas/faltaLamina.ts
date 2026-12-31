// Lo que le falta a una lámina para poder dibujarse (Q4-2 y Q4-4 de la prueba con Arte, 2026-11-07). Mientras falte un
// dato obligatorio no se sabe cómo va a salir: el inspector no dice «Sale como imagen» y el visor no pide la vista previa
// al motor (que respondería con un error de dibujo), sino que deja la maqueta con lo que falta. Cubre la brecha entre
// grupos (aperturas del resumen y recetario), que tiene un orden de elección declarado, y el indicador (R5-2): el
// panorama, el contraste entre públicos y las fortalezas no se dibujan sin `corte` (el motor aborta: graficos_panorama_plan.R,
// graficos_fortalezas_plan.R, graficos_ola4_plan.R). Pura: sin React.

import type { GraficadorMetadata, GraficadorRef, Slide } from "../../../api/graficos";
import { hasConfiguredChartDataArgs } from "../slidePreviewModel";
import { SLIDE_GRAF_SLOTS } from "../store";
import { esSoloDeIndicadores } from "../indicadoresEnLamina";
import { corteDe, esEntreGrupos, faltaEnBrecha } from "./brecha/modeloBrechaGrupos";

/** Lo que dice la maqueta cuando falta el indicador: el mismo texto que la brecha entre grupos. */
export const FALTA_INDICADOR = "Faltan las respuestas que suman el indicador.";

/** La combinación de respuestas no se dibuja sin los tipos que reúnen las opciones. */
export const FALTAN_TIPOS = "Falta definir los tipos de respuesta.";

/** Un gráfico elegido sin su pregunta: el motor deja la lámina en blanco. */
export const FALTA_PREGUNTA = "Falta elegir la pregunta del gráfico.";

/** Lo mismo en los gráficos que solo toman indicadores. */
export const FALTAN_INDICADORES = "Faltan los indicadores del gráfico.";

/** Lo que se dice de un gráfico sin sus datos: su pregunta o sus indicadores. */
export const textoSinPregunta = (graficador: string): string => (esSoloDeIndicadores(graficador) ? FALTAN_INDICADORES : FALTA_PREGUNTA);

/** Los gráficos que no se dibujan sin indicador (`corte` sin valor por defecto en el motor). */
const SUMAN_INDICADOR: ReadonlySet<string> = new Set(["p_panorama", "p_fortalezas", "p_dumbbell"]);

const comoRef = (v: unknown): GraficadorRef | null =>
  v && typeof v === "object" && !Array.isArray(v) && typeof (v as GraficadorRef).graficador === "string" ? (v as GraficadorRef) : null;

const conTipos = (grupos: unknown): boolean =>
  Array.isArray(grupos) && grupos.some((x) => Array.isArray((x as { codigos?: unknown } | null)?.codigos) && (x as { codigos: unknown[] }).codigos.length > 0);

/** Lo que falta en un gráfico, o `null`. */
export function faltaEnGrafico(g: GraficadorRef): string | null {
  const args = g.args ?? {};
  if (g.graficador === "p_dumbbell" && esEntreGrupos(args)) return faltaEnBrecha(args);
  if (SUMAN_INDICADOR.has(g.graficador) && !corteDe(args).length) return FALTA_INDICADOR;
  if (g.graficador === "p_tipos_respuesta" && !conTipos(args.grupos) && hasConfiguredChartDataArgs(args, "var_or_vars")) return FALTAN_TIPOS;
  return null;
}

type Fichas = Readonly<Record<string, Pick<GraficadorMetadata, "args"> | undefined>>;

/** ¿El tipo lee una pregunta (`var` o `vars`) y no tiene ninguna? Los que no la leen (cobertura, matriz) no cuentan. */
export function faltaPregunta(g: GraficadorRef, ficha: Fichas[string]): boolean {
  const lee = (ficha?.args ?? []).some((a) => a.name === "var" || a.name === "vars");
  // El panorama y las fortalezas toman todas las preguntas de escala si no se elige ninguna.
  return lee && !SUMAN_INDICADOR.has(g.graficador) && !hasConfiguredChartDataArgs(g.args ?? {}, "var_or_vars");
}

/**
 * Lo primero que falta en los gráficos de la lámina, en el orden de sus ranuras; `null` si nada. Con las fichas de los
 * gráficos se mira también si les falta la pregunta.
 */
export function faltaEnLamina(slide: Slide, fichas?: Fichas): string | null {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  for (const slot of SLIDE_GRAF_SLOTS[slide.tipo] ?? []) {
    const g = comoRef(payload[slot]);
    const falta = g ? faltaEnGrafico(g) ?? (fichas && faltaPregunta(g, fichas[g.graficador]) ? textoSinPregunta(g.graficador) : null) : null;
    if (falta) return falta;
  }
  return null;
}
