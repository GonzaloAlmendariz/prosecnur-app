// Las opciones de la pregunta en Codificar: el texto de un "Otro" se recodifica, antes que nada, a las opciones que
// la pregunta ya tiene. Puro.
//
// Dos piezas:
// - si una pregunta de texto suelta es el "Otro" de una cerrada, y cuál es esa cerrada (para unirlas desde
//   Codificar sin volver a Preguntas);
// - qué respuestas sin código coinciden con una opción de la pregunta (la sugerencia de pasarlas a ella).
//
// Los códigos creados en el texto antes de unirlo los traslada el motor (api/R/codificacion_absorber_otro.R).

import type { Grupo, PreguntaAbierta, RespuestaUnica } from "../../../api/codificacion";
import { textoPlano } from "../../../lib/textoPlano";
import { agruparCandidatas, CONFIANZA_SUGERIDA, esCerrada, esEmparejada, rotuloEsOtro } from "../preguntas/modeloUnidades";
import { normalizarTextoCodif, sinMarcadores } from "../sugerenciasModulo";

/** Sufijos con que los formularios nombran el texto de un "Otro" (Kobo usa `_other`). */
const SUFIJO_DE_OTRO = /[_.\- ](otros?|others?|especifique|especificar|specify|detalle|detail|desc(ripcion)?)$/i;

/** Si una pregunta de texto es el "Otro, especifique" de alguna cerrada, por su nombre o por su rótulo. */
export function esTextoDeOtro(p: Pick<PreguntaAbierta, "tipo" | "parent" | "parent_label">): boolean {
  if (p.tipo !== "text") return false;
  return SUFIJO_DE_OTRO.test(p.parent) || rotuloEsOtro(sinMarcadores(textoPlano(p.parent_label ?? "")));
}

/** Las columnas por las que una pregunta de texto aparece en los candidatos del motor. */
function columnasDe(p: PreguntaAbierta): Set<string> {
  return new Set([p.parent, p.col_efectiva, p.parent_col].filter((c): c is string => Boolean(c)));
}

export type MadreDelOtro = {
  /** La cerrada propuesta, o `null` si no hay ninguna clara. */
  sugerida: PreguntaAbierta | null;
  /** Todas las cerradas con las que se puede unir: la propuesta primero, luego el orden del formulario. */
  opciones: PreguntaAbierta[];
};

/**
 * La pregunta cerrada de la que es el "Otro" una pregunta de texto suelta. Solo cuentan las cerradas que no tienen
 * ya su texto emparejado. Propone, en este orden: la que el motor sugiere por el nombre (`candidatos_texto` desde
 * 0.6), una cerrada con opción "Otro" de la misma sección y, si el texto se rotula como un "Otro", la cerrada que
 * va justo antes en el formulario.
 *
 * Devuelve `null` si la pregunta no es de texto, ya está unida o no parece un "Otro" y nadie la propone.
 */
export function madreDelOtro(texto: PreguntaAbierta, todas: readonly PreguntaAbierta[]): MadreDelOtro | null {
  if (texto.tipo !== "text") return null;
  // Ya es el texto de una pareja: se codifica dentro de ella.
  const propias = columnasDe(texto);
  if (todas.some((p) => esEmparejada(p) && p.text_col && propias.has(p.text_col))) return null;
  const libres = todas.filter((p) => p !== texto && esCerrada(p) && !esEmparejada(p) && p.status !== "no-aplica");
  if (!libres.length) return null;
  const { sugeridas } = agruparCandidatas(texto, libres);
  const pareceOtro = esTextoDeOtro(texto);
  // Una abierta que no se rotula como "Otro" solo se une si el motor la propone por el nombre. La vecina de sección
  // con opción "Otro" no basta: en la demo del 16-12, "¿Qué cambiaría de la carrera?" salía como el "Otro" de
  // Canales solo por estar en la misma sección.
  const propuestaPorElMotor = (p: PreguntaAbierta) =>
    (p.candidatos_texto ?? []).some((c) => propias.has(c.col) && (c.confianza ?? 0) >= CONFIANZA_SUGERIDA);
  let sugerida = (pareceOtro ? sugeridas[0] : sugeridas.find(propuestaPorElMotor)) ?? null;
  if (!sugerida && pareceOtro && texto.q_order != null) {
    const antes = libres
      .filter((p) => p.q_order != null && p.q_order < (texto.q_order as number))
      .sort((a, b) => (b.q_order as number) - (a.q_order as number));
    sugerida = antes[0] ?? null;
  }
  if (!sugerida && !pareceOtro) return null;
  const orden = [...libres].sort((a, b) => (a.q_order ?? 999999) - (b.q_order ?? 999999));
  return { sugerida, opciones: sugerida ? [sugerida, ...orden.filter((p) => p !== sugerida)] : orden };
}

