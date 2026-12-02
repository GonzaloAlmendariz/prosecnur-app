// Las zonas que se tocan o se resaltan sobre la imagen de la lámina, puestas donde el PPT real dibujó cada cosa
// (QA del formato, H2). La vista previa lee del PPTX las formas con su rol (título, gráfico, base, pie…) en pulgadas;
// con ellas, el título, la base y los gráficos caen sobre lo dibujado en cualquier formato. Sin formas (vista previa sin
// ellas, o la maqueta), se usa la geometría de siempre. Puro, sin React.

import type { PreviewForma, RolFormaPreview } from "../../../api/graficos";
import { LIENZO_ESTANDAR } from "./guias/modeloGuias";

/** Una caja en fracción de la lámina (0 a 1). */
export type CajaFraccion = { x: number; y: number; w: number; h: number };

const enFraccion = (f: PreviewForma): CajaFraccion | null => {
  if (f.x === null || f.y === null || f.w === null || f.h === null || f.w <= 0 || f.h <= 0) return null;
  const { ancho, alto } = LIENZO_ESTANDAR;
  const x = Math.max(0, f.x / ancho);
  const y = Math.max(0, f.y / alto);
  return { x, y, w: Math.min(f.w / ancho, 1 - x), h: Math.min(f.h / alto, 1 - y) };
};

/** Las cajas de primer nivel con alguno de esos roles (las de dentro de un grupo las cubre su grupo). */
export function cajasDeRol(formas: readonly PreviewForma[] | null | undefined, roles: readonly RolFormaPreview[]): CajaFraccion[] {
  return (formas ?? [])
    .filter((f) => f.grupo === null && roles.includes(f.rol))
    .map(enFraccion)
    .filter((c): c is CajaFraccion => !!c);
}

/** La caja que envuelve a varias. */
export function envolvente(cajas: readonly CajaFraccion[]): CajaFraccion | null {
  if (!cajas.length) return null;
  const x = Math.min(...cajas.map((c) => c.x));
  const y = Math.min(...cajas.map((c) => c.y));
  const x2 = Math.max(...cajas.map((c) => c.x + c.w));
  const y2 = Math.max(...cajas.map((c) => c.y + c.h));
  return { x, y, w: x2 - x, h: y2 - y };
}

/** Lo que se resalta en el lienzo, por pieza del formato. */
const ROLES_DE_PIEZA: Record<"titulo" | "grafico" | "base" | "logos", readonly RolFormaPreview[]> = {
  titulo: ["titulo"],
  grafico: ["grafico"],
  base: ["base"],
  logos: ["pie"],
};

/** Las cajas reales de una pieza del formato; vacío si la vista previa no la trae. */
export function cajasDePieza(formas: readonly PreviewForma[] | null | undefined, pieza: keyof typeof ROLES_DE_PIEZA): CajaFraccion[] {
  return cajasDeRol(formas, ROLES_DE_PIEZA[pieza]);
}

/**
 * Los textos tocables (antetítulo, título, base) donde los dibujó el PPT. Cada campo con forma real toma su caja; el que
 * no la tiene conserva la geometría de siempre.
 */
export function zonasDeTextoReales<Z extends { campo: string; x: number; y: number; w: number; h: number }>(
  formas: readonly PreviewForma[] | null | undefined,
  zonas: readonly Z[],
): Z[] {
  const rol: Record<string, RolFormaPreview> = { antetitulo: "antetitulo", titulo: "titulo", base: "base" };
  return zonas.map((z) => {
    const caja = rol[z.campo] ? envolvente(cajasDeRol(formas, [rol[z.campo]])) : null;
    return caja ? { ...z, x: caja.x, y: caja.y, w: caja.w, h: caja.h } : z;
  });
}

/**
 * Las ranuras de los gráficos sobre las formas de gráfico del PPT, cuando hay tantas como ranuras: se emparejan por su
 * lugar en la lámina (de arriba abajo y de izquierda a derecha), igual en las dos listas. Con otro número no se sabe cuál
 * es cuál y se conserva la geometría del tipo de lámina.
 */
export function ranurasSobreFormas<R extends { rect: { x: number; y: number; width: number; height: number } }>(
  formas: readonly PreviewForma[] | null | undefined,
  ranuras: readonly R[],
): R[] {
  const cajas = cajasDeRol(formas, ["grafico"]);
  if (!ranuras.length || cajas.length !== ranuras.length) return [...ranuras];
  const lugar = (a: { x: number; y: number }, b: { x: number; y: number }) => (Math.abs(a.y - b.y) > 0.05 ? a.y - b.y : a.x - b.x);
  const ordenCajas = [...cajas].sort(lugar);
  const ordenRanuras = ranuras.map((r, i) => ({ i, x: r.rect.x, y: r.rect.y })).sort(lugar);
  const salida = [...ranuras];
  ordenRanuras.forEach((r, k) => {
    const c = ordenCajas[k];
    salida[r.i] = { ...ranuras[r.i], rect: { x: c.x, y: c.y, width: c.w, height: c.h } };
  });
  return salida;
}
