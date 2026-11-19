import {
  PROSECNUR_MODULES,
  type ProsecnurModuleMeta,
  type ProsecnurModuleSectionMeta,
} from "../modules";
import { normalizarToken, parsearDireccion, type DireccionProsecnur } from "./direccion";

/**
 * Hacia dónde va un cambio de vista dentro de un módulo (18 nov 2026). El cuerpo de PageFrame entra desde el
 * lado hacia el que se navegó: la sección siguiente desde la derecha, la pestaña de más abajo desde abajo.
 *
 * - Eje: si cambió la sección es un cambio de sección (aunque también cambie la pestaña); si solo cambió la
 *   pestaña, de pestaña.
 * - Dirección: el orden declarado en `modules.ts` para el módulo de la ruta y su modo. Si alguna de las dos
 *   claves no está en ese orden (alias viejo, sección condicional, pestaña sin declarar), no hay dirección.
 *   Sin `pestana` en la URL rige la primera pestaña de la sección (la de aterrizaje, que se omite de la
 *   dirección). Sin `seccion` en un módulo que la lleva en la query no se sabe cuál es la de aterrizaje
 *   (la decide el estudio): sin dirección.
 * - Sin `modo` en la URL de un módulo con modos, solo hay dirección si todos los juegos de secciones que
 *   contienen las dos claves las ordenan igual. Si el modo cambió entre una vista y otra, no hay dirección:
 *   dos órdenes distintos no se comparan.
 */
export type EjeDeVista = "seccion" | "pestana";
export type SentidoDeVista = "adelante" | "atras";
export type DireccionDelCambio = { eje: EjeDeVista; sentido: SentidoDeVista | null };

type Vista = { pathname: string; search: string };

function metaDe(direccion: DireccionProsecnur): ProsecnurModuleMeta | null {
  return PROSECNUR_MODULES.find((m) => m.slug === direccion.modulo) ?? null;
}

/** Los juegos de secciones que pueden regir la vista: el del modo, o todos si la URL no lo nombra. */
function juegosDeSecciones(meta: ProsecnurModuleMeta, modo: string | undefined): (readonly ProsecnurModuleSectionMeta[])[] {
  if (!meta.modos || meta.modos.length === 0) return [meta.sections];
  if (modo) {
    const declarado = meta.modos.find((m) => normalizarToken(m.id) === modo);
    return declarado ? [declarado.sections] : [];
  }
  return [meta.sections, ...meta.modos.map((m) => m.sections)];
}

/**
 * Compara dos claves en varios órdenes. Devuelve el sentido solo si al menos un orden contiene las dos y
 * todos los que las contienen coinciden.
 */
export function sentidoEnOrdenes(ordenes: readonly (readonly string[])[], antes: string, despues: string): SentidoDeVista | null {
  let sentido: SentidoDeVista | null = null;
  for (const orden of ordenes) {
    const i = orden.indexOf(antes);
    const j = orden.indexOf(despues);
    if (i < 0 || j < 0 || i === j) continue;
    const este: SentidoDeVista = j > i ? "adelante" : "atras";
    if (sentido && sentido !== este) return null;
    sentido = este;
  }
  return sentido;
}

const ids = (items: readonly { id: string }[]): string[] => items.map((item) => normalizarToken(item.id));

export function direccionDelCambio(antes: Vista, despues: Vista): DireccionDelCambio {
  const a = parsearDireccion(antes.pathname, antes.search);
  const b = parsearDireccion(despues.pathname, despues.search);
  if (!a || !b || a.modulo !== b.modulo) {
    // Fuera de la gramática: el eje sale de la query cruda y no hay orden con el que comparar.
    const qa = new URLSearchParams(antes.search);
    const qb = new URLSearchParams(despues.search);
    return { eje: qa.get("seccion") !== qb.get("seccion") ? "seccion" : "pestana", sentido: null };
  }

  const eje: EjeDeVista = a.seccion !== b.seccion ? "seccion" : "pestana";
  const meta = metaDe(b);
  if (!meta || a.modo !== b.modo) return { eje, sentido: null };
  const juegos = juegosDeSecciones(meta, b.modo);

  if (eje === "seccion") {
    if (!a.seccion || !b.seccion) return { eje, sentido: null };
    return { eje, sentido: sentidoEnOrdenes(juegos.map(ids), a.seccion, b.seccion) };
  }

  if (!b.seccion) return { eje, sentido: null };
  const seccion = b.seccion;
  const ordenes = juegos
    .map((juego) => juego.find((s) => normalizarToken(s.id) === seccion)?.tabs)
    .filter((tabs): tabs is NonNullable<typeof tabs> => Boolean(tabs))
    .map(ids);
  // La pestaña por defecto se omite de la URL: sin `pestana` rige la primera de la sección.
  const antesPestana = a.pestana ?? ordenes[0]?.[0];
  const despuesPestana = b.pestana ?? ordenes[0]?.[0];
  if (!antesPestana || !despuesPestana) return { eje, sentido: null };
  return { eje, sentido: sentidoEnOrdenes(ordenes, antesPestana, despuesPestana) };
}
