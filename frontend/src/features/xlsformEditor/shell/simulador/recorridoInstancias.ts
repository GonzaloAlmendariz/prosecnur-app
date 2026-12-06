// Recorrido de las vueltas en "Probar formulario" con repeticiones anidadas (C8, 2026-12-06). "Siguiente" en la última
// página de una repetición pasa a su próxima vuelta; si la de adentro ya no tiene otra, la de afuera es la que pasa a
// su próxima vuelta, y así hacia afuera. "Anterior" en la primera página hace lo mismo hacia atrás.

import type { BuilderStructure } from "../../types";
import { cadenaDe, claveConteo, claveInstancia, cuantasInstancias, exteriorActivo, instanciaActiva, rutaHija, type ContextoPrueba, type Repeticion } from "./repeticionesPrueba";

type Ctx = Pick<ContextoPrueba, "instancias" | "repeticiones">;

/** Índices de las páginas que viven dentro de la repetición (también las de una repetición de adentro). */
export function paginasDe(rep: Repeticion, repsDePaginas: readonly (Repeticion | null)[], ctx: Ctx): number[] {
  return repsDePaginas.flatMap((r, i) => (r && cadenaDe(ctx.repeticiones, r).some((c) => c.id === rep.id) ? [i] : []));
}

export type PasoDeVuelta = { activas: Record<string, number>; pagina: number };

/**
 * Adónde lleva "Siguiente" (o "Anterior") desde la página: la vuelta que sigue de la repetición más de adentro que
 * termina (o empieza) en esa página y todavía tiene otra. null si el paso es a la página de al lado.
 */
export function pasoDeVuelta(
  direccion: 1 | -1,
  pagina: number,
  repDePagina: Repeticion | null,
  repsDePaginas: readonly (Repeticion | null)[],
  ctx: Ctx,
  activas: Readonly<Record<string, number>>,
): PasoDeVuelta | null {
  if (!repDePagina) return null;
  for (const rep of cadenaDe(ctx.repeticiones, repDePagina).reverse()) {
    const pags = paginasDe(rep, repsDePaginas, ctx);
    const borde = direccion === 1 ? pags[pags.length - 1] : pags[0];
    if (pagina !== borde) return null;
    const k = instanciaActiva(ctx, rep, activas);
    const n = cuantasInstancias(ctx, rep, activas);
    const otra = k + direccion;
    if (otra >= 1 && otra <= n) {
      return {
        activas: { [claveConteo(rep.id, exteriorActivo(ctx, rep, activas))]: otra },
        pagina: direccion === 1 ? pags[0]! : pags[pags.length - 1]!,
      };
    }
  }
  return null;
}

/** Las respuestas sin las de una vuelta quitada (y las de las repeticiones de adentro de esa vuelta). */
export function sinRespuestasDeVuelta<T>(respuestas: Readonly<Record<string, T>>, rep: Repeticion, exterior: string, k: number, ctx: Ctx): Record<string, T> {
  const ruta = rutaHija(exterior, k);
  const nombres = new Set<string>();
  ctx.repeticiones.forEach((r) => {
    if (cadenaDe(ctx.repeticiones, r).some((c) => c.id === rep.id)) r.hijos.forEach((h) => nombres.add(h));
  });
  return Object.fromEntries(Object.entries(respuestas).filter(([clave]) => {
    const i = clave.lastIndexOf("#");
    if (i < 0 || !nombres.has(clave.slice(0, i))) return true;
    const r = clave.slice(i + 1);
    return r !== ruta && !r.startsWith(`${ruta}.`) && clave !== claveInstancia(clave.slice(0, i), ruta);
  }));
}

/** Cómo se dice en qué vuelta está una pregunta pendiente: "2 de 3" o, anidada, "2 de 3, en la vuelta 1". */
export function rotuloDeVuelta(ruta: string, n: number): string {
  const i = ruta.lastIndexOf(".");
  return i < 0 ? `${ruta} de ${n}` : `${ruta.slice(i + 1)} de ${n}, en la vuelta ${ruta.slice(0, i)}`;
}

/**
 * ¿La sección se ve en otra vuelta? Su condición y las de las secciones que la contienen, evaluadas con las respuestas
 * de esa vuelta (no con las de la vuelta que se está mirando): una sección de adentro puede verse en una vuelta y no en
 * otra, y lo obligatorio de esa vuelta debe contar al finalizar.
 */
export function seccionVisibleEn(
  structure: Pick<BuilderStructure, "sections" | "byRow"> | null,
  seccion: string,
  visible: (relevant: string) => boolean,
): boolean {
  let id: string | null = seccion;
  for (let i = 0; id && i < 100; i += 1) {
    const meta: ReturnType<BuilderStructure["sections"]["get"]> = structure?.sections.get(id);
    if (!meta) return true;
    const relevant = meta.rowIndex != null ? structure?.byRow.get(meta.rowIndex)?.relevant?.trim() : "";
    if (relevant && !visible(relevant)) return false;
    id = meta.parentId;
  }
  return true;
}
