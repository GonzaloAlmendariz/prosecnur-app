import type { Caja } from "../lienzo/camara";
import { nivelDensidad, unirCajas, type PiezaManzana, type PiezaZona } from "../lienzo/piezas";
import { areaM2, tramoTamano } from "./resumenDistrito";

/**
 * Lo que el panel del distrito señala en el mapa: una zona censal, una manzana o un tramo de la escala de viviendas.
 * Pasar el puntero (o el foco) por una fila lo resalta; el clic lo encuadra, como las vías de la capa Calles.
 */
export type FocoDistrito =
  | { tipo: "zona"; codigo: string }
  | { tipo: "manzana"; id: string }
  | { tipo: "tramo"; nivel: number }
  | { tipo: "tamano"; tramo: number }
  /** Un centro poblado del Censo 2017: trae su caja porque no es una manzana del mapa. */
  | { tipo: "centro"; id: string; caja: Caja };

export const claveFoco = (f: FocoDistrito): string =>
  f.tipo === "zona" ? `zona:${f.codigo}` : f.tipo === "manzana" ? `manzana:${f.id}` : f.tipo === "tramo" ? `tramo:${f.nivel}` : f.tipo === "centro" ? `centro:${f.id}` : `tamano:${f.tramo}`;

export const mismoFoco = (a: FocoDistrito | null, b: FocoDistrito | null): boolean => (a && b ? claveFoco(a) === claveFoco(b) : a === b);

/** Las manzanas del mapa que el foco señala. */
export function manzanasDelFoco(f: FocoDistrito, manzanas: readonly PiezaManzana[]): PiezaManzana[] {
  if (f.tipo === "zona") return manzanas.filter((m) => m.zona.trim() === f.codigo);
  if (f.tipo === "manzana") return manzanas.filter((m) => m.id === f.id);
  if (f.tipo === "tamano") return manzanas.filter((m) => tramoTamano(areaM2(m.anillos)) === f.tramo);
  if (f.tipo === "centro") return [];
  return manzanas.filter((m) => nivelDensidad(m.viviendas) === f.nivel);
}

/** La caja que encuadra el foco: la de su zona censal si llegó su contorno, si no la de sus manzanas. */
export function cajaDelFoco(f: FocoDistrito, manzanas: readonly PiezaManzana[], zonas: readonly PiezaZona[]): Caja | null {
  if (f.tipo === "centro") return f.caja;
  if (f.tipo === "zona") {
    const z = zonas.find((x) => x.codigo.trim() === f.codigo);
    if (z) return z.caja;
  }
  return unirCajas(manzanasDelFoco(f, manzanas).map((m) => m.caja));
}
