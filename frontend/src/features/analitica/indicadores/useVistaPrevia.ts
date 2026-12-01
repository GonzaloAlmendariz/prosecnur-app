// La vista previa del constructor: el motor calcula el borrador sin escribir
// (`POST /api/indicadores/resumen` con el indicador como objeto; ADR 0153 §4).
// Cada llamada relee el instrumento y la data de la base, así que se espera a
// que el analista deje de escribir y se cancela la petición anterior: solo la
// última respuesta llega a la pantalla. Un borrador incompleto no se pide:
// dice qué le falta.

import { useEffect, useRef, useState } from "react";

import {
  apiIndicadoresResumen,
  mensajeDeError,
  type DistribucionDeIndicador,
  type TipoIndicador,
} from "../../../api/indicadores";
import { faltaEnBorrador, type Borrador } from "./borrador";
import { indicadorAlDocumento } from "./borradorAlDocumento";
import type { PreguntaDeLaBase } from "./preguntasDeLaBase";
import { useIndicadoresStore } from "./store";

/** Espera entre el último cambio y la vista previa. */
export const ESPERA_VISTA_PREVIA_MS = 500;

function abortado(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

/** ¿El tipo tiene un valor numérico por caso que se pueda dibujar? La clasificación usa el de su fuente. */
export function conDistribucion(b: Pick<Borrador, "tipo" | "razon">): boolean {
  const tipos: readonly TipoIndicador[] = ["promedio", "puntaje", "suma", "compuesto", "formula"];
  return tipos.includes(b.tipo) || (b.tipo === "razon" && b.razon === "por_caso");
}

export function useVistaPrevia(base: string | null, preguntas: readonly PreguntaDeLaBase[]): void {
  const cambios = useIndicadoresStore((s) => s.cambios);
  const id = useIndicadoresStore((s) => s.borrador?.id ?? null);
  const control = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!base || !id) return undefined;
    const st = useIndicadoresStore.getState();
    const b = st.borrador;
    if (!b) return undefined;
    const falta = faltaEnBorrador(b, preguntas);
    if (falta) {
      control.current?.abort();
      st.setVistaPrevia({ fase: "falta", falta });
      return undefined;
    }
    const previa = st.vistaPrevia;
    const anterior = previa.fase === "lista" ? previa.resumen : previa.fase === "calculando" || previa.fase === "error" ? previa.anterior : null;
    st.setVistaPrevia({ fase: "calculando", anterior });
    const version = st.cambios;
    const t = window.setTimeout(() => {
      control.current?.abort();
      const c = new AbortController();
      control.current = c;
      const actual = useIndicadoresStore.getState();
      const doc = actual.lectura.fase === "lista" ? actual.lectura.doc : null;
      const original = doc?.indicadores.find((i) => i.id === b.id) ?? null;
      const indicador = indicadorAlDocumento(b, original, doc?.indicadores ?? [], preguntas);
      const inicio = performance.now();
      apiIndicadoresResumen({ base, indicador, distribucion: conDistribucion(b) }, { signal: c.signal })
        .then((resumen) => {
          if (c.signal.aborted || useIndicadoresStore.getState().cambios !== version) return;
          useIndicadoresStore.getState().setVistaPrevia({ fase: "lista", resumen, indicador, version, ms: Math.round(performance.now() - inicio) });
        })
        .catch((e: unknown) => {
          if (abortado(e) || useIndicadoresStore.getState().cambios !== version) return;
          useIndicadoresStore.getState().setVistaPrevia({ fase: "error", mensaje: mensajeDeError(e), anterior });
        });
    }, ESPERA_VISTA_PREVIA_MS);
    return () => window.clearTimeout(t);
  }, [base, id, cambios, preguntas]);

  // Al cerrar el constructor la petición en curso ya no tiene a quién avisar.
  useEffect(() => () => control.current?.abort(), []);
}

export type DistribucionLeida =
  | { fase: "cargando" }
  | { fase: "lista"; distribucion: DistribucionDeIndicador | null }
  | { fase: "error"; mensaje: string };

/**
 * La distribución de la fuente de una clasificación (para dibujar los tramos y
 * fijar terciles): se pide como la de un promedio de esa columna, sin escribir,
 * y solo cuando cambia la fuente.
 */
export function useDistribucionDeFuente(base: string | null, fuente: string): DistribucionLeida | null {
  const [leida, setLeida] = useState<{ clave: string; valor: DistribucionLeida } | null>(null);
  const clave = `${base ?? ""}|${fuente}`;
  useEffect(() => {
    if (!base || !fuente) return undefined;
    const c = new AbortController();
    setLeida({ clave, valor: { fase: "cargando" } });
    apiIndicadoresResumen(
      { base, indicador: { id: "fuente_de_tramos", tipo: "promedio", columna: fuente }, distribucion: true },
      { signal: c.signal },
    )
      .then((r) => setLeida({ clave, valor: { fase: "lista", distribucion: r.distribucion } }))
      .catch((e: unknown) => {
        if (!abortado(e)) setLeida({ clave, valor: { fase: "error", mensaje: mensajeDeError(e) } });
      });
    return () => c.abort();
  }, [base, fuente, clave]);
  if (!base || !fuente) return null;
  return leida?.clave === clave ? leida.valor : { fase: "cargando" };
}
