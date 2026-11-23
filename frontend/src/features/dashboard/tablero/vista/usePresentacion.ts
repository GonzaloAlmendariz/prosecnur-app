/**
 * Estado de la presentación de un recorrido (prototipo aprobado, `recorridos.js`,
 * `R.presentar`, `ir`, `siguiente`, `programarAuto`, `finRecorrido`): la lámina actual, la
 * que sale durante la transición, el sentido del cambio, la parte de la construcción que se
 * ve, la reproducción automática y la pantalla de fin tras la última lámina (X14).
 *
 * Sin router y sin store: lo comparten la app y el visor. La parte que decide es el
 * reductor puro `pasoDePresentacion`, que prueba `usePresentacion.test.ts`. El teclado y
 * las cuentas de la construcción las traduce `modelo/tecladoDePresentacion.ts`.
 *
 * Construcción por partes: una lámina que construye entra con el titular y su bloque
 * (nunca solo el titular, X14) y cada avance muestra la parte siguiente (el texto, el
 * énfasis, las anotaciones) antes de pasar a la lámina siguiente. Hacia atrás, entera.
 *
 * Una presentación abierta sobre otra no deja timers corriendo (X15): cada efecto limpia
 * lo suyo al cambiar o al desmontarse.
 */

import { useCallback, useEffect, useReducer, useRef, type RefObject } from "react";
import { accionDeTecla, esperaAutomatica, indiceTrasAccion, parteSiguiente, type AccionDePresentacion } from "../modelo/tecladoDePresentacion";

/** Lo que dura la salida de una lámina; después se desmonta. */
export const DURACION_DE_SALIDA_MS = 640;

/** La lámina se ve entera. */
export const TODAS_LAS_PARTES = 99;

/** Una lámina que construye entra con el titular y el bloque (X14). */
export const PRIMERA_PARTE = 2;

/** Mover el puntero pausa la reproducción automática este tiempo. */
export const PAUSA_POR_PUNTERO_MS = 3000;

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
  /** Hasta qué parte se ve la lámina actual (`TODAS_LAS_PARTES`: entera). */
  hasta: number;
};

export type PasoDePresentacion =
  | { tipo: "ir"; indice: number; construye?: boolean }
  | { tipo: "accion"; accion: AccionDePresentacion; partes?: readonly number[]; construye?: (indice: number) => boolean }
  | { tipo: "terminar_salida" }
  | { tipo: "reiniciar"; indice: number; construye?: boolean };

export function estadoInicial(indice: number, total: number, construye = false): EstadoDePresentacion {
  return {
    indice: Math.max(0, Math.min(Math.max(0, total - 1), indice)),
    saliente: null,
    sentido: 0,
    fin: false,
    vuelta: 0,
    hasta: construye ? PRIMERA_PARTE : TODAS_LAS_PARTES,
  };
}

export function pasoDePresentacion(e: EstadoDePresentacion, paso: PasoDePresentacion, total: number): EstadoDePresentacion {
  switch (paso.tipo) {
    case "reiniciar":
      return estadoInicial(paso.indice, total, paso.construye);
    case "terminar_salida":
      return e.saliente === null ? e : { ...e, saliente: null };
    case "ir": {
      const i = Math.max(0, Math.min(total - 1, paso.indice));
      if (total <= 0 || (i === e.indice && !e.fin)) return e;
      const sentido = i > e.indice ? 1 : -1;
      return {
        indice: i,
        saliente: e.fin ? null : e.indice,
        sentido,
        fin: false,
        vuelta: e.vuelta + 1,
        // Hacia atrás la lámina se ve entera; hacia adelante, construye si lo pide.
        hasta: sentido > 0 && paso.construye ? PRIMERA_PARTE : TODAS_LAS_PARTES,
      };
    }
    case "accion": {
      if (paso.accion === "siguiente" && !e.fin) {
        const parte = parteSiguiente(paso.partes ?? [], e.hasta);
        if (parte !== null) return { ...e, hasta: parte };
      }
      if (paso.accion === "siguiente" && e.indice >= total - 1) return e.fin ? e : { ...e, fin: true, saliente: null };
      if (paso.accion === "anterior" && e.fin) return { ...e, fin: false };
      const i = indiceTrasAccion(paso.accion, e.indice, total);
      return i === null ? e : pasoDePresentacion(e, { tipo: "ir", indice: i, construye: paso.construye?.(i) ?? false }, total);
    }
  }
}

