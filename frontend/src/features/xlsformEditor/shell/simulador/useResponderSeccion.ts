// "Responder la sección" (2026-12-09): llena una pregunta por vuelta de render, así cada respuesta ya cuenta para la
// siguiente (la provincia ve las opciones del departamento elegido, una condición abre la pregunta que sigue).

import { useCallback, useEffect, useRef, useState } from "react";
import type { BuilderNode } from "../../types";
import type { SimValue } from "./modeloRecorrido";
import { respuestaDeEjemplo } from "./respuestaDeEjemplo";

export type EntradaResponderSeccion = {
  /** Las preguntas de la sección abierta, en orden. */
  nodos: readonly BuilderNode[];
  pendiente: (node: BuilderNode) => boolean;
  opciones: (node: BuilderNode) => string[] | null;
  respuestas: Readonly<Record<string, SimValue>>;
  responder: (name: string, value: SimValue) => void;
  /** Cambia con la sección abierta: al cambiar, se olvidan las que quedaron sin ejemplo. */
  clave: string;
};

export function useResponderSeccion({ nodos, pendiente, opciones, respuestas, responder, clave }: EntradaResponderSeccion) {
  const [activo, setActivo] = useState(false);
  const [sinEjemplo, setSinEjemplo] = useState<readonly string[]>([]);
  const [claveVista, setClaveVista] = useState(clave);
  // Si una respuesta no se queda (un filtro la poda), la misma pregunta saldría otra vez: a la segunda se deja.
  const ultima = useRef<string | null>(null);
  if (claveVista !== clave) {
    setClaveVista(clave);
    setSinEjemplo([]);
    setActivo(false);
  }

  useEffect(() => {
    if (!activo) return;
    const siguiente = nodos.find((n) => pendiente(n) && !sinEjemplo.includes(n.name));
    if (!siguiente) { ultima.current = null; setActivo(false); return; }
    const valor = ultima.current === siguiente.name ? null : respuestaDeEjemplo(siguiente, opciones(siguiente), respuestas);
    ultima.current = siguiente.name;
    if (valor === null) setSinEjemplo((s) => [...s, siguiente.name]);
    else responder(siguiente.name, valor);
  }, [activo, nodos, pendiente, opciones, respuestas, responder, sinEjemplo]);

  const empezar = useCallback(() => { setSinEjemplo([]); setActivo(true); }, []);
  const limpiar = useCallback(() => { setSinEjemplo([]); setActivo(false); }, []);
  return { empezar, limpiar, activo, sinEjemplo: activo ? [] : sinEjemplo };
}
