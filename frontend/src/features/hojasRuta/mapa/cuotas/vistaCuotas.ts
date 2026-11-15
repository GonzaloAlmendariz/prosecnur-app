import type { CeldaCuota, FichaCuota, UnidadCuota, VistaCuotas } from "../../../../api/cuotasDimensiones";
import { nombreDistrito } from "../nombres";
import { dimensionesEnUso, rotuloCelda } from "./modeloDimensiones";

/**
 * Lectura de la vista previa canónica (ADR 0147) para Muestra y Entrega. Pura: la cuota de cada celda sale del
 * servidor tal cual; aquí sólo se arman rótulos desde el catálogo y se agrupan las fichas por unidad.
 */

export type ColumnaCelda = { id: string; rotulo: string; celda: CeldaCuota };

/** La clave estable de una celda: sus pares clave=código en orden alfabético de clave. */
export const idDeCelda = (celda: CeldaCuota) => Object.keys(celda).sort().map((k) => `${k}=${celda[k]}`).join("|");

/** Las celdas de todas las unidades, en el orden en que aparecen, con su rótulo del catálogo. */
export function columnasDeCeldas(vista: VistaCuotas): ColumnaCelda[] {
  const vistas = new Map<string, ColumnaCelda>();
  for (const u of vista.unidades) {
    for (const q of u.cuotas) {
      const id = idDeCelda(q.celda);
      if (!vistas.has(id)) vistas.set(id, { id, rotulo: rotuloCelda(q.celda, vista.dimensiones), celda: q.celda });
    }
  }
  return [...vistas.values()];
}

/** La cuota de una celda en una unidad; null si la celda no rige allí (otra dimensión, otro ámbito). */
export function cuotaEn(u: UnidadCuota, id: string): number | null {
  const q = u.cuotas.find((x) => idDeCelda(x.celda) === id);
  return q ? q.n : null;
}

/** Nombre legible de una unidad: un distrito con sus tildes; una sede con el nombre declarado. */
export const nombreUnidad = (u: Pick<UnidadCuota, "tipo" | "nombre" | "id">) => (u.tipo === "zona" ? nombreDistrito(u.nombre || u.id) : u.nombre || u.id);

/** Nombre del destino de una ficha: el distrito o el área de centros poblados. */
export function nombreDestino(vista: VistaCuotas, id: string): string {
  const z = vista.zonas.find((x) => x.ubigeo === id || x.id === id);
  if (z) return nombreDistrito(z.nombre || id);
  for (const s of vista.sedes) {
    const a = (s.ambitos ?? []).find((x) => x.id === id);
    if (a) return a.nombre || a.id;
  }
  return id;
}

/** La unidad de cuota de una ficha: su sede si la cuota va en la sede; si no, su zona. */
export function unidadDeFicha(vista: VistaCuotas, f: FichaCuota): string {
  if (f.sede && vista.unidades.some((u) => u.tipo === "sede" && u.id === f.sede)) return f.sede;
  return f.zona_o_area;
}

export type FichasDeUnidad = { n: number; desde: number; hasta: number; encuestasPorFicha: number[] };

export function fichasPorUnidad(vista: VistaCuotas): Map<string, FichasDeUnidad> {
  const out = new Map<string, FichasDeUnidad>();
  for (const f of vista.fichas) {
    const id = unidadDeFicha(vista, f);
    const prev = out.get(id) ?? { n: 0, desde: Number.POSITIVE_INFINITY, hasta: 0, encuestasPorFicha: [] };
    const enc = f.metas.reduce((a, m) => a + m.n, 0);
    out.set(id, { n: prev.n + 1, desde: Math.min(prev.desde, f.rango_encuestas.desde), hasta: Math.max(prev.hasta, f.rango_encuestas.hasta), encuestasPorFicha: [...prev.encuestasPorFicha, enc] });
  }
  return out;
}

/** "25 fichas de 8" o "6 fichas" si no todas tienen el mismo tamaño. */
export function fraseFichas(f: FichasDeUnidad): string {
  const tamanos = new Set(f.encuestasPorFicha);
  const n = `${f.n} ${f.n === 1 ? "ficha" : "fichas"}`;
  return tamanos.size === 1 ? `${n} de ${[...tamanos][0]}` : n;
}

/** Metas de una ficha: "2 por celda" si son iguales; si no, cada celda con su meta. */
export function fraseMetas(vista: VistaCuotas, f: FichaCuota): string {
  const ns = new Set(f.metas.map((m) => m.n));
  if (ns.size === 1 && f.metas.length > 1) return `${[...ns][0]} por celda`;
  return f.metas.map((m) => `${rotuloCelda(m.celda, vista.dimensiones)}: ${m.n}`).join("; ");
}

/** El estrato de una ficha con el nombre de sus niveles: "Periurbano". */
export const fraseEstrato = (vista: VistaCuotas, f: FichaCuota) => (Object.keys(f.estrato).length ? rotuloCelda(f.estrato, vista.dimensiones) : "");

/** Las dimensiones que rigen alguna unidad, para la frase de Entrega. */
export const dimensionesDeLaVista = (vista: VistaCuotas) => dimensionesEnUso(vista.dimensiones, vista.unidades.flatMap((u) => u.dimensiones));
