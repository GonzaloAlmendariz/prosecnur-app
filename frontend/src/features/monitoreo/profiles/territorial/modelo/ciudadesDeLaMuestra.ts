import type { TerritorialBlockProgress } from "../../../../../api/client";
import { proyectarLonLat } from "../../../../hojasRuta/mapa/lienzo/camara";
import type { ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import { CIUDADES, ciudadDeUbigeo } from "../../../../hojasRuta/mapa/territorio/ciudades";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import type { Punto } from "./rotulosDelMapa";

/**
 * Modelo › Metas en un estudio de varias ciudades (N39 de la auditoría): el
 * mapa de "Manzanas de la muestra" se mira ciudad por ciudad, con la misma
 * `ciudad` de la dirección que Recorrido por GPS. Los contornos de Lima y
 * Callao vienen con la app; los de otras ciudades son los de su región.
 */

/** Los distritos que el índice de ciudades no ubica. */
export const OTRAS = "otros";

/** `manzanas` cuenta las titulares, que son las que el mapa pinta siempre; los reemplazos de reserva no. */
export type CiudadDeLaMuestra = { codigo: string; nombre: string; ubigeos: string[]; manzanas: number };

/** Las ciudades de la muestra de más a menos manzanas titulares; la primera es la que se abre sin `ciudad`. */
export function ciudadesDeLaMuestra(bloques: readonly TerritorialBlockProgress[]): CiudadDeLaMuestra[] {
  const porCodigo = new Map<string, CiudadDeLaMuestra>();
  for (const bloque of bloques) {
    const ubigeo = normalizeRouteBlockCode(bloque.ubigeo);
    if (!ubigeo) continue;
    const codigo = ciudadDeUbigeo(ubigeo) ?? OTRAS;
    const ciudad = porCodigo.get(codigo) ?? {
      codigo,
      nombre: CIUDADES.find((item) => item.codigo === codigo)?.nombre ?? "Otros distritos",
      ubigeos: [],
      manzanas: 0,
    };
    if (!ciudad.ubigeos.includes(ubigeo)) ciudad.ubigeos.push(ubigeo);
    if (String(bloque.tipo_manzana ?? "").trim().toLowerCase() !== "reemplazo") ciudad.manzanas += 1;
    porCodigo.set(codigo, ciudad);
  }
  return [...porCodigo.values()].sort((a, b) => {
    if ((a.codigo === OTRAS) !== (b.codigo === OTRAS)) return a.codigo === OTRAS ? 1 : -1;
    return b.manzanas - a.manzanas || a.nombre.localeCompare(b.nombre, "es");
  });
}

export function ciudadElegida(ciudades: readonly CiudadDeLaMuestra[], pedida: string | null): CiudadDeLaMuestra | null {
  return ciudades.find((ciudad) => ciudad.codigo === pedida) ?? ciudades[0] ?? null;
}

/** Los distritos vecinos que dan contexto: los de la misma ciudad del índice que no están en la muestra. */
export function ubigeosDeContexto(ciudad: CiudadDeLaMuestra | null): Set<string> {
  const indice = ciudad ? CIUDADES.find((item) => item.codigo === ciudad.codigo) : undefined;
  const enMuestra = new Set(ciudad?.ubigeos ?? []);
  return new Set((indice?.ubigeos ?? []).filter((ubigeo) => !enMuestra.has(ubigeo)));
}

export type CajaSvg = { x0: number; y0: number; x1: number; y1: number };

export type EncuadreDelMundo = {
  /** Metros del mundo (los de `proyectarLonLat`) a unidades del SVG. */
  mundo: (x: number, y: number) => Punto;
  proyectar: (lon: number, lat: number) => Punto;
};

/**
 * Encuadra cajas del mundo (x0, y0, x1, y1 en metros, y hacia el sur) en un
 * lienzo de `ancho` × `alto` con margen parejo. Sin cajas, todo cae al centro.
 */
export function encuadrarMundo(cajas: ReadonlyArray<readonly [number, number, number, number]>, ancho: number, alto: number, margen: number): EncuadreDelMundo {
  const validas = cajas.filter((caja) => caja.every(Number.isFinite));
  if (!validas.length || ancho <= margen * 2 || alto <= margen * 2) {
    const centro = () => ({ x: ancho / 2, y: alto / 2 });
    return { mundo: centro, proyectar: centro };
  }
  const x0 = Math.min(...validas.map((caja) => caja[0]));
  const y0 = Math.min(...validas.map((caja) => caja[1]));
  const x1 = Math.max(...validas.map((caja) => caja[2]));
  const y1 = Math.max(...validas.map((caja) => caja[3]));
  const escala = Math.min((ancho - margen * 2) / Math.max(1, x1 - x0), (alto - margen * 2) / Math.max(1, y1 - y0));
  const dx = (ancho - (x1 - x0) * escala) / 2;
  const dy = (alto - (y1 - y0) * escala) / 2;
  const mundo = (x: number, y: number) => ({ x: dx + (x - x0) * escala, y: dy + (y - y0) * escala });
  return { mundo, proyectar: (lon, lat) => mundo(...proyectarLonLat(lon, lat)) };
}

/** Trazo SVG de un contorno (anillos planos x, y en metros) con la regla par-impar. */
export function trazoDeContorno(contorno: Pick<ContornoDistrito, "anillos">, encuadre: EncuadreDelMundo): string {
  return contorno.anillos.map((anillo) => {
    const partes: string[] = [];
    for (let i = 0; i < anillo.length - 1; i += 2) {
      const { x, y } = encuadre.mundo(anillo[i], anillo[i + 1]);
      partes.push(`${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return partes.length >= 3 ? `${partes.join("")}Z` : "";
  }).filter(Boolean).join(" ");
}

export function cajaEnSvg(caja: readonly [number, number, number, number], encuadre: EncuadreDelMundo): CajaSvg {
  const a = encuadre.mundo(caja[0], caja[1]);
  const b = encuadre.mundo(caja[2], caja[3]);
  return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
}
