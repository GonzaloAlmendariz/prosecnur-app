/**
 * Contornos del mapa en la app (contrato E6, 12.2): `GET /api/dashboard/tablero/geo`
 * con el territorio guardado. La piden Datos > Territorio y quien monta la vista
 * (lienzo de Diseño y Vista previa) solo cuando la página tiene un mapa y el
 * tablero declara su territorio.
 *
 * Una sola lectura por territorio guardado (su pregunta, su nivel y sus áreas): las
 * dos pantallas comparten la promesa, y un territorio nuevo se vuelve a pedir. Un
 * error no se guarda, para que la siguiente vista lo intente otra vez. Al cambiar de
 * proyecto o de sesión, `olvidarGeo` vacía lo leído.
 */

import { useEffect, useRef, useState } from "react";
import { apiTableroGeo, ErrorDeTerritorio } from "../../../../api/dashboardTablero";
import type { GeoDelTablero } from "../modelo/geo";
import type { Pagina, Tablero, Territorio } from "../modelo/tipos";

const leidos = new Map<string, Promise<GeoDelTablero>>();

/** Clave de un territorio guardado: cambia si cambia la pregunta, el nivel o alguna área. */
export function claveDelTerritorio(territorio: Territorio): string {
  return JSON.stringify(territorio);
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
}

/** Lo que dice la pantalla cuando el motor no puede armar el mapa, por su motivo. */
export function causaDelMapa(e: unknown): string {
  if (e instanceof ErrorDeTerritorio) {
    const lista = (k: string) => (Array.isArray(e.detalles[k]) ? (e.detalles[k] as unknown[]).map(String).join(", ") : "");
    if (e.motivo === "variable") return "La pregunta territorial no está en la base del estudio.";
    if (e.motivo === "codigo") return `Hay áreas para opciones que la pregunta no tiene: ${lista("codigos")}.`;
    if (e.motivo === "ubigeo") return `Estos códigos no están en el catálogo del INEI para el nivel elegido: ${lista("ubigeos")}.`;
    if (e.motivo === "sin_cartografia") return "Ninguna opción tiene contorno en la cartografía disponible para este nivel.";
    if (e.motivo === "nivel") return "El nivel pedido no existe o es más fino que el declarado.";
    return e.message;
  }
  return e instanceof Error && e.message ? e.message : "No se pudo leer el mapa.";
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
export function useGeoDelTablero(territorio: Territorio | null | undefined, pagina: Pagina | null | undefined, base: string | null = null): GeoDeLaVista {
  const conMapa = paginaConMapa(pagina);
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
  if (clave === null) return { geo: null };
  if (!estado || estado.clave !== clave) return { geo: undefined };
  return "geo" in estado ? { geo: estado.geo } : { geo: null, errorDeGeo: estado.error };
}
