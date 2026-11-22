/**
 * Distribución de cada pregunta en todo el estudio, pedida a R una sola vez por
 * conjunto de preguntas (`POST /resolver` con consultas sueltas, sin filtros). La usa
 * Datos > Agrupaciones para saber qué opciones el tablero oculta por tener pocos casos.
 */

import { useEffect, useMemo, useState } from "react";

import { apiTableroResolver } from "../../../../api/dashboardTablero";
import type { Resultado } from "../modelo/tipos";
import { consultaDeFrecuencia } from "./modeloDatos";

export type Frecuencias =
  | { estado: "cargando" }
  | { estado: "listo"; resultados: Record<string, Resultado | null> }
  | { estado: "error"; mensaje: string };

/** `base`: la base de las preguntas en un estudio con varias (contrato E3, 15.4); sin ella, la del tablero. */
export function useFrecuencias(variables: readonly string[], base: string | null = null): Frecuencias {
  const clave = useMemo(() => [...variables].sort().join("|"), [variables]);
  const [estado, setEstado] = useState<Frecuencias>({ estado: "cargando" });
  useEffect(() => {
    const lista = clave ? clave.split("|") : [];
    if (!lista.length) {
      setEstado({ estado: "listo", resultados: {} });
      return undefined;
    }
    let vigente = true;
    setEstado({ estado: "cargando" });
    apiTableroResolver({ consultas: Object.fromEntries(lista.map((v) => [v, base ? { ...consultaDeFrecuencia(v), base_datos: base } : consultaDeFrecuencia(v)])) })
      .then((r) => {
        if (vigente) setEstado({ estado: "listo", resultados: { ...r.consultas } });
      })
      .catch((e: unknown) => {
        if (vigente) setEstado({ estado: "error", mensaje: e instanceof Error && e.message ? e.message : "No se pudieron leer las respuestas del estudio." });
      });
    return () => {
      vigente = false;
    };
  }, [clave, base]);
  return estado;
}