export type ControlDePresentacion = EstadoDePresentacion & {
  ir: (indice: number) => void;
  siguiente: () => void;
  anterior: () => void;
  volverAlInicio: () => void;
  alternarPantallaCompleta: () => void;
  /** Partes que tiene la lámina actual, leídas de su dibujo (`partesDeLaLamina`). */
  fijarPartes: (partes: readonly number[]) => void;
  /** Reproducción automática: prendida, y en pausa porque se movió el puntero. */
  automatica: boolean;
  enPausa: boolean;
  alternarAutomatica: () => void;
  pausarPorPuntero: () => void;
  /** Milisegundos del paso actual en la reproducción automática (la barra que se llena). */
  espera: () => number;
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
  /** ¿La lámina se construye por partes al presentar? Sin esta función, ninguna. */
  construye?: (indice: number) => boolean;
  /** Segundos de la lámina en la reproducción automática (`null`: los de partida). */
  duracion?: (indice: number) => number | null;
  /** Teclas propias de quien monta (la vista del expositor, los atajos). */
  alAccion?: (accion: AccionDePresentacion) => void;
  /** La reproducción automática se detiene mientras tanto (fuera del guion, con la rejilla abierta). */
  retenida?: boolean;
  /**
   * Quien monta decide antes que la presentación (Esc por capas, teclas retenidas mientras hay algo abierto):
   * `"atendida"`, la tecla fue suya; `"libre"`, la presentación no la usa ni la marca (queda para el control enfocado);
   * `null`, sigue la acción de siempre.
   */
  interceptar?: (accion: AccionDePresentacion) => "atendida" | "libre" | null;
};

/** Intro y Espacio sobre un control enfocado son de ese control (lo activa el navegador), no de la presentación. */
const ACTIVAN_UN_CONTROL = new Set(["Enter", " "]);
const enControl = (t: EventTarget | null): boolean =>
  t instanceof Element && t.closest("button, a[href], summary, [role='button'], [role='option'], [role='tab'], [role='menuitem']") !== null;

const enCampo = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

type Automatica = { prendida: boolean; pausa: boolean };

