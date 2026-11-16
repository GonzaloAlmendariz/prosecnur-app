import type { GrupoVias } from "../lienzo/calles";
import { nivelDensidad, type PiezaManzana } from "../lienzo/piezas";

/**
 * Cifras del panel del distrito por capa (checklist-panel-distrito-por-capa-2026-11-15, ítems 2 a 6). Todas salen de
 * las manzanas dibujadas en el mapa (cartografía del Censo 2017), no del registro del distrito que muestra la
 * cabecera: por eso cada bloque del panel nombra su base.
 */

/** Código de zona censal legible: "00100" → "001", "00201" → "002-01" (código INEI de 3 dígitos más su sufijo). */
export function rotuloZona(codigo: string): string {
  const c = codigo.trim();
  if (!/^\d{5}$/.test(c)) return c;
  const base = c.slice(0, 3);
  const sufijo = c.slice(3);
  return sufijo === "00" ? base : `${base}-${sufijo}`;
}

/** Área de un polígono en m² (la geometría del lienzo ya viene en metros). Los anillos interiores restan. */
export function areaM2(anillos: readonly number[][]): number {
  let total = 0;
  anillos.forEach((r, i) => {
    let s = 0;
    for (let k = 0; k + 3 < r.length; k += 2) s += r[k] * r[k + 3] - r[k + 2] * r[k + 1];
    total += i === 0 ? Math.abs(s) / 2 : -Math.abs(s) / 2;
  });
  return Math.max(0, total);
}

