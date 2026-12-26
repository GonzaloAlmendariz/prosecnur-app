/**
 * Contornos de los mapas de una página del paquete: los de su base y los de otra base que uno de sus mapas use.
 * Los leen la página en pantalla y la copia para papel.
 */

import { useEffect, useMemo, useState } from "react";
import { basesDeLosMapas, capasDe } from "../features/dashboard/tablero/modelo/bases";
import type { GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import type { Pagina } from "../features/dashboard/tablero/modelo/tipos";
import { geoDelPaquete, paginaConTerritorio, rutaDeGeo, type basesDelPaquete, type LectorDeArchivos, type PaqueteAbierto } from "./origenPaquete";

type Pedido = {
  paquete: PaqueteAbierto;
  leer: LectorDeArchivos;
  pagina: Pagina | undefined;
  bases: ReturnType<typeof basesDelPaquete>;
  /** La base de la página, ya resuelta (`baseDePagina`). */
  basePagina: string;
};

export function useGeosDeLaPagina({ paquete, leer, pagina, bases, basePagina }: Pedido) {
  const { tablero } = paquete;
  const capas = useMemo(() => capasDe(tablero, basePagina), [tablero, basePagina]);
  // `undefined` mientras se leen, `null` si el paquete no los trae.
  const [geo, setGeo] = useState<GeoDelTablero | null | undefined>(undefined);
  const leerGeo = paginaConTerritorio(pagina) && capas.territorio !== null;
  const rutaGeo = rutaDeGeo(paquete.indice, basePagina);
  useEffect(() => {
    if (!leerGeo) return undefined;
    const control = new AbortController();
    geoDelPaquete(leer, control.signal, rutaGeo).then((g) => {
      if (!control.signal.aborted) setGeo(g);
    });
    return () => control.abort();
  }, [leer, leerGeo, rutaGeo]);
  // Un mapa de otra base se dibuja con los contornos de la suya (`geo_<código>`), no con los de la página.
  const [geoDeOtras, setGeoDeOtras] = useState<{ clave: string; geo: Record<string, GeoDelTablero | null> } | null>(null);
  const otras = basesDeLosMapas(tablero, pagina, bases.activa).filter((b) => capasDe(tablero, b).territorio !== null);
  const claveDeOtras = otras.length ? JSON.stringify(otras.map((b) => [b, rutaDeGeo(paquete.indice, b)])) : "";
  useEffect(() => {
    if (!claveDeOtras) return undefined;
    const control = new AbortController();
    const pares = JSON.parse(claveDeOtras) as [string, string][];
    void Promise.all(pares.map(([, ruta]) => geoDelPaquete(leer, control.signal, ruta))).then((geos) => {
      if (!control.signal.aborted) setGeoDeOtras({ clave: claveDeOtras, geo: Object.fromEntries(pares.map(([b], i) => [b, geos[i] ?? null])) });
    });
    return () => control.abort();
  }, [leer, claveDeOtras]);
  const basesDeLaPagina = useMemo(() => {
    if (!claveDeOtras) return bases;
    const leidas = geoDeOtras?.clave === claveDeOtras ? geoDeOtras.geo : {};
    return { ...bases, geo: Object.fromEntries((JSON.parse(claveDeOtras) as [string, string][]).map(([b]) => [b, leidas[b]])) };
  }, [bases, claveDeOtras, geoDeOtras]);
  // Listos cuando no queda ningún contorno por leer.
  const listos = (!leerGeo || geo !== undefined) && (!claveDeOtras || geoDeOtras?.clave === claveDeOtras);
  return { leerGeo, geo, basesDeLaPagina, listos };
}
