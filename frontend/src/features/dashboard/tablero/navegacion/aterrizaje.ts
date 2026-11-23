// Aterrizaje del módulo: dónde se abre `/tablero` cuando la dirección no nombra sección.
//
// Regla (ADR 0151): si el tablero nuevo ya tiene una página con bloques, se parte en Diseño;
// si no, en el tablero anterior, como hasta ahora. Solo decide una entrada limpia: una dirección
// con algún nivel en la query ya dice dónde ir (`/tablero?pestana=relaciones` es una pestaña del
// tablero anterior) y se respeta.

import { useEffect, useState } from "react";

import { apiTableroLeer } from "../../../../api/dashboardTablero";
import { hrefSinParamDeProyecto } from "../../../../lib/navegacion/direccion";
import type { Tablero } from "../modelo/tipos";

export type Aterrizaje = "cargando" | "anterior" | "diseno";

/**
 * Una entrada limpia: la ruta del módulo sin ningún nivel de la dirección (`/tablero`, que es a donde
 * llevan el Home y el chrome). No se mira la dirección ya resuelta porque `parsearDireccion` completa la
 * sección de la ruta (`/tablero` resuelve a la del tablero anterior) y así no se distingue de
 * `?seccion=dashboard`. El param de proyecto del deep-link no cuenta como nivel.
 */
export function esEntradaLimpia(pathname: string, search: string): boolean {
  return !new URL(hrefSinParamDeProyecto(`${pathname}${search}`), "http://local.prosecnur").search;
}

/** El tablero nuevo tiene contenido: al menos una página con un bloque. */
export function tieneContenido(t: Pick<Tablero, "paginas"> | null | undefined): boolean {
  return (t?.paginas ?? []).some((p) => (p.bloques ?? []).length > 0);
}

/**
 * Lee el documento solo en una entrada limpia. Si la lectura falla, queda el tablero anterior:
 * es la entrada de siempre y no depende del documento nuevo.
 */
export function useAterrizaje(entradaLimpia: boolean, leer: () => Promise<Tablero> = apiTableroLeer): Aterrizaje {
  const [resuelto, setResuelto] = useState<Aterrizaje>("cargando");
  useEffect(() => {
    if (!entradaLimpia) return;
    let vigente = true;
    setResuelto("cargando");
    leer()
      .then((t) => { if (vigente) setResuelto(tieneContenido(t) ? "diseno" : "anterior"); })
      .catch(() => { if (vigente) setResuelto("anterior"); });
    return () => { vigente = false; };
  }, [entradaLimpia, leer]);
  return entradaLimpia ? resuelto : "anterior";
}
