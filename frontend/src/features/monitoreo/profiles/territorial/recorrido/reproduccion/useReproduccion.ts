import { useCallback, useEffect, useRef } from "react";
import { useRecorrido } from "../store";

/** Formularios por segundo de la reproducción. */
export const RITMO_DE_REPRODUCCION = 0.8;
/** Con movimiento reducido avanza de a un formulario cada este intervalo, sin animar. */
export const PASO_REDUCIDO_MS = 900;

/** El formulario `k` (0 a n) que corresponde al momento `t` de la reproducción. */
export function indiceDe(t: number, total: number): number {
  return t >= 1 ? total : Math.floor(t * total + 1e-6);
}

const movimientoReducido = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/**
 * Reproducción del recorrido: avanza de a un formulario en orden de hora
 * (los días sin campo no se esperan). El reloj corre en un `requestAnimationFrame`
 * propio y sólo escribe `t` en el store cuando llega un formulario nuevo, así
 * que la vista se rehace una vez por formulario y no en cada cuadro.
 *
 * `alLlegar(indices, animar)` recibe los índices que acaban de llegar;
 * `animar` es falso con movimiento reducido o al mover el deslizador.
 * `alReiniciar` corre al empezar desde el principio; `alTerminar`, al llegar
 * el último.
 */
export function useReproduccion({
  total,
  alLlegar,
  alReiniciar,
  alTerminar,
}: {
  total: number;
  alLlegar: (indices: number[], animar: boolean) => void;
  alReiniciar: () => void;
  alTerminar: () => void;
}) {
  const t = useRecorrido((estado) => estado.t);
  const setT = useRecorrido((estado) => estado.setT);
  const reproduciendo = useRecorrido((estado) => estado.reproduciendo);
  const setReproduciendo = useRecorrido((estado) => estado.setReproduciendo);
  const reloj = useRef({ cuadro: 0, intervalo: 0 as ReturnType<typeof setInterval> | 0, t: t });
  const avisos = useRef({ alLlegar, alReiniciar, alTerminar });
  avisos.current = { alLlegar, alReiniciar, alTerminar };

  const detener = useCallback(() => {
    cancelAnimationFrame(reloj.current.cuadro);
    if (reloj.current.intervalo) clearInterval(reloj.current.intervalo);
    reloj.current.cuadro = 0;
    reloj.current.intervalo = 0;
  }, []);

  const parar = useCallback(() => {
    detener();
    setReproduciendo(false);
  }, [detener, setReproduciendo]);

  // Cambia la UMP, la vista o el filtro: la reproducción en curso se corta.
  useEffect(() => parar, [parar, total]);

  const empezar = useCallback(() => {
    if (!total) return;
    detener();
    let actual = t >= 1 ? 0 : t;
    if (t >= 1) {
      avisos.current.alReiniciar();
      setT(0);
    }
    reloj.current.t = actual;
    setReproduciendo(true);
    const llegar = (desde: number, hasta: number, animar: boolean) => {
      const indices = Array.from({ length: Math.max(0, hasta - desde) }, (_, i) => desde + i);
      if (indices.length) avisos.current.alLlegar(indices, animar);
    };
    const terminar = () => {
      detener();
      setT(1);
      setReproduciendo(false);
      avisos.current.alTerminar();
    };
    if (movimientoReducido()) {
      reloj.current.intervalo = setInterval(() => {
        const antes = indiceDe(actual, total);
        const despues = Math.min(total, antes + 1);
        actual = despues / total;
        setT(actual);
        llegar(antes, despues, false);
        if (despues >= total) terminar();
      }, PASO_REDUCIDO_MS);
      return;
    }
    let previo: number | null = null;
    const paso = (ahora: number) => {
      const dt = previo == null ? 0 : (ahora - previo) / 1000;
      previo = ahora;
      const antes = indiceDe(actual, total);
      actual = Math.min(1, actual + (dt * RITMO_DE_REPRODUCCION) / total);
      const despues = indiceDe(actual, total);
      if (despues !== antes) {
        setT(despues >= total ? 1 : despues / total);
        llegar(antes, despues, true);
      }
      if (actual >= 1) {
        terminar();
        return;
      }
      reloj.current.cuadro = requestAnimationFrame(paso);
    };
    reloj.current.cuadro = requestAnimationFrame(paso);
  }, [detener, setReproduciendo, setT, t, total]);

  const alternar = useCallback(() => (reproduciendo ? parar() : empezar()), [empezar, parar, reproduciendo]);

  /** El deslizador: para la reproducción y salta al formulario `k`. */
  const mover = useCallback((valor: number) => {
    parar();
    const k = Math.round(Math.max(0, Math.min(1, valor)) * total);
    setT(k >= total ? 1 : k / Math.max(1, total));
  }, [parar, setT, total]);

  return { t, reproduciendo, alternar, mover, indice: indiceDe(t, total) };
}
