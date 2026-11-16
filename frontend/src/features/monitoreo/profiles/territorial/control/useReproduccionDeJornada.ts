import { useCallback, useEffect, useRef } from "react";
import { indiceDe, PASO_REDUCIDO_MS, RITMO_DE_REPRODUCCION } from "../recorrido/reproduccion/useReproduccion";
import { useGpsDeJornada } from "./storeGpsJornada";

const movimientoReducido = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/**
 * Reproducción de la jornada, con el mismo ritmo que Recorrido por GPS: un
 * formulario por paso, en orden de hora. El reloj corre en su propio
 * `requestAnimationFrame` y sólo escribe `t` cuando llega un formulario.
 * `clave` (encuestador y día) corta la reproducción al cambiar, aunque los dos
 * días tengan los mismos formularios.
 */
export function useReproduccionDeJornada({
  total,
  clave,
  alLlegar,
  alReiniciar,
  alTerminar,
}: {
  total: number;
  clave: string;
  alLlegar: (indices: number[], animar: boolean) => void;
  alReiniciar: () => void;
  alTerminar: () => void;
}) {
  const t = useGpsDeJornada((estado) => estado.t);
  const setT = useGpsDeJornada((estado) => estado.setT);
  const reproduciendo = useGpsDeJornada((estado) => estado.reproduciendo);
  const setReproduciendo = useGpsDeJornada((estado) => estado.setReproduciendo);
  const reloj = useRef({ cuadro: 0, intervalo: 0 as ReturnType<typeof setInterval> | 0 });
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

  // Otro encuestador u otro día: la reproducción en curso se corta.
  useEffect(() => parar, [parar, total, clave]);

  const empezar = useCallback(() => {
    if (!total) return;
    detener();
    let actual = t >= 1 ? 0 : t;
    if (t >= 1) {
      avisos.current.alReiniciar();
      setT(0);
    }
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
