/**
 * Ficha técnica del estudio para las láminas de cierre y metodología, y los datos de la
 * portada (casos, ámbito y periodo de campo). La ficha la arma R (`{ficha: true}` en
 * `POST /resolver`, contrato E4, 10.1): describe el estudio completo, sin filtros.
 *
 * Se pide una vez por sesión y se comparte entre todas las láminas.
 */

import { useEffect, useMemo, useState } from "react";

import { apiTableroResolver } from "../../../../api/dashboardTablero";
import { filasDeLaFicha } from "../bloques/FichaTecnica";
import { causaEnLlano } from "../estado/causaDeError";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { formatoEntero } from "../modelo/formato";
import type { FuenteDelTablero, Resultado, Tablero, Territorio } from "../modelo/tipos";
import type { DatosDelEstudio } from "../vista/Lamina";
import { capasPredeterminadas } from "../modelo/bases";

let pedido: Promise<Resultado | null> | null = null;

/** Otro proyecto o sesión: la ficha anterior no vale. */
export function olvidarFicha(): void {
  pedido = null;
}

const NIVELES: Record<string, [string, string]> = {
  departamento: ["departamento", "departamentos"],
  provincia: ["provincia", "provincias"],
  distrito: ["distrito", "distritos"],
};

/** "6 distritos": las áreas del territorio declarado en el documento. */
export function ambitoDelTerritorio(territorio: Territorio | null): string | null {
  if (!territorio || !territorio.ambitos.length) return null;
  const [uno, varios] = NIVELES[territorio.nivel] ?? ["área", "áreas"];
  const n = territorio.ambitos.length;
  return `${formatoEntero(n)} ${n === 1 ? uno : varios}`;
}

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
  const estudio = useMemo((): DatosDelEstudio => {
    const ficha = carga.estado === "listo" ? carga.resultado?.ficha ?? null : null;
    const periodo = ficha ? filasDeLaFicha(ficha).find(([k]) => k === "Trabajo de campo")?.[1] ?? null : null;
    return {
      casos: fuente?.casos.cuentan ?? ficha?.casos ?? null,
      ambito: ambitoDelTerritorio(territorio),
      periodo,
    };
  }, [carga, fuente, territorio]);
  return { ficha: carga, estudio };
}
