import { useEffect, useState } from "react";

import { apiAnaliticaDataReview, type DataReviewVariable } from "../../../api/analitica";
import type { EtiquetasDeBase } from "./modeloDeIndicadores";

export type CorteDisponible = { variable: string; etiqueta: string };

export type EtiquetasLeidas = {
  etiquetas: EtiquetasDeBase;
  /** Preguntas de opción única con dos o más opciones: por ellas se abre la cifra. */
  cortes: CorteDisponible[];
  leidas: boolean;
};

const VACIAS: EtiquetasLeidas = { etiquetas: {}, cortes: [], leidas: false };

export function etiquetasDeVariables(variables: readonly DataReviewVariable[]): Omit<EtiquetasLeidas, "leidas"> {
  const etiquetas: Record<string, { etiqueta: string; opciones: Record<string, string> }> = {};
  const cortes: CorteDisponible[] = [];
  for (const v of variables) {
    const etiqueta = (v.label_actual || v.label_original || v.name).trim();
    const opciones: Record<string, string> = {};
    for (const o of v.opciones ?? []) opciones[String(o.code)] = o.label || String(o.code);
    etiquetas[v.name] = { etiqueta, opciones };
    if (v.included && v.tipo_xlsform === "select_one" && (v.opciones ?? []).length >= 2) cortes.push({ variable: v.name, etiqueta });
  }
  return { etiquetas, cortes };
}

/**
 * Las etiquetas de las preguntas y de sus opciones de la base activa
 * (`/api/analitica/data-review`), para redactar la definición y nombrar los
 * grupos de la desagregación. Sin ellas, la ficha usa el nombre de la columna.
 */
export function useEtiquetasDeLaBase(base: string | null): EtiquetasLeidas {
  const [leidas, setLeidas] = useState<{ base: string | null; datos: EtiquetasLeidas }>({ base: null, datos: VACIAS });
  useEffect(() => {
    if (!base) return undefined;
    let vigente = true;
    apiAnaliticaDataReview()
      .then((r) => {
        if (vigente) setLeidas({ base, datos: { ...etiquetasDeVariables(r.variables ?? []), leidas: true } });
      })
      .catch(() => {
        if (vigente) setLeidas({ base, datos: { ...VACIAS, leidas: true } });
      });
    return () => {
      vigente = false;
    };
  }, [base]);
  return leidas.base === base ? leidas.datos : VACIAS;
}
