// "Responder la sección" y "Responder todo" de Probar (2026-12-09): llenan una pregunta por vuelta de render, así
// cada respuesta ya cuenta para la siguiente (la provincia ve las opciones del departamento elegido, una condición
// abre la pregunta que sigue). "Responder todo" pasa a la hoja siguiente al terminar cada una, hasta la última o
// hasta una hoja que no deja seguir (una obligatoria sin respuesta de ejemplo).

import { useCallback, useEffect, useRef, useState } from "react";
import type { BuilderNode } from "../../types";
import type { SimValue } from "./modeloRecorrido";
import { respuestaDeEjemplo } from "./respuestaDeEjemplo";

export type EntradaResponderSeccion = {
  /** Las preguntas de la hoja abierta, en orden. */
  nodos: readonly BuilderNode[];
  pendiente: (node: BuilderNode) => boolean;
  opciones: (node: BuilderNode) => string[] | null;
  respuestas: Readonly<Record<string, SimValue>>;
  responder: (name: string, value: SimValue) => void;
  /** La hoja abierta (sección y vuelta): al cambiar sin "Responder todo", se olvidan las que quedaron sin ejemplo. */
  clave: string;
  /** true si la hoja deja seguir y hay otra después. */
  puedeSeguir: boolean;
  seguir: () => void;
  /** Al pararse "Responder todo" antes de la última hoja. */
  alBloquear: () => void;
  /** Las opciones que abren algo: "Responder todo" las prefiere. */
  preferidas: (node: BuilderNode) => ReadonlySet<string>;
};

type Modo = "seccion" | "todo";

export function useResponderSeccion(entrada: EntradaResponderSeccion) {
  const { nodos, pendiente, opciones, respuestas, responder, clave, puedeSeguir, preferidas } = entrada;
  const [modo, setModo] = useState<Modo | null>(null);
  const [sinEjemplo, setSinEjemplo] = useState<readonly string[]>([]);
  const [claveVista, setClaveVista] = useState(clave);
  if (claveVista !== clave) {
    setClaveVista(clave);
    if (modo !== "todo") { setSinEjemplo([]); setModo(null); }
  }
  // Si una respuesta no se queda (un filtro la poda), la misma pregunta saldría otra vez: a la segunda se deja.
  const ultima = useRef<string | null>(null);
  // Si pasar a la hoja siguiente no cambia de hoja, se para.
  const seguidaDesde = useRef<string | null>(null);
  const seguir = useRef(entrada.seguir);
  const alBloquear = useRef(entrada.alBloquear);
  useEffect(() => { seguir.current = entrada.seguir; alBloquear.current = entrada.alBloquear; });

  useEffect(() => {
    if (!modo) return;
    const siguiente = nodos.find((n) => pendiente(n) && !sinEjemplo.includes(n.name));
    if (!siguiente) {
      ultima.current = null;
      if (modo === "todo" && puedeSeguir && seguidaDesde.current !== clave) {
        seguidaDesde.current = clave;
        seguir.current();
        return;
      }
      seguidaDesde.current = null;
      if (modo === "todo") alBloquear.current();
      setModo(null);
      return;
    }
    const valor = ultima.current === siguiente.name ? null : respuestaDeEjemplo(siguiente, opciones(siguiente), respuestas, Math.random, new Date(),
      modo === "todo" ? preferidas(siguiente) : new Set());
    ultima.current = siguiente.name;
    if (valor === null) setSinEjemplo((s) => [...s, siguiente.name]);
    else responder(siguiente.name, valor);
  }, [modo, nodos, pendiente, opciones, respuestas, responder, sinEjemplo, puedeSeguir, clave, preferidas]);

  const empezar = useCallback((m: Modo) => { setSinEjemplo([]); seguidaDesde.current = null; setModo(m); }, []);
  const limpiar = useCallback(() => { setSinEjemplo([]); setModo(null); }, []);
  return {
    responderSeccion: useCallback(() => empezar("seccion"), [empezar]),
    responderTodo: useCallback(() => empezar("todo"), [empezar]),
    limpiar,
    activo: modo !== null,
    sinEjemplo: modo ? [] : sinEjemplo,
  };
}
