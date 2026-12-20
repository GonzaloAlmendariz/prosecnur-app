/**
 * Contornos del mapa en la app (contrato E6, 12.2): `GET /api/dashboard/tablero/geo`
 * con el territorio guardado o, sin él, el de la pregunta de lugar del estudio. La
 * piden Datos > Territorio y quien monta la vista (lienzo de Diseño, Vista previa y
 * Recorridos) solo cuando la página tiene un mapa.
 *
 * Una sola lectura por territorio guardado (su pregunta, su nivel y sus áreas): las
 * dos pantallas comparten la promesa, y un territorio nuevo se vuelve a pedir. Un
 * error no se guarda, para que la siguiente vista lo intente otra vez. Al cambiar de
 * proyecto o de sesión, `olvidarGeo` vacía lo leído.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { apiTableroGeo, ErrorDeTerritorio } from "../../../../api/dashboardTablero";
import { normalizarSugeridas, type CodigoSugerido, type GeoDelTablero } from "../modelo/geo";
import { causaDeTerritorio } from "./causaDeError";
import { olvidarTerritorioDelEstudio, useTerritorioEfectivo } from "./territorioDelEstudio";
import { basesDeLosMapas, capasDe } from "../modelo/bases";
import type { Pagina, Tablero, Territorio } from "../modelo/tipos";

const leidos = new Map<string, Promise<GeoDelTablero>>();

/**
 * Clave de un territorio: cambia si cambia la pregunta, el nivel o alguna área. No depende del orden de las áreas ni de
 * sus campos, así que el documento que se edita y el que devolvió R se comparan por ella.
 */
export function claveDelTerritorio(territorio: Territorio): string {
  const areas = territorio.ambitos.map((a) => `${a.codigo}=${a.ubigeo}`).sort();
  // Las zonas traen sus propios contornos: declararlas o cambiarlas vuelve a pedir el mapa.
  return JSON.stringify([territorio.variable, territorio.nivel, areas, ...(territorio.zonas ? [territorio.zonas] : [])]);
}

/** Contornos del territorio guardado. Dos pedidos con el mismo territorio comparten la lectura. */
export function pedirGeo(territorio: Territorio, base: string | null = null): Promise<GeoDelTablero> {
  // El territorio es por base (contrato E3, 15.6): dos bases con el mismo territorio se leen aparte.
  const clave = `${base ?? ""}|${claveDelTerritorio(territorio)}`;
  const ya = leidos.get(clave);
  if (ya) return ya;
  const p = apiTableroGeo(territorio.nivel, base);
  leidos.set(clave, p);
  p.catch(() => {
    if (leidos.get(clave) === p) leidos.delete(clave);
  });
  return p;
}

/** Olvida los contornos leídos (otro proyecto u otra sesión). */
export function olvidarGeo(): void {
  leidos.clear();
  olvidarTerritorioDelEstudio();
}

/** Lo que dice la pantalla cuando el motor no puede armar el mapa, por su motivo. */
export function causaDelMapa(e: unknown): string {
  if (e instanceof ErrorDeTerritorio) return causaDeTerritorio(e.motivo, e.detalles) ?? e.message;
  return e instanceof Error && e.message ? e.message : "No se pudo leer el mapa.";
}

/** ¿El motor no arma el mapa solo porque ninguna opción tiene código todavía? Ahí no es un error: faltan los códigos. */
export function faltanTodosLosCodigos(e: unknown): boolean {
  return e instanceof ErrorDeTerritorio && e.motivo === "sin_cartografia" && Array.isArray(e.detalles.ubigeos) && e.detalles.ubigeos.length === 0;
}

/** Códigos que el motor propone por nombre cuando no arma el mapa (detalle del 409 de `/geo`). */
export function sugeridasDelError(e: unknown): CodigoSugerido[] {
  return e instanceof ErrorDeTerritorio ? normalizarSugeridas(e.detalles.sugeridas) : [];
}

/** ¿La página tiene un mapa? Solo entonces la vista pide los contornos. */
export function paginaConMapa(pagina: Pagina | null | undefined): boolean {
  return !!pagina?.bloques.some((b) => b.tipo === "mapa_cobertura" || b.tipo === "mapa_resultado");
}

