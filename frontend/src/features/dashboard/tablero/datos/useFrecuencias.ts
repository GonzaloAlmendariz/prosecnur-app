/**
 * Distribución de cada pregunta en todo el estudio, pedida a R una sola vez por
 * conjunto de preguntas (`POST /resolver` con consultas sueltas, sin filtros). La usa
 * Datos > Agrupaciones para saber qué opciones el tablero oculta por tener pocos casos.
 *
 * Mientras una lectura está en curso cuenta en `useLecturasPendientes`: la vista no se marca lista
 * (`data-audit-ready`) hasta que la pestaña deja de decir "Leyendo las respuestas del estudio".
 */

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { create } from "zustand";

import { apiTableroResolver } from "../../../../api/dashboardTablero";
import type { Resultado } from "../modelo/tipos";
import { consultaDeFrecuencia } from "./modeloDatos";

export type Frecuencias =
  | { estado: "cargando" }
  | { estado: "listo"; resultados: Record<string, Resultado | null> }
  | { estado: "error"; mensaje: string };

/** Lecturas de Datos en curso. La readiness de la vista espera a que no quede ninguna. */
export const useLecturasPendientes = create<{ pendientes: number }>(() => ({ pendientes: 0 }));

const SIN_PREGUNTAS: Frecuencias = { estado: "listo", resultados: {} };
const SIN_MULTIPLES: readonly string[] = [];

/**
 * `base`: la base de las preguntas en un estudio con varias (contrato E3, 15.4); sin ella, la del tablero.
 * `multiples`: las preguntas de varias opciones de `variables`, que se piden con su medida (`multiple`): cada opción
 * sobre los casos que respondieron, como la biblioteca de Diseño.
 */
export function useFrecuencias(variables: readonly string[], base: string | null = null, multiples: readonly string[] = SIN_MULTIPLES): Frecuencias {
  const clave = useMemo(() => [...variables].sort().join("|"), [variables]);
  const claveMultiples = useMemo(() => [...multiples].sort().join("|"), [multiples]);
  const [estado, setEstado] = useState<Frecuencias>(() => (clave ? { estado: "cargando" } : SIN_PREGUNTAS));
  const cargando = estado.estado === "cargando";
  // Antes de pintar: la vista nunca alcanza a declararse lista con esta lectura en curso.
  useLayoutEffect(() => {
    if (!cargando) return undefined;
    useLecturasPendientes.setState((s) => ({ pendientes: s.pendientes + 1 }));
    return () => useLecturasPendientes.setState((s) => ({ pendientes: Math.max(0, s.pendientes - 1) }));
  }, [cargando]);
  useEffect(() => {
    const lista = clave ? clave.split("|") : [];
    if (!lista.length) {
      setEstado(SIN_PREGUNTAS);
      return undefined;
    }
    let vigente = true;
    setEstado({ estado: "cargando" });
    const deVarias = new Set(claveMultiples ? claveMultiples.split("|") : []);
    const consulta = (v: string) => {
      const c = deVarias.has(v) ? { ...consultaDeFrecuencia(v), medida: "multiple" as const } : consultaDeFrecuencia(v);
      return base ? { ...c, base_datos: base } : c;
    };
    apiTableroResolver({ consultas: Object.fromEntries(lista.map((v) => [v, consulta(v)])) })
      .then((r) => {
        if (vigente) setEstado({ estado: "listo", resultados: { ...r.consultas } });
      })
      .catch((e: unknown) => {
        if (vigente) setEstado({ estado: "error", mensaje: e instanceof Error && e.message ? e.message : "No se pudieron leer las respuestas del estudio." });
      });
    return () => {
      vigente = false;
    };
  }, [clave, base, claveMultiples]);
  return estado;
}
