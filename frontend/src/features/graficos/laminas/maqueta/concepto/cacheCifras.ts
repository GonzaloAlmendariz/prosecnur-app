// La memoria de las cifras de la maqueta: por gráfico (su definición, la de su lámina y el estilo del informe), para que
// volver a una lámina o cambiar uno de cuatro gráficos no recalcule los demás. Puro salvo el mapa del módulo.

import type { ComposicionMaqueta, DibujoMaqueta } from "../../../../../api/graficosMaqueta";
import type { Slide } from "../../../../../api/graficos";
import { CAMPOS_TEXTO } from "../../previaLaminas";
import { SLIDE_GRAF_SLOTS } from "../../../store";
import { esSlotCifra } from "../../../iconos/composicion";

const TOPE = 400;
const memoria = new Map<string, DibujoMaqueta>();
/** Lo último que se dibujó en cada ranura: sigue a la vista mientras llega lo nuevo. */
const ultimo = new Map<string, DibujoMaqueta>();

const conGrafico = (v: unknown): boolean => !!v && typeof v === "object" && typeof (v as { graficador?: unknown }).graficador === "string" && !!(v as { graficador: string }).graficador;

/** Las ranuras de la lámina con un gráfico (o una cifra) que calcular. */
export function slotsConGrafico(slide: Slide): string[] {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  const conocidas = new Set<string>(SLIDE_GRAF_SLOTS[slide.tipo] ?? []);
  return Object.keys(payload).filter((k) => (conocidas.has(k) || esSlotCifra(k)) && conGrafico(payload[k]));
}

/** Lo de la lámina que no es un gráfico ni un texto: filtros, composición, dependencia. Escribir un título no recalcula. */
function restoDeLamina(slide: Slide): unknown {
  const payload = { ...((slide.payload ?? {}) as Record<string, unknown>) };
  for (const c of CAMPOS_TEXTO) delete payload[c];
  for (const k of Object.keys(payload)) if (conGrafico(payload[k])) delete payload[k];
  if (payload.meta && typeof payload.meta === "object") {
    const { antetitulo: _a, nombre: _n, ...meta } = payload.meta as Record<string, unknown>;
    if (Object.keys(meta).length) payload.meta = meta; else delete payload.meta;
  }
  return { tipo: slide.tipo, ...payload };
}

/** El gráfico del que dependen los demás (`meta.dependencia`): su pregunta decide la base de ellos. */
function filtroDeLamina(slide: Slide): unknown {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  const dep = (payload.meta as { dependencia?: { de?: unknown } } | null | undefined)?.dependencia;
  return dep ? payload[String(dep.de)] ?? null : null;
}

export function clavesDeCifras(slide: Slide, contexto: string): Map<string, string> {
  const resto = JSON.stringify([restoDeLamina(slide), filtroDeLamina(slide)]), payload = slide.payload as Record<string, unknown>;
  return new Map(slotsConGrafico(slide).map((s) => [s, `${contexto}|${resto}|${s}|${JSON.stringify(payload[s])}`]));
}

/** La lámina con sólo esas ranuras: el motor calcula lo que falta y nada más. Con dependencia va entera: se calculan juntas. */
export function laminaConSlots(slide: Slide, slots: readonly string[]): Slide {
  if (filtroDeLamina(slide)) return slide;
  const payload = Object.fromEntries(Object.entries((slide.payload ?? {}) as Record<string, unknown>).filter(([k, v]) => !conGrafico(v) || slots.includes(k)));
  return { ...slide, payload } as Slide;
}

export const leerCifras = (clave: string): DibujoMaqueta | undefined => memoria.get(clave);
export const leerUltimo = (ranura: string): DibujoMaqueta | undefined => ultimo.get(ranura);

export function guardarCifras(clave: string, ranura: string, d: DibujoMaqueta): void {
  if (memoria.size >= TOPE) { const vieja = memoria.keys().next().value; if (vieja !== undefined) memoria.delete(vieja); }
  memoria.set(clave, d);
  ultimo.set(ranura, d);
}

/** Cómo sale cada lámina de varios gráficos, por las cifras que la componen. */
const composiciones = new Map<string, ComposicionMaqueta>();
export const leerComposicion = (firma: string): ComposicionMaqueta | undefined => composiciones.get(firma);
export function guardarComposicion(firma: string, c: ComposicionMaqueta): void {
  if (composiciones.size >= TOPE) { const vieja = composiciones.keys().next().value; if (vieja !== undefined) composiciones.delete(vieja); }
  composiciones.set(firma, c);
}

export function olvidarCifras(): void { memoria.clear(); ultimo.clear(); composiciones.clear(); }
