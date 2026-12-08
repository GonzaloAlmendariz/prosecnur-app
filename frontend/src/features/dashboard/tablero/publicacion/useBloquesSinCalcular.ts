/**
 * Los bloques del tablero guardado que el motor no puede calcular (un promedio con un código sin declarar, una pregunta
 * que ya no está en su base): se piden todos con `errores_por_bloque` y vuelve la causa de cada uno. Publicación los
 * suma a "bloques sin terminar" (`conBloquesSinCalcular`). Se vuelve a pedir cuando cambia la revisión guardada; el
 * motor responde de su caché lo que el editor ya calculó.
 */

import { useEffect, useState } from "react";

import { apiTableroResolver } from "../../../../api/dashboardTablero";
import type { ErrorDeBloque } from "../modelo/tipos";

const NINGUNO: Readonly<Record<string, ErrorDeBloque>> = {};

export function useBloquesSinCalcular(revision: number): Readonly<Record<string, ErrorDeBloque>> {
  const [errores, setErrores] = useState<Readonly<Record<string, ErrorDeBloque>>>(NINGUNO);
  useEffect(() => {
    const control = new AbortController();
    apiTableroResolver({ errores_por_bloque: true }, { signal: control.signal }).then(
      (r) => setErrores(r.errores && Object.keys(r.errores).length ? r.errores : NINGUNO),
      // Sin respuesta del motor la lista queda con lo que se sabe por el documento.
      () => setErrores(NINGUNO),
    );
    return () => control.abort();
  }, [revision]);
  return errores;
}
