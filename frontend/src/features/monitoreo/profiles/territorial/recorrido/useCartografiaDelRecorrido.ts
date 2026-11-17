import { useMemo } from "react";
import { contornosDeCobertura, type ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import { useContornosRegiones } from "../../../../hojasRuta/mapa/territorio/useContornosRegiones";
import { useGeometriaDistrito } from "../../../../hojasRuta/mapa/territorio/useGeometriaDistrito";
import type { PiezasDistrito } from "../../../../hojasRuta/mapa/lienzo/piezas";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { LIMA_DISTRICT_FEATURES, selectTerritorialMapFeatures } from "../TerritorialRouteCoverageAtlas";
import { comoBloqueDeRuta } from "../avance/mapaModel";
import type { FilaDeUmpAvance } from "../avance/umpsModel";
import { useCartografiaDelMapa } from "../avance/useCartografiaDelMapa";
import { piezaDeManzana, type PiezaProyectada } from "../lienzo/geometria";
import { ubigeoDeFila } from "./modeloRecorrido";

/** Una manzana de la ruta ya en el mundo del lienzo. */
export type ManzanaDelRecorrido = PiezaProyectada & {
  idManzana: string;
  ump: string;
  enUso: boolean;
  reemplazo: boolean;
};

export type CartografiaDelRecorrido = {
  /**
   * Contornos de los distritos: los de Lima y Callao vienen con la app (PlanMet); los de otras ciudades, la
   * huella urbana de su región, que se pide sólo si el campo tiene distritos ahí.
   */
  contornos: readonly ContornoDistrito[];
  /** Ubigeos (normalizados) cuyo contorno es la huella urbana de su región y no el de PlanMet. */
  deHuellaUrbana: ReadonlySet<string>;
  /** Regiones cuyos contornos todavía no llegan, o que fallaron. */
  contornosCargando: boolean;
  contornosFallidos: boolean;
  /** Manzanas y calles del distrito abierto (geometría de Hojas de ruta). */
  piezas: PiezasDistrito | null;
  /** Las manzanas de la ruta del distrito abierto, por id normalizado. */
  manzanas: ReadonlyMap<string, ManzanaDelRecorrido>;
  cargando: boolean;
  /** No llegó la cartografía de manzanas de la ruta o la de calles. */
  incompleta: boolean;
  errorDeCalles: string | null;
};

let contornosDeLima: ContornoDistrito[] | null = null;
function contornosLima(): ContornoDistrito[] {
  return (contornosDeLima ??= contornosDeCobertura({ features: LIMA_DISTRICT_FEATURES }));
}

/**
 * La cartografía de un distrito del recorrido: las manzanas de la ruta (con su
 * polígono, emparejadas como en Avance › Mapa) y la geometría de calles de
 * Hojas de ruta. Sólo se pide el distrito abierto; el campo entero se dibuja
 * con los contornos (`regiones`: las de las ciudades fuera de Lima y Callao).
 */
export function useCartografiaDelRecorrido(ubigeo: string | null, filas: readonly FilaDeUmpAvance[], regiones: readonly string[] = []): CartografiaDelRecorrido {
  const ubigeos = useMemo(() => (ubigeo ? [ubigeo] : []), [ubigeo]);
  const regionales = useContornosRegiones(regiones);
  // Lima y Callao con su contorno de siempre; cada distrito que no está ahí, con el de su región.
  const contornos = useMemo(() => {
    const lima = contornosLima();
    const conLima = new Set(lima.map((contorno) => normalizeRouteBlockCode(contorno.ubigeo)));
    const otros = regionales.contornos.filter((contorno) => !conLima.has(normalizeRouteBlockCode(contorno.ubigeo)));
    return { todos: otros.length ? [...lima, ...otros] : lima, deHuellaUrbana: new Set(otros.map((contorno) => normalizeRouteBlockCode(contorno.ubigeo))) };
  }, [regionales.contornos]);
  const bloques = useCartografiaDelMapa(ubigeos, null);
  const geo = useGeometriaDistrito(ubigeo);

  const manzanas = useMemo(() => {
    const salida = new Map<string, ManzanaDelRecorrido>();
    if (!ubigeo) return salida;
    const features = bloques.base[ubigeo]?.blockMap?.geojson?.features ?? [];
    if (!features.length) return salida;
    const delDistrito = filas.filter((fila) => normalizeRouteBlockCode(ubigeoDeFila(fila)) === normalizeRouteBlockCode(ubigeo));
    const datos = new Map<string, { ump: string; enUso: boolean; reemplazo: boolean }>();
    const bloquesDeRuta = delDistrito.flatMap((fila) => {
      const enUso = comoBloqueDeRuta(fila.base.bloque);
      datos.set(normalizeRouteBlockCode(enUso.id_manzana), { ump: fila.ump, enUso: true, reemplazo: fila.tipo === "Reemplazo" });
      const otras = fila.base.otras.map((otra) => {
        const bloque = comoBloqueDeRuta(otra);
        const clave = normalizeRouteBlockCode(bloque.id_manzana);
        if (!datos.has(clave)) datos.set(clave, { ump: fila.ump, enUso: false, reemplazo: bloque.tipo_manzana.toLowerCase() === "reemplazo" });
        return bloque;
      });
      return [enUso, ...otras];
    });
    for (const item of selectTerritorialMapFeatures(features, bloquesDeRuta)) {
      const clave = normalizeRouteBlockCode(item.block.id_manzana);
      const dato = datos.get(clave);
      const pieza = piezaDeManzana(item.feature);
      if (!dato || !pieza || salida.has(clave)) continue;
      salida.set(clave, { ...pieza, idManzana: item.block.id_manzana, ...dato });
    }
    return salida;
  }, [bloques.base, filas, ubigeo]);

  return {
    contornos: contornos.todos,
    deHuellaUrbana: contornos.deHuellaUrbana,
    contornosCargando: regionales.cargando.length > 0,
    contornosFallidos: regionales.fallidas.length > 0,
    piezas: geo.piezas,
    manzanas,
    cargando: bloques.cargando || geo.cargando,
    incompleta: bloques.incompleta || Boolean(geo.error),
    errorDeCalles: geo.error,
  };
}
