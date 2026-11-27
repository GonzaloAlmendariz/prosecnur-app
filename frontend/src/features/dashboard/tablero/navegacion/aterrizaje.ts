// Aterrizaje del módulo: dónde se abre `/tablero` cuando la dirección no nombra una sección del tablero.
//
// Regla (ADR 0151, ítem 13 del checklist de 2026-11-26): si el tablero ya tiene una página con bloques,
// se parte en Diseño; si no, en Datos, que es donde se empieza a armarlo. El "Tablero anterior" salió de la
// navegación, así que sus direcciones guardadas (`?seccion=dashboard`, `?pestana=relaciones`,
// `?panel=publicar`) también aterrizan: se leen, pero no se respetan ni se vuelven a escribir.

import { useEffect, useState } from "react";

import { apiTableroLeer } from "../../../../api/dashboardTablero";
import { esSeccionTablero } from "../../../../lib/navegacion/catalogos/dashboard";
import { parsearDireccion } from "../../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../../lib/navegacion/useDireccion";
import type { Tablero } from "../modelo/tipos";

export type Destino = "diseno" | "datos";
export type Aterrizaje = "cargando" | Destino | null;

/**
 * La dirección pide aterrizar: no nombra una sección del tablero. Cubre la entrada limpia (`/tablero`, a
 * donde llevan el Home y el chrome) y las direcciones del tablero anterior. El param de proyecto del
 * deep-link no cuenta como nivel.
 */
export function necesitaAterrizaje(pathname: string, search: string): boolean {
  // `/tablero` no nombra sección por sí sola (ninguna sección del manifiesto tiene esa ruta), así que la
  // sección leída es la de la query o ninguna.
  return !esSeccionTablero(parsearDireccion(pathname, search)?.seccion);
}

/**
 * La dirección de llegada: la sección elegida sin la pestaña ni el panel que solo valían en el tablero
 * anterior. Conserva lo demás, como el param de proyecto.
 */
export function searchDeAterrizaje(search: string, destino: Destino): string {
  return searchConNivel(search, "seccion", destino);
}

/** El tablero tiene contenido: al menos una página con un bloque. */
export function tieneContenido(t: Pick<Tablero, "paginas"> | null | undefined): boolean {
  return (t?.paginas ?? []).some((p) => (p.bloques ?? []).length > 0);
}

/**
 * Lee el documento solo cuando hay que aterrizar. Si la lectura falla, parte en Datos: no depende de que
 * el documento exista. Sin aterrizaje devuelve `null`.
 */
export function useAterrizaje(aterrizar: boolean, leer: () => Promise<Tablero> = apiTableroLeer): Aterrizaje {
  const [resuelto, setResuelto] = useState<Aterrizaje>("cargando");
  useEffect(() => {
    if (!aterrizar) return;
    let vigente = true;
    setResuelto("cargando");
    leer()
      .then((t) => { if (vigente) setResuelto(tieneContenido(t) ? "diseno" : "datos"); })
      .catch(() => { if (vigente) setResuelto("datos"); });
    return () => { vigente = false; };
  }, [aterrizar, leer]);
  return aterrizar ? resuelto : null;
}