export type GeoDeLaVista = {
  /** `undefined` mientras se lee; `null` si la página no tiene mapa o el tablero no declara territorio. */
  geo: GeoDelTablero | null | undefined;
  /** Causa en llano si el motor no pudo armar el mapa. */
  errorDeGeo?: string;
};

type Estado = { clave: string; geo: GeoDelTablero } | { clave: string; error: string } | null;

/**
 * Contornos para la página que se dibuja: se piden con el territorio guardado (el que lee el motor) y solo si
 * la página tiene un mapa.
 */
export function useGeoDelTablero(guardado: Territorio | null | undefined, pagina: Pagina | null | undefined, base: string | null = null): GeoDeLaVista {
  const conMapa = paginaConMapa(pagina);
  // Sin territorio guardado, la pregunta de lugar del estudio (`territorioDelEstudio.ts`), como hace el motor.
  const territorio = useTerritorioEfectivo(guardado, base, conMapa);
  const clave = conMapa && territorio ? `${base ?? ""}|${claveDelTerritorio(territorio)}` : null;
  const [estado, setEstado] = useState<Estado>(null);
  // `clave` resume el territorio: otro objeto con el mismo contenido no vuelve a pedir.
  const territorioVigente = useRef(territorio);
  territorioVigente.current = territorio;
  useEffect(() => {
    const t = territorioVigente.current;
    if (clave === null || !t) return undefined;
    let vigente = true;
    pedirGeo(t, base).then(
      (geo) => {
        if (vigente) setEstado({ clave, geo });
      },
      (e: unknown) => {
        if (vigente) setEstado({ clave, error: causaDelMapa(e) });
      },
    );
    return () => {
      vigente = false;
    };
  }, [clave, base]);
  if (conMapa && territorio === undefined) return { geo: undefined };
  if (clave === null) return { geo: null };
  if (!estado || estado.clave !== clave) return { geo: undefined };
  return "geo" in estado ? { geo: estado.geo } : { geo: null, errorDeGeo: estado.error };
}

/** Contornos de cada base con mapas en la página, fuera de la de la página (contrato E3, 15.7). */
export type GeoDeLasBases = Readonly<Record<string, GeoDelTablero | null | undefined>>;

const SIN_OTRAS_BASES: GeoDeLasBases = {};

/**
 * Contornos de los mapas de otra base: un bloque de otra base se dibuja con el territorio de la suya, no con el de
 * la página. `undefined` en una base mientras se lee; `null` si esa base no declara territorio o el motor no armó
 * su mapa.
 */
export function useGeoDeLasBases(tablero: Tablero | null | undefined, pagina: Pagina | null | undefined, activa: string | null = null): GeoDeLasBases {
  const pedidos = tablero ? basesDeLosMapas(tablero, pagina, activa).map((base) => ({ base, territorio: capasDe(tablero, base).territorio })) : [];
  const clave = pedidos.length ? JSON.stringify(pedidos.map((p) => [p.base, p.territorio ? claveDelTerritorio(p.territorio) : null])) : null;
  const [estado, setEstado] = useState<{ clave: string; geo: GeoDeLasBases } | null>(null);
  const vigentes = useRef(pedidos);
  vigentes.current = pedidos;
  const leyendo = useMemo((): GeoDeLasBases => Object.fromEntries(vigentes.current.map((p) => [p.base, undefined])), [clave]);
  useEffect(() => {
    if (clave === null) return undefined;
    let vigente = true;
    const lista = vigentes.current;
    void Promise.all(lista.map((p) => (p.territorio ? pedirGeo(p.territorio, p.base).catch(() => null) : Promise.resolve(null)))).then((geos) => {
      if (vigente) setEstado({ clave, geo: Object.fromEntries(lista.map((p, i) => [p.base, geos[i] ?? null])) });
    });
    return () => {
      vigente = false;
    };
  }, [clave]);
  if (clave === null) return SIN_OTRAS_BASES;
  if (!estado || estado.clave !== clave) return leyendo;
  return estado.geo;
}

/** ¿Llegaron los contornos de todas las bases? */
export function geoDeLasBasesLista(g: GeoDeLasBases): boolean {
  return Object.values(g).every((x) => x !== undefined);
}