export function mediana(valores: readonly number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export type ResumenManzanas = { manzanas: number; sinViviendas: number; areaMediana: number | null };

export function resumenManzanas(manzanas: readonly PiezaManzana[]): ResumenManzanas {
  return {
    manzanas: manzanas.length,
    sinViviendas: manzanas.filter((m) => m.viviendas <= 0).length,
    areaMediana: mediana(manzanas.map((m) => areaM2(m.anillos))),
  };
}

export type FilaZona = {
  codigo: string;
  rotulo: string;
  manzanas: number;
  viviendas: number;
  sinViviendas: number;
  /** Viviendas por NSE asignado a su manzana: índice 0 = Alto … 4 = Bajo. */
  viviendasNse: [number, number, number, number, number];
};

/** Una fila por zona censal con manzanas en el mapa, en el orden de su código. */
export function filasPorZona(manzanas: readonly PiezaManzana[]): FilaZona[] {
  const porZona = new Map<string, FilaZona>();
  for (const m of manzanas) {
    const codigo = m.zona.trim();
    if (!codigo) continue;
    let f = porZona.get(codigo);
    if (!f) {
      f = { codigo, rotulo: rotuloZona(codigo), manzanas: 0, viviendas: 0, sinViviendas: 0, viviendasNse: [0, 0, 0, 0, 0] };
      porZona.set(codigo, f);
    }
    f.manzanas += 1;
    f.viviendas += Math.max(0, m.viviendas);
    if (m.viviendas <= 0) f.sinViviendas += 1;
    if (m.nse >= 1 && m.nse <= 5) f.viviendasNse[m.nse - 1] += Math.max(0, m.viviendas);
  }
  return [...porZona.values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
}

/** Rango de viviendas de cada nivel de la escala del mapa (`nivelDensidad`): 0 = sin viviendas … 6 = 192 o más. */
export function rotuloNivel(nivel: number): string {
  if (nivel <= 0) return "Sin viviendas";
  if (nivel >= 6) return `${6 * 2 ** 5} o más`;
  const desde = nivel === 1 ? 1 : 6 * 2 ** (nivel - 1);
  return `${desde} a ${6 * 2 ** nivel - 1}`;
}

export type TramoViviendas = { nivel: number; rotulo: string; manzanas: number; viviendas: number };

/** Las manzanas en cada tramo de la escala de color del mapa: el histograma de la leyenda. */
export function tramosViviendas(manzanas: readonly PiezaManzana[]): TramoViviendas[] {
  const tramos = Array.from({ length: 7 }, (_, nivel) => ({ nivel, rotulo: rotuloNivel(nivel), manzanas: 0, viviendas: 0 }));
  for (const m of manzanas) {
    const t = tramos[nivelDensidad(m.viviendas)];
    t.manzanas += 1;
    t.viviendas += Math.max(0, m.viviendas);
  }
  return tramos;
}

export type ResumenViviendas = { viviendas: number; mediana: number | null; mitadEn: number; mitadPct: number | null };

/** Total, manzana mediana y cuántas manzanas (de mayor a menor) juntan la mitad de las viviendas. */
export function resumenViviendas(manzanas: readonly PiezaManzana[]): ResumenViviendas {
  const v = manzanas.map((m) => Math.max(0, m.viviendas)).sort((a, b) => b - a);
  const total = v.reduce((a, x) => a + x, 0);
  let acumulado = 0;
  let mitadEn = 0;
  if (total > 0) {
    for (const x of v) {
      acumulado += x;
      mitadEn += 1;
      if (acumulado * 2 >= total) break;
    }
  }
  return { viviendas: total, mediana: mediana(v), mitadEn, mitadPct: v.length && total > 0 ? mitadEn / v.length : null };
}

/** Las `n` manzanas con más viviendas (empates por id, para que el orden no cambie entre renders). */
export function manzanasConMasViviendas(manzanas: readonly PiezaManzana[], n: number): PiezaManzana[] {
  return manzanas
    .filter((m) => m.viviendas > 0)
    .sort((a, b) => b.viviendas - a.viviendas || a.id.localeCompare(b.id))
    .slice(0, n);
}

/** Número de la manzana dentro de su zona (código INEI: ubigeo, zona y manzana): "04011000600013D" → "013D". */
export function rotuloManzana(id: string, zona: string): string {
  const prefijo = 6 + zona.trim().length;
  return zona.trim() && id.length > prefijo ? id.slice(prefijo) : id;
}

export type ManzanasPorNse = { nse: number; manzanas: number; viviendas: number }[];

/** Manzanas y viviendas según el NSE asignado a cada manzana (1 = Alto … 5 = Bajo). */
export function manzanasPorNse(manzanas: readonly PiezaManzana[]): ManzanasPorNse {
  const out = [1, 2, 3, 4, 5].map((nse) => ({ nse, manzanas: 0, viviendas: 0 }));
  for (const m of manzanas) {
    if (m.nse < 1 || m.nse > 5) continue;
    out[m.nse - 1].manzanas += 1;
    out[m.nse - 1].viviendas += Math.max(0, m.viviendas);
  }
  return out;
}

export type ResumenVias = { conNombre: number; metros: number; porRango: { rango: 1 | 2 | 3; vias: number; metros: number }[] };

/** La red vial del distrito según la lista de vías principales (lo recorrido dentro del distrito). */
export function resumenVias(grupos: readonly GrupoVias[]): ResumenVias {
  const porRango = ([3, 2, 1] as const).map((rango) => {
    const vias = grupos.find((g) => g.rango === rango)?.vias ?? [];
    return { rango, vias: vias.length, metros: vias.reduce((a, v) => a + v.longitudM, 0) };
  });
  return { conNombre: porRango.reduce((a, r) => a + r.vias, 0), metros: porRango.reduce((a, r) => a + r.metros, 0), porRango };
}

/** Cortes del tamaño de manzana en m²: menos de 1,000; 1,000 a 2,500; 2,500 a 5,000; 5,000 a 10,000; 10,000 o más. */
export const CORTES_TAMANO = [1000, 2500, 5000, 10000] as const;

export function tramoTamano(area: number): number {
  const i = CORTES_TAMANO.findIndex((c) => area < c);
  return i < 0 ? CORTES_TAMANO.length : i;
}

const m2 = (v: number) => v.toLocaleString("en-US");
export function rotuloTamano(tramo: number): string {
  if (tramo <= 0) return `Menos de ${m2(CORTES_TAMANO[0])} m²`;
  if (tramo >= CORTES_TAMANO.length) return `${m2(CORTES_TAMANO[CORTES_TAMANO.length - 1])} m² o más`;
  return `${m2(CORTES_TAMANO[tramo - 1])} a ${m2(CORTES_TAMANO[tramo])} m²`;
}

export type TramoTamano = { tramo: number; rotulo: string; manzanas: number; viviendas: number };

/** Las manzanas del mapa por tramo de tamaño, con sus viviendas. */
export function tramosTamano(manzanas: readonly PiezaManzana[]): TramoTamano[] {
  const out = Array.from({ length: CORTES_TAMANO.length + 1 }, (_, tramo) => ({ tramo, rotulo: rotuloTamano(tramo), manzanas: 0, viviendas: 0 }));
  for (const m of manzanas) {
    const t = out[tramoTamano(areaM2(m.anillos))];
    t.manzanas += 1;
    t.viviendas += Math.max(0, m.viviendas);
  }
  return out;
}

/** El NSE con más viviendas en una zona (1 = Alto … 5 = Bajo); null si sus manzanas no traen NSE o no tienen viviendas. */
export function nsePredominante(z: FilaZona): number | null {
  let mejor = -1;
  let max = 0;
  z.viviendasNse.forEach((v, i) => { if (v > max) { max = v; mejor = i; } });
  return mejor < 0 ? null : mejor + 1;
}
