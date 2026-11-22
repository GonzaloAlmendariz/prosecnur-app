/**
 * Ficha técnica del estudio para las láminas de cierre y metodología, y los datos de la
 * portada (casos, ámbito y periodo de campo). La ficha la arma R (`{ficha: true}` en
 * `POST /resolver`, contrato E4, 10.1): describe el estudio completo, sin filtros.
 *
 * Se pide una vez por sesión y se comparte entre todas las láminas.
 */

import { useEffect, useMemo, useState } from "react";

import { apiTableroResolver } from "../../../../api/dashboardTablero";
import { causaEnLlano } from "../estado/causaDeError";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { FuenteDelTablero, Resultado, Tablero } from "../modelo/tipos";
import { datosDelEstudio } from "../vista/datosDelEstudio";
import type { DatosDelEstudio } from "../vista/Lamina";
import { capasPredeterminadas } from "../modelo/bases";

let pedido: Promise<Resultado | null> | null = null;

/** Otro proyecto o sesión: la ficha anterior no vale. */
export function olvidarFicha(): void {
  pedido = null;
}

/** El ámbito del territorio vive en `vista/datosDelEstudio.ts`: lo comparte el visor publicado. */
export { ambitoDelTerritorio } from "../vista/datosDelEstudio";

export function useFichaDelEstudio(tablero: Tablero | null, fuente: FuenteDelTablero | null): { ficha: CargaDeBloque; estudio: DatosDelEstudio } {
  const [carga, setCarga] = useState<CargaDeBloque>({ estado: "cargando" });
  useEffect(() => {
    let vigente = true;
    if (!pedido) pedido = apiTableroResolver({ ficha: true }).then((r) => r.ficha ?? null);
    const actual = pedido;
    actual
      .then((resultado) => {
        if (vigente) setCarga({ estado: "listo", resultado });
      })
      .catch((error: unknown) => {
        if (pedido === actual) pedido = null;
        if (vigente) setCarga({ estado: "error", mensaje: causaEnLlano(error, (v) => v).mensaje });
      });
    return () => {
      vigente = false;
    };
  }, []);
  const territorio = tablero ? capasPredeterminadas(tablero).territorio : null;
  const estudio = useMemo((): DatosDelEstudio => datosDelEstudio(carga, territorio, fuente?.casos.cuentan ?? null), [carga, fuente, territorio]);
  return { ficha: carga, estudio };
}
