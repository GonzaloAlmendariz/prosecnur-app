// El avance de cada pregunta para Aplicar ("Lista" o "Faltan N" respuestas): el mismo que ven Preguntas y
// Codificar. El de las de texto lo lleva `avanceStore.ts` (leído de las respuestas que la base trae hoy); el
// de una numérica sale de sus rangos (`codificar/useAvancesNumericos.ts`), con la misma definición: casos con
// código sobre los casos de la pregunta.
//
// `listo` dice cuándo ya se sabe el avance de todas las preguntas que se aplican y que tienen avance que
// leer. Una pregunta del plan sin lectura posible (no está entre las abiertas, o su tipo no lleva avance) no
// retiene la pantalla: su fila va sin estado y la lista, sin grupos.

import { useEffect, useState } from "react";
import { apiCodifPreguntasAbiertas, type PreguntaAbierta } from "../../../api/codificacion";
import type { AvanceDeCodificacion } from "../avanceDeCodificacion";
import { unidadesConAvance, useAvances, useCargarAvances } from "../avanceStore";
import { preguntasNumericas, useAvancesNumericos } from "../codificar/useAvancesNumericos";
import { armarUnidades } from "../preguntas/modeloUnidades";
import type { AvanceParaAplicar } from "./gruposDeAplicar";

export type AvancesParaAplicar = { listo: boolean; mapa: ReadonlyMap<string, AvanceParaAplicar> | null };

const SIN_PREGUNTAS: readonly PreguntaAbierta[] = [];

/** Las preguntas cuyo avance se lee: las de texto con códigos (avanceStore) y las numéricas (sus rangos). */
export function preguntasConAvance(preguntas: readonly PreguntaAbierta[]): Set<string> {
  const conAvance = new Set(unidadesConAvance(armarUnidades([...preguntas])).map((u) => u.principal.parent));
  for (const p of preguntasNumericas(preguntas)) conAvance.add(p.parent);
  return conAvance;
}

/** Une el avance de las de texto y el de las numéricas con la forma de Aplicar. */
export function mapaDeAvances(
  ...fuentes: ReadonlyArray<Readonly<Record<string, { avance: AvanceDeCodificacion } | AvanceDeCodificacion>>>
): Map<string, AvanceParaAplicar> {
  const mapa = new Map<string, AvanceParaAplicar>();
  for (const fuente of fuentes) {
    for (const [parent, dato] of Object.entries(fuente)) {
      const avance = "avance" in dato ? dato.avance : dato;
      mapa.set(parent, { decididas: avance.casosConCodigo, total: avance.casos });
    }
  }
  return mapa;
}

/** Lista cuando toda pregunta que se aplica y tiene avance que leer ya lo tiene. */
export function avancesListos(
  aplicables: readonly string[],
  conAvance: ReadonlySet<string>,
  mapa: ReadonlyMap<string, AvanceParaAplicar>,
): boolean {
  return aplicables.every((p) => mapa.has(p) || !conAvance.has(p));
}

export function useAvanceParaAplicar(version: unknown, aplicables: readonly string[]): AvancesParaAplicar {
  const [lectura, setLectura] = useState<{ preguntas: PreguntaAbierta[] | null; fallo: boolean }>({ preguntas: null, fallo: false });
  useEffect(() => {
    let vivo = true;
    apiCodifPreguntasAbiertas().then(
      (r) => {
        if (vivo) setLectura({ preguntas: r.preguntas ?? [], fallo: false });
      },
      () => {
        if (vivo) setLectura({ preguntas: null, fallo: true });
      },
    );
    return () => {
      vivo = false;
    };
  }, [version]);
  useCargarAvances(lectura.preguntas);
  const porPregunta = useAvances((s) => s.porPregunta);
  const numericas = useAvancesNumericos(lectura.preguntas ?? SIN_PREGUNTAS);
  // Sin la lista de preguntas no se dice estado (la lista va sin grupos), pero la pantalla sí queda lista.
  if (lectura.fallo) return { listo: true, mapa: null };
  if (!lectura.preguntas) return { listo: false, mapa: null };
  const mapa = mapaDeAvances(porPregunta, numericas.porPregunta);
  return { listo: avancesListos(aplicables, preguntasConAvance(lectura.preguntas), mapa), mapa };
}
