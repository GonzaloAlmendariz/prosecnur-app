// El avance de las preguntas numéricas de la lista de Codificar. El de las de texto lo lleva `avanceStore`
// (lo leen también Preguntas y Aplicar); una numérica se codifica por rangos y su avance sale de ellos
// (`rangosNumericos.ts`), con la misma definición: casos con código sobre los casos de la pregunta. Así
// toda fila de la lista tiene la misma anatomía: porcentaje y barra.

import { useCallback, useEffect, useState } from "react";
import { apiCodifRespuestas, arquetipoOf, type PreguntaAbierta } from "../../../api/codificacion";
import type { AvanceDeCodificacion } from "../avanceDeCodificacion";
import { avanceDeRangos, migrarRegla } from "./rangosNumericos";

export type AvancesNumericos = {
  porPregunta: Readonly<Record<string, AvanceDeCodificacion>>;
  /** La mesa de una numérica avisa aquí cada cambio de sus rangos. */
  poner: (parent: string, avance: AvanceDeCodificacion) => void;
};

/** Las numéricas de la lista: las únicas que se codifican por rangos. */
export function preguntasNumericas(preguntas: readonly PreguntaAbierta[]): PreguntaAbierta[] {
  return preguntas.filter((p) => arquetipoOf(p) === "auto");
}

export function useAvancesNumericos(preguntas: readonly PreguntaAbierta[]): AvancesNumericos {
  const [porPregunta, setPorPregunta] = useState<Record<string, AvanceDeCodificacion>>({});
  const poner = useCallback((parent: string, avance: AvanceDeCodificacion) => {
    setPorPregunta((actual) => {
      const previo = actual[parent];
      if (
        previo &&
        previo.casos === avance.casos &&
        previo.casosConCodigo === avance.casosConCodigo &&
        previo.textos === avance.textos &&
        previo.textosConCodigo === avance.textosConCodigo
      ) {
        return actual;
      }
      return { ...actual, [parent]: avance };
    });
  }, []);

  const claves = preguntasNumericas(preguntas)
    .map((p) => p.parent)
    .join("\u0000");

  useEffect(() => {
    if (!claves) return undefined;
    let vivo = true;
    (async () => {
      for (const parent of claves.split("\u0000")) {
        if (!vivo) return;
        try {
          const r = await apiCodifRespuestas(parent);
          const grupos = (r.grupos ?? []).map((g, i) => migrarRegla(g, i));
          const avance = avanceDeRangos(grupos, r.respuestas ?? []);
          // Lo que la mesa ya dijo es más nuevo que esta lectura: no se pisa.
          if (vivo) setPorPregunta((actual) => (actual[parent] ? actual : { ...actual, [parent]: avance }));
        } catch {
          // Sin la lectura no se dice avance: la fila queda con la barra vacía y sin porcentaje.
        }
      }
    })();
    return () => {
      vivo = false;
    };
  }, [claves]);

  return { porPregunta, poner };
}