/** Los rótulos de las opciones de una cerrada, en su orden, si el motor los manda. */
export function rotulosDeOpciones(p: PreguntaAbierta): string[] {
  const opciones = p.tipo === "select_multiple" ? p.opciones_sm ?? [] : p.opciones_so ?? [];
  return opciones.map((o) => sinMarcadores(textoPlano(o.label)) || o.codigo);
}

// ---------- Coincidencias con las opciones ----------

/** Largo mínimo para que un texto contenido en otro cuente como coincidencia ("TV" no basta). */
const LARGO_MINIMO = 4;

function normalizar(texto: string): string {
  return normalizarTextoCodif(texto).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Si `corto` aparece dentro de `largo` como palabras enteras. */
function contienePalabras(largo: string, corto: string): boolean {
  if (corto.length < LARGO_MINIMO) return false;
  return ` ${largo} `.includes(` ${corto} `);
}

/**
 * Las respuestas sin código que coinciden con una opción de la pregunta, con la opción a la que pasarían. Coincide
 * la que dice lo mismo que la opción ("redes sociales" con "Redes sociales") o la que la contiene entera ("por las
 * redes sociales"), sin tildes ni mayúsculas. La opción "Otro" no se propone: pasar ahí es dejarla como estaba. Una
 * respuesta que calza con dos opciones no se propone.
 */
export function coincidenciasConOpciones(
  respuestas: readonly RespuestaUnica[],
  grupos: readonly Grupo[],
): Map<string, Grupo> {
  const opciones = grupos
    .filter((g) => g.origen === "existente" && !rotuloEsOtro(g.etiqueta))
    .map((g) => ({ grupo: g, rotulo: normalizar(g.etiqueta) }))
    .filter((o) => o.rotulo.length > 0);
  const conCodigo = new Set(grupos.flatMap((g) => g.respuestas));
  const salida = new Map<string, Grupo>();
  if (!opciones.length) return salida;
  for (const r of respuestas) {
    if (conCodigo.has(r.texto_normalizado)) continue;
    const texto = normalizar(r.texto);
    if (!texto) continue;
    const calzan = opciones.filter((o) => o.rotulo === texto || contienePalabras(texto, o.rotulo) || contienePalabras(o.rotulo, texto));
    // Igualdad exacta gana a la contención; dos opciones posibles no se deciden solas.
    const exactas = calzan.filter((o) => o.rotulo === texto);
    const elegidas = exactas.length ? exactas : calzan;
    if (elegidas.length === 1) salida.set(r.texto_normalizado, elegidas[0].grupo);
  }
  return salida;
}

// ---------- Tramos del panel de códigos ----------

export type TramoDeCodigos = "opciones" | "nuevos";

/**
 * Dónde empieza cada tramo del panel: antes de la primera tarjeta de cada clase y cada vez que cambia. Sin opciones
 * de la pregunta (una abierta) no hay tramos: todo es un código.
 */
export function tramosDeTarjetas(grupos: readonly Pick<Grupo, "origen">[]): Map<number, TramoDeCodigos> {
  const tramos = new Map<number, TramoDeCodigos>();
  if (!grupos.some((g) => g.origen === "existente")) return tramos;
  let anterior: TramoDeCodigos | null = null;
  grupos.forEach((g, i) => {
    const tramo: TramoDeCodigos = g.origen === "existente" ? "opciones" : "nuevos";
    if (tramo !== anterior) tramos.set(i, tramo);
    anterior = tramo;
  });
  return tramos;
}
