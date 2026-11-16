import { useMemo } from "react";
import type { TerritorialBlockProgress } from "../../../../../api/client";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { contornosDeCobertura, type ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import { useGeometriaDistrito } from "../../../../hojasRuta/mapa/territorio/useGeometriaDistrito";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { LIMA_DISTRICT_FEATURES, selectTerritorialMapFeatures } from "../TerritorialRouteCoverageAtlas";
import { useCartografiaDelMapa } from "../avance/useCartografiaDelMapa";
import { piezaDeManzana, type PiezaProyectada } from "../lienzo/geometria";

/** Una manzana pedida: su id de la ruta y el ubigeo de su distrito (los seis primeros dígitos si no viene). */
export type ManzanaPedida = { idManzana: string; ubigeo: string };

export type CartografiaDeManzanas = {
  /** Las manzanas pedidas ya en el mundo del lienzo, por id normalizado. */
  manzanas: ReadonlyMap<string, PiezaProyectada>;
  /** Calles y manzanas de los distritos de las manzanas pedidas (hasta tres, los de más manzanas primero). */
  piezas: readonly PiezasDistrito[];
  cargando: boolean;
  incompleta: boolean;
};

let contornosDeLima: ContornoDistrito[] | null = null;
/** Los distritos de Lima en el mundo del lienzo, para el plano de ubicación y el distrito donde cae un punto. */
export function contornosDeLimaEnElLienzo(): ContornoDistrito[] {
  return (contornosDeLima ??= contornosDeCobertura({ features: LIMA_DISTRICT_FEATURES }));
}

function bloqueMinimo({ idManzana, ubigeo }: ManzanaPedida): TerritorialBlockProgress {
  return {
    id_manzana: idManzana, ubigeo, distrito: "", zona: "", manzana: "", tipo_manzana: "",
    meta: null, validas: 0, revision: 0, no_defendibles: 0, avance_pct: null, brecha: null,
  };
}

export function claveDeManzana(id: string): string {
  return normalizeRouteBlockCode(id);
}

/**
 * El polígono de cada manzana pedida (la cartografía de la ruta, emparejada
 * como en Avance) y la geometría de calles de Hojas de ruta de sus
 * distritos. Sirve a GPS de la jornada y al mapa del caso en la Bandeja.
 */
export function useCartografiaDeManzanas(pedidas: readonly ManzanaPedida[]): CartografiaDeManzanas {
  // La clave de texto hace estable lo pedido aunque el llamador arme la lista en cada render.
  const clave = pedidas
    .filter((item) => item.idManzana)
    .map((item) => `${item.ubigeo || item.idManzana.slice(0, 6)}:${item.idManzana}`)
    .join("|");
  const limpias = useMemo((): ManzanaPedida[] => clave.split("|").filter(Boolean).map((parte) => {
    const corte = parte.indexOf(":");
    return { ubigeo: parte.slice(0, corte), idManzana: parte.slice(corte + 1) };
  }), [clave]);
  const ubigeos = useMemo(() => [...new Set(limpias.map((item) => item.ubigeo))], [limpias]);
  // Los distritos por número de manzanas pedidas: las calles se piden para los tres primeros (una jornada rara vez
  // cruza más). Tres llamadas fijas al hook de Hojas de ruta, que comparte su caché por distrito con el resto de la app.
  const enOrden = useMemo(() => {
    const cuenta = new Map<string, number>();
    for (const item of limpias) cuenta.set(item.ubigeo, (cuenta.get(item.ubigeo) ?? 0) + 1);
    return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([ubigeo]) => ubigeo);
  }, [limpias]);
  const bloques = useCartografiaDelMapa(ubigeos, null);
  const geo1 = useGeometriaDistrito(enOrden[0] ?? null);
  const geo2 = useGeometriaDistrito(enOrden[1] ?? null);
  const geo3 = useGeometriaDistrito(enOrden[2] ?? null);
  const p1 = geo1.piezas;
  const p2 = geo2.piezas;
  const p3 = geo3.piezas;
  const piezas = useMemo(() => [p1, p2, p3].filter((p): p is PiezasDistrito => p != null), [p1, p2, p3]);

  const manzanas = useMemo(() => {
    const salida = new Map<string, PiezaProyectada>();
    const features = ubigeos.flatMap((ubigeo) => bloques.base[ubigeo]?.blockMap?.geojson?.features ?? []);
    if (!features.length) return salida;
    for (const item of selectTerritorialMapFeatures(features, limpias.map(bloqueMinimo))) {
      const id = claveDeManzana(item.block.id_manzana);
      const pieza = piezaDeManzana(item.feature);
      if (pieza && !salida.has(id)) salida.set(id, pieza);
    }
    return salida;
  }, [bloques.base, limpias, ubigeos]);

  return {
    manzanas,
    piezas,
    cargando: bloques.cargando || geo1.cargando || geo2.cargando || geo3.cargando,
    incompleta: bloques.incompleta || Boolean(geo1.error || geo2.error || geo3.error),
  };
}
