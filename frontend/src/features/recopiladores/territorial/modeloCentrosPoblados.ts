// Material › territorial por cuotas: la lista de centros poblados de las áreas de cada sede (ADR 0147 §5;
// checklist-distritos-rurales-fase1-2026-12-03, ítem 7). Armado sin red para probarlo: el motor manda cada centro
// con su sede, su área, su tope, las fichas que lo llevan y su ubicación del Censo 2017.

import type { CentroPobladoDeCampana, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";

const conteo = (n: number, una: string, varias: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? una : varias}`;

/** Los centros poblados de una sede; una zona no tiene áreas propias (las áreas son de las sedes). */
export function centrosDeUnidad(centros: readonly CentroPobladoDeCampana[], u: Pick<ZonaDeCuotas, "tipo_unidad" | "id_zona">): CentroPobladoDeCampana[] {
  return u.tipo_unidad === "sede" ? centros.filter((c) => c.sede === u.id_zona) : [];
}

/** "San Jerónimo"; o, sin ubicación, por qué. */
export function distritoDelCentro(c: Pick<CentroPobladoDeCampana, "censo" | "sin_censo">): string {
  if (c.censo) return nombreDistrito(c.censo.distrito);
  return c.sin_censo === "codigo_propio" ? "Código propio, sin ubicación" : "No figura en el Censo 2017";
}

/** "Urbano" o "Rural" según el censo; vacío sin ubicación. */
export function areaCensalDelCentro(c: Pick<CentroPobladoDeCampana, "censo">): string {
  return c.censo?.area === "urbana" ? "Urbano" : c.censo?.area === "rural" ? "Rural" : "";
}

/** "San Jerónimo, rural"; o por qué no tiene ubicación. */
export function lugarDelCentro(c: Pick<CentroPobladoDeCampana, "censo" | "sin_censo">): string {
  if (c.censo) {
    const area = c.censo.area === "urbana" ? "urbano" : c.censo.area === "rural" ? "rural" : "";
    return [nombreDistrito(c.censo.distrito), area].filter(Boolean).join(", ");
  }
  return c.sin_censo === "codigo_propio" ? "Código propio del estudio, sin ubicación del censo" : "El código no figura en el Censo 2017";
}

/** "-13.50982, -71.85207": latitud y longitud con 5 decimales (un metro, lo que pide un GPS de mano). */
export function coordenadasDelCentro(c: Pick<CentroPobladoDeCampana, "censo">): string {
  return c.censo ? `${c.censo.lat.toFixed(5)}, ${c.censo.lon.toFixed(5)}` : "";
}

/** "4 centros poblados, hasta 10 encuestas en cada uno": el tope es por centro, sumando todas sus fichas. */
export function resumenDeCentros(centros: readonly Pick<CentroPobladoDeCampana, "tope_por_punto">[]): string {
  const base = conteo(centros.length, "centro poblado", "centros poblados");
  const topes = [...new Set(centros.map((c) => c.tope_por_punto).filter((t): t is number => t != null))];
  return topes.length === 1 ? `${base}, hasta ${conteo(topes[0], "encuesta", "encuestas")} en cada uno` : base;
}

/** Quién lleva el centro: los encuestadores de sus fichas, sin repetir. */
export function encuestadoresDelCentro(c: Pick<CentroPobladoDeCampana, "fichas">, quienDe: (ficha: string) => readonly string[]): string[] {
  return [...new Set(c.fichas.flatMap((f) => quienDe(f)))];
}

/** Los distritos del censo donde caen los centros, sin repetir y en el orden de la lista. */
export function distritosDeCentros(centros: readonly Pick<CentroPobladoDeCampana, "censo">[]): { ubigeo: string; nombre: string }[] {
  const vistos = new Map<string, string>();
  for (const c of centros) if (c.censo && !vistos.has(c.censo.ubigeo)) vistos.set(c.censo.ubigeo, nombreDistrito(c.censo.distrito));
  return [...vistos].map(([ubigeo, nombre]) => ({ ubigeo, nombre }));
}

/** Dirección de Hojas de ruta que abre el distrito en Territorio, con su capa de centros poblados. */
export const rutaDistritoEnHojas = (ubigeo: string) => `/hojas-ruta?seccion=territorio&distrito=${ubigeo}`;

/** "45 a 50", "45, 47 y 49": las fichas por su número, con los tramos seguidos juntos. */
export function numerosDeFichas(fichas: readonly string[]): string {
  const nums = [...new Set(fichas.map((f) => Number(f.replace(/\D/g, ""))).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b);
  if (!nums.length) return fichas.join(", ");
  const tramos: string[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    if (j - i >= 2) tramos.push(`${nums[i]} a ${nums[j]}`);
    else for (let k = i; k <= j; k++) tramos.push(`${nums[k]}`);
    i = j + 1;
  }
  return tramos.length === 1 ? tramos[0] : `${tramos.slice(0, -1).join(", ")} y ${tramos[tramos.length - 1]}`;
}

/**
 * Si todos los centros los llevan las mismas fichas (lo común: cada ficha del área recorre todos sus centros), lo
 * que comparten se dice una vez sobre la tabla; si no, cada fila dice sus fichas.
 */
export function fichasComunes(centros: readonly Pick<CentroPobladoDeCampana, "fichas">[]): string[] | null {
  if (!centros.length) return null;
  const clave = (c: Pick<CentroPobladoDeCampana, "fichas">) => [...c.fichas].sort().join("|");
  const primera = clave(centros[0]);
  return centros.every((c) => clave(c) === primera) ? [...centros[0].fichas] : null;
}

/** "Julia Cárdenas (P111) e Ivan Loayza (P112)": la lista de nombres con la conjunción del castellano. */
export function listaDeNombres(nombres: readonly string[]): string {
  if (nombres.length < 2) return nombres.join("");
  const ultimo = nombres[nombres.length - 1];
  const y = /^(i|hi)/i.test(ultimo.normalize("NFD").replace(/[\u0300-\u036f]/g, "")) && !/^(hie|ia|io|iu)/i.test(ultimo) ? "e" : "y";
  return `${nombres.slice(0, -1).join(", ")} ${y} ${ultimo}`;
}
