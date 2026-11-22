/**
 * Estado de la presentación de un recorrido (prototipo aprobado, `recorridos.js`,
 * `R.presentar`, `ir`, `finRecorrido`): la lámina actual, la que sale durante la
 * transición, el sentido del cambio y la pantalla de fin tras la última lámina (X14).
 *
 * Sin router y sin store: lo comparten la app y el visor. La parte que decide es el
 * reductor puro `pasoDePresentacion`, que prueba `usePresentacion.test.ts`. El teclado
 * lo traduce `modelo/tecladoDePresentacion.ts`.
 *
 * Una presentación abierta sobre otra no deja timers corriendo (X15): cada efecto limpia
 * lo suyo al cambiar o al desmontarse.
 */

import { useCallback, useEffect, useReducer, useRef, type RefObject } from "react";
import { accionDeTecla, indiceTrasAccion, type AccionDePresentacion } from "../modelo/tecladoDePresentacion";

/** Lo que dura la salida de una lámina; después se desmonta. */
export const DURACION_DE_SALIDA_MS = 640;

export type EstadoDePresentacion = {
  indice: number;
  /** Lámina que sale durante la transición; `null` cuando no hay transición. */
  saliente: number | null;
  /** 1 hacia adelante, -1 hacia atrás, 0 al abrir. */
  sentido: -1 | 0 | 1;
  /** Se pasó de la última lámina: se muestra el fin del recorrido. */
  fin: boolean;
  /** Sube con cada cambio: la clave de la lámina que entra. */
  vuelta: number;
};

export type PasoDePresentacion =
  | { tipo: "ir"; indice: number }
  | { tipo: "accion"; accion: AccionDePresentacion }
  | { tipo: "terminar_salida" }
  | { tipo: "reiniciar"; indice: number };

export function estadoInicial(indice: number, total: number): EstadoDePresentacion {
  return { indice: Math.max(0, Math.min(Math.max(0, total - 1), indice)), saliente: null, sentido: 0, fin: false, vuelta: 0 };
}

export function pasoDePresentacion(e: EstadoDePresentacion, paso: PasoDePresentacion, total: number): EstadoDePresentacion {
  switch (paso.tipo) {
    case "reiniciar":
      return estadoInicial(paso.indice, total);
    case "terminar_salida":
      return e.saliente === null ? e : { ...e, saliente: null };
    case "ir": {
      const i = Math.max(0, Math.min(total - 1, paso.indice));
      if (total <= 0 || (i === e.indice && !e.fin)) return e;
      return { indice: i, saliente: e.fin ? null : e.indice, sentido: i > e.indice ? 1 : -1, fin: false, vuelta: e.vuelta + 1 };
    }
    case "accion": {
      if (paso.accion === "siguiente" && e.indice >= total - 1) return e.fin ? e : { ...e, fin: true, saliente: null };
      if (paso.accion === "anterior" && e.fin) return { ...e, fin: false };
      const i = indiceTrasAccion(paso.accion, e.indice, total);
      return i === null ? e : pasoDePresentacion(e, { tipo: "ir", indice: i }, total);
    }
  }
}

export type ControlDePresentacion = EstadoDePresentacion & {
  ir: (indice: number) => void;
  siguiente: () => void;
  anterior: () => void;
  volverAlInicio: () => void;
  alternarPantallaCompleta: () => void;
};

export type OpcionesDePresentacion = {
  total: number;
  desde: number;
  /** Raíz de la presentación: se pone a pantalla completa y escucha el teclado. */
  raiz: RefObject<HTMLElement | null>;
  movimientoReducido: boolean;
  alSalir: () => void;
  /** Al cambiar de lámina (la app escribe `foco`). */
  alCambiar?: (indice: number) => void;
};

const enCampo = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

export function usePresentacion({ total, desde, raiz, movimientoReducido, alSalir, alCambiar }: OpcionesDePresentacion): ControlDePresentacion {
  const [estado, despachar] = useReducer(
    (e: EstadoDePresentacion, p: PasoDePresentacion) => pasoDePresentacion(e, p, total),
    estadoInicial(desde, total),
  );
  const salir = useRef(alSalir);
  salir.current = alSalir;
  const cambiar = useRef(alCambiar);
  cambiar.current = alCambiar;

  const alternarPantallaCompleta = useCallback(() => {
    const el = raiz.current;
    if (typeof document === "undefined" || !el) return;
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  }, [raiz]);

  // La lámina que sale se desmonta al terminar su salida; con movimiento reducido, enseguida.
  useEffect(() => {
    if (estado.saliente === null) return undefined;
    const t = window.setTimeout(() => despachar({ tipo: "terminar_salida" }), movimientoReducido ? 0 : DURACION_DE_SALIDA_MS);
    return () => window.clearTimeout(t);
  }, [estado.saliente, estado.vuelta, movimientoReducido]);

  useEffect(() => {
    cambiar.current?.(estado.indice);
  }, [estado.indice]);

  // Teclado mientras la presentación está abierta. Esc sale (y la pantalla completa la cierra el navegador).
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const accion = accionDeTecla({ key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, enCampo: enCampo(e.target) });
      if (!accion || e.defaultPrevented) return;
      e.preventDefault();
      if (accion === "salir") salir.current();
      else if (accion === "pantalla_completa") alternarPantallaCompleta();
      else if (accion !== "expositor") despachar({ tipo: "accion", accion });
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [alternarPantallaCompleta]);

  // Al cerrar, la pantalla completa no queda puesta.
  useEffect(
    () => () => {
      if (typeof document !== "undefined" && document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    },
    [],
  );

  return {
    ...estado,
    ir: useCallback((indice: number) => despachar({ tipo: "ir", indice }), []),
    siguiente: useCallback(() => despachar({ tipo: "accion", accion: "siguiente" }), []),
    anterior: useCallback(() => despachar({ tipo: "accion", accion: "anterior" }), []),
    volverAlInicio: useCallback(() => despachar({ tipo: "reiniciar", indice: 0 }), []),
    alternarPantallaCompleta,
  };
}