export function usePresentacion({ total, desde, raiz, movimientoReducido, alSalir, alCambiar, construye, duracion, alAccion, retenida = false, interceptar }: OpcionesDePresentacion): ControlDePresentacion {
  const construyeRef = useRef(construye);
  construyeRef.current = construye;
  const [estado, despachar] = useReducer(
    (e: EstadoDePresentacion, p: PasoDePresentacion) => pasoDePresentacion(e, p, total),
    undefined,
    () => estadoInicial(desde, total, construye?.(Math.max(0, Math.min(total - 1, desde))) ?? false),
  );
  const salir = useRef(alSalir);
  salir.current = alSalir;
  const cambiar = useRef(alCambiar);
  cambiar.current = alCambiar;
  const propia = useRef(alAccion);
  propia.current = alAccion;
  const antes = useRef(interceptar);
  antes.current = interceptar;
  const partes = useRef<readonly number[]>([]);
  const [auto, setAuto] = useReducer((_: Automatica, a: Automatica) => a, { prendida: false, pausa: false });

  const alternarPantallaCompleta = useCallback(() => {
    const el = raiz.current;
    if (typeof document === "undefined" || !el) return;
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  }, [raiz]);

  const accion = useCallback((a: AccionDePresentacion) => {
    despachar({ tipo: "accion", accion: a, partes: partes.current, construye: (i) => construyeRef.current?.(i) ?? false });
  }, []);

  // La lámina que sale se desmonta al terminar su salida; con movimiento reducido, enseguida.
  useEffect(() => {
    if (estado.saliente === null) return undefined;
    const t = window.setTimeout(() => despachar({ tipo: "terminar_salida" }), movimientoReducido ? 0 : DURACION_DE_SALIDA_MS);
    return () => window.clearTimeout(t);
  }, [estado.saliente, estado.vuelta, movimientoReducido]);

  useEffect(() => {
    cambiar.current?.(estado.indice);
  }, [estado.indice]);

  // Reproducción automática: la duración de la lámina se reparte entre sus pasos; al llegar al fin se apaga.
  const duracionRef = useRef(duracion);
  duracionRef.current = duracion;
  useEffect(() => {
    if (!auto.prendida || auto.pausa || retenida) return undefined;
    if (estado.fin) {
      setAuto({ prendida: false, pausa: false });
      return undefined;
    }
    const ms = esperaAutomatica(duracionRef.current?.(estado.indice) ?? null, partes.current, estado.hasta);
    const t = window.setTimeout(() => accion("siguiente"), ms);
    return () => window.clearTimeout(t);
  }, [auto, estado.indice, estado.hasta, estado.fin, estado.vuelta, accion, retenida]);

  // Mover el puntero pausa la reproducción unos segundos.
  useEffect(() => {
    if (!auto.prendida || !auto.pausa) return undefined;
    const t = window.setTimeout(() => setAuto({ prendida: true, pausa: false }), PAUSA_POR_PUNTERO_MS);
    return () => window.clearTimeout(t);
  }, [auto]);

  const alternarAutomatica = useCallback(() => setAuto({ prendida: !auto.prendida, pausa: false }), [auto.prendida]);
  const pausarPorPuntero = useCallback(() => {
    if (auto.prendida) setAuto({ prendida: true, pausa: true });
  }, [auto.prendida]);
  const alternarRef = useRef(alternarAutomatica);
  alternarRef.current = alternarAutomatica;

  // Teclado mientras la presentación está abierta. Esc sale (y la pantalla completa la cierra el navegador).
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const a = accionDeTecla({ key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, enCampo: enCampo(e.target) });
      if (!a || e.defaultPrevented) return;
      if (ACTIVAN_UN_CONTROL.has(e.key) && enControl(e.target)) return;
      const decide = antes.current?.(a) ?? null;
      if (decide === "libre") return;
      e.preventDefault();
      if (decide === "atendida") return;
      if (a === "salir") salir.current();
      else if (a === "pantalla_completa") alternarPantallaCompleta();
      else if (a === "automatica") alternarRef.current();
      else if (a === "expositor" || a === "atajos") propia.current?.(a);
      else accion(a);
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [alternarPantallaCompleta, accion]);

  // Al cerrar, la pantalla completa no queda puesta.
  useEffect(
    () => () => {
      if (typeof document !== "undefined" && document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    },
    [],
  );

  return {
    ...estado,
    ir: useCallback((indice: number) => despachar({ tipo: "ir", indice, construye: construyeRef.current?.(indice) ?? false }), []),
    siguiente: useCallback(() => accion("siguiente"), [accion]),
    anterior: useCallback(() => accion("anterior"), [accion]),
    volverAlInicio: useCallback(() => despachar({ tipo: "reiniciar", indice: 0, construye: construyeRef.current?.(0) ?? false }), []),
    alternarPantallaCompleta,
    fijarPartes: useCallback((p: readonly number[]) => {
      partes.current = p;
    }, []),
    espera: useCallback(
      () => esperaAutomatica(duracionRef.current?.(estado.indice) ?? null, partes.current, estado.hasta),
      [estado.indice, estado.hasta],
    ),
    automatica: auto.prendida,
    enPausa: auto.prendida && auto.pausa,
    alternarAutomatica,
    pausarPorPuntero,
  };
}
