// Una lámina que cita un indicador ("base$ind:<id>", ADR 0153 §5) se nombra por el nombre del indicador en la maqueta,
// la miniatura y la Estructura, nunca por su id. Los modelos de la lámina (`ranurasDeMaqueta`, `tituloQueSale`,
// `preguntasDeLamina`) buscan el nombre en la lista de variables; aquí cada indicador citado se suma a esa lista como una
// variable más, con su nombre por etiqueta. Sin fetch: la lista de indicadores por base la pasa el hook que la lee.

import type { Slide } from "../../../api/graficos";
import type { VarWithSource } from "../useVariables";
import type { IndicadorDeLamina } from "../useIndicadoresDeBase";
import { baseDeRefIndicador, esRefIndicador, idDeRefIndicador } from "../refIndicador";

/** El rótulo de un indicador cuya base todavía no se leyó (o no se pudo leer). */
export const ROTULO_INDICADOR = "Indicador";
/** El rótulo de un indicador citado que ya no existe en su base. */
export const ROTULO_INDICADOR_RETIRADO = "Indicador retirado";

function juntarRefs(valor: unknown, salida: Set<string>): void {
  if (esRefIndicador(valor)) salida.add(valor);
  else if (Array.isArray(valor)) valor.forEach((v) => juntarRefs(v, salida));
  else if (valor && typeof valor === "object") Object.values(valor as Record<string, unknown>).forEach((v) => juntarRefs(v, salida));
}

/** Las refs de indicador que citan las láminas, sin repetir y en orden de aparición. */
export function refsDeIndicadorEnLaminas(slides: readonly Pick<Slide, "payload">[]): string[] {
  const refs = new Set<string>();
  for (const s of slides) juntarRefs(s.payload, refs);
  return [...refs];
}

/** La base de la que se lee el indicador: la de la ref o, si va suelta ("ind:x"), la base activa. */
export function baseDeIndicadorCitado(ref: string, baseActiva: string | null): string | null {
  return baseDeRefIndicador(ref) ?? baseActiva;
}

/**
 * La base de una ref suelta: la activa o, en un estudio de una sola base (que no declara una activa), la única. Sin esto
 * los indicadores no se leían y la tabla los listaba todos como "Indicador".
 */
export function baseDeIndicadoresSueltos(baseActiva: string | null | undefined, sources: readonly { name: string }[] | null | undefined): string | null {
  return baseActiva || (sources?.length === 1 ? sources[0].name : null);
}

/** Las bases cuyos indicadores hay que leer para nombrar las refs. */
export function basesDeIndicadores(refs: readonly string[], baseActiva: string | null): string[] {
  return [...new Set(refs.map((r) => baseDeIndicadorCitado(r, baseActiva)).filter((b): b is string => !!b))];
}

/**
 * Cada indicador citado como variable `ind:<id>` de su base, con su nombre por etiqueta. Si la base ya se leyó y el id
 * no está, la etiqueta es "Indicador retirado"; si la base no se leyó todavía, "Indicador". Las de la base activa van
 * primero: una ref suelta ("ind:x") se resuelve contra ella.
 */
export function variablesDeIndicadores(
  refs: readonly string[],
  baseActiva: string | null,
  porBase: ReadonlyMap<string, readonly IndicadorDeLamina[]>,
): VarWithSource[] {
  const vistas = new Map<string, VarWithSource>();
  for (const ref of refs) {
    const id = idDeRefIndicador(ref);
    const base = baseDeIndicadorCitado(ref, baseActiva);
    if (!id || !base) continue;
    const clave = `${base}$ind:${id}`;
    if (vistas.has(clave)) continue;
    const lista = porBase.get(base);
    const label = lista ? lista.find((i) => i.id === id)?.nombre ?? ROTULO_INDICADOR_RETIRADO : ROTULO_INDICADOR;
    vistas.set(clave, { name: `ind:${id}`, label, tipo: "indicador", seccion: "", graphable: false, source: base });
  }
  return [...vistas.values()].sort((a, b) => Number(b.source === baseActiva) - Number(a.source === baseActiva));
}

/** El nombre de una ref sin variable que la nombre: un indicador no muestra su id. */
export function nombreDeRefSinVariable(ref: string, nombre: string): string {
  return esRefIndicador(ref) ? ROTULO_INDICADOR : nombre;
}
