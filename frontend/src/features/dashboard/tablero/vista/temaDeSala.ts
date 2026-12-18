/**
 * El tema claro u oscuro al presentar, como preferencia de quien presenta (indicación del dueño del producto del
 * 2026-11-25, "si el recorrido es claro u oscuro podría estar en un ícono de setting pequeño a la esquina"). No cambia el
 * documento: el recorrido guarda su estilo y esto solo cambia cómo se dibuja en esta pantalla mientras se presenta.
 *
 * - "Del recorrido": el estilo que el recorrido trae.
 * - "Oscuro": el estilo del recorrido si ya es oscuro (sala o alto contraste); si es claro, el de sala.
 * - "Claro": el estilo del recorrido si ya es claro; si es oscuro, el editorial.
 *
 * La elección se recuerda en este navegador; si no deja guardarla (modo privado, archivo abierto desde el disco), vale
 * hasta cerrar. La comparten la barra (donde se elige) y la presentación (donde se dibuja) sin pasar por un store: un
 * valor del módulo con sus oyentes, que cada uno copia en su estado. La presentación la da a las láminas con
 * `ContextoDeTema`, que fuera de Presentar es "Del recorrido": el editor dibuja siempre el estilo guardado.
 *
 * Sin store, sin `src/lib`, `src/api` ni `src/components`: lo usan la app y el tablero publicado.
 */

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { esEstiloOscuro } from "../modelo/paletasDeRecorrido";
import type { EstiloRecorrido } from "../modelo/tipos";

export const TEMAS_DE_SALA = ["recorrido", "claro", "oscuro"] as const;
export type TemaDeSala = (typeof TEMAS_DE_SALA)[number];

export const NOMBRE_DEL_TEMA: Readonly<Record<TemaDeSala, string>> = { recorrido: "Del recorrido", claro: "Claro", oscuro: "Oscuro" };

export const CLAVE_DEL_TEMA = "prosecnur.presentar.tema";

/** El estilo con que se dibuja un recorrido de estilo `estilo` con el tema `tema`. */
export function estiloConTema(estilo: EstiloRecorrido, tema: TemaDeSala): EstiloRecorrido {
  // Un estilo oscuro (sala, alto contraste) se queda con "Oscuro"; uno claro pasa a sala. Con "Claro", al revés.
  if (tema === "oscuro") return esEstiloOscuro(estilo) ? estilo : "sala";
  if (tema === "claro") return esEstiloOscuro(estilo) ? "editorial" : estilo;
  return estilo;
}

const esTema = (x: unknown): x is TemaDeSala => typeof x === "string" && (TEMAS_DE_SALA as readonly string[]).includes(x);

/** La elección guardada, o "Del recorrido" si no hay o no se puede leer. */
export function temaGuardado(): TemaDeSala {
  try {
    const x = window.localStorage.getItem(CLAVE_DEL_TEMA);
    return esTema(x) ? x : "recorrido";
  } catch {
    return "recorrido";
  }
}

let actual: TemaDeSala | null = null;
const oyentes = new Set<() => void>();

const leer = (): TemaDeSala => {
  if (actual === null) actual = temaGuardado();
  return actual;
};

/** Pone el tema, lo guarda si se puede y avisa a quien lo dibuja. */
export function ponerTemaDeSala(t: TemaDeSala): void {
  actual = t;
  try {
    window.localStorage.setItem(CLAVE_DEL_TEMA, t);
  } catch {
    // Sin almacenamiento: la elección vale hasta cerrar.
  }
  for (const o of oyentes) o();
}

/** Solo para pruebas: olvida lo leído para volver a leer el navegador. */
export function olvidarTemaDeSala(): void {
  actual = null;
}

export function useTemaDeSala(): [TemaDeSala, (t: TemaDeSala) => void] {
  const [t, setT] = useState<TemaDeSala>(leer);
  useEffect(() => {
    const o = () => setT(leer());
    oyentes.add(o);
    // Por si cambió entre el primer dibujo y este momento.
    o();
    return () => {
      oyentes.delete(o);
    };
  }, []);
  const poner = useCallback((x: TemaDeSala) => ponerTemaDeSala(x), []);
  return [t, poner];
}

/** El tema con que se dibujan las láminas: lo da Presentar; fuera de ella, el del recorrido. */
export const ContextoDeTema = createContext<TemaDeSala>("recorrido");

/** El estilo con que se dibuja una lámina o una escena de estilo `estilo`, según el tema de quien presenta. */
export function useEstiloConTema(estilo: EstiloRecorrido): EstiloRecorrido {
  return estiloConTema(estilo, useContext(ContextoDeTema));
}
