/**
 * Estado del reparto de un gráfico comparado: el reparto pedido (de quien lo dibuja o, si nadie lo pasa, del propio
 * bloque) y la posición `t` que se dibuja en cada cuadro. Al cambiar el pedido, o al soltar el divisor, `t` va a su
 * imán con el ritmo de la superficie (`--tb-mov-dur`, `--tb-mov-curva`) por la distancia, con un mínimo; con
 * movimiento reducido salta. Mientras se arrastra, `t` sigue al puntero uno a uno.
 *
 * Sin store ni `src/lib`: lo usa el visor publicado igual que la app.
 */

import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { avanceDeLaCurva } from "../../../escenas/movimientoDelRecorrido";
import { quietoEn, ritmoDe } from "../../animacion/viaje";
import { duracionHastaElIman, repartoMasCercano, repartoVisto, T_DEL_REPARTO, type Reparto } from "./reparto";

export type EntradaDelReparto = {
  /** Reparto pedido desde fuera; `undefined` deja el estado al bloque. */
  pedido?: Reparto | null;
  alPedir?: (r: Reparto) => void;
  /** Con qué empieza este gráfico en este ancho (`repartoInicial`). */
  inicial: Reparto;
  /** ¿Ya se midió la caja? Antes de medir no hay viaje: el reparto se pone de una vez. */
  medido: boolean;
  reducido: boolean;
  superficie: RefObject<Element | null>;
};

export type EstadoDelReparto = {
  /** Posición que se dibuja, de 0 a 2. */
  t: number;
  /** El reparto pedido (lo que marca el control) y el que se ve. */
  pedido: Reparto | null;
  visto: Reparto;
  arrastrando: boolean;
  enViaje: boolean;
  poner: (r: Reparto) => void;
  arrastrar: (t: number) => void;
  soltar: () => void;
};

const ahora = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export function useReparto({ pedido: deFuera, alPedir, inicial, medido, reducido, superficie }: EntradaDelReparto): EstadoDelReparto {
  const [propio, setPropio] = useState<Reparto | null>(null);
  const controlado = deFuera !== undefined;
  const pedido = controlado ? (deFuera ?? null) : propio;
  const visto = repartoVisto(pedido, inicial);
  const destino = T_DEL_REPARTO[visto];
  const [t, setT] = useState(destino);
  const [arrastrando, setArrastrando] = useState(false);
  const [enViaje, setEnViaje] = useState(false);
  const mostrado = useRef(t);
  mostrado.current = t;
  const viaje = useRef<{ cuadro: number; hasta: number } | null>(null);
  const arrastre = useRef(false);

  const parar = useCallback(() => {
    if (viaje.current && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(viaje.current.cuadro);
    viaje.current = null;
  }, []);

  const llevar = useCallback(
    (hasta: number, conViaje: boolean) => {
      if (viaje.current?.hasta === hasta) return;
      parar();
      const desde = mostrado.current;
      if (!conViaje || reducido || quietoEn(superficie.current) || Math.abs(desde - hasta) < 0.002 || typeof requestAnimationFrame === "undefined") {
        setT(hasta);
        setEnViaje(false);
        return;
      }
      const { duracion, puntos } = ritmoDe(superficie.current);
      const dura = duracionHastaElIman(desde, hasta, duracion);
      const inicio = ahora();
      // El tiempo se lee del mismo reloj que el inicio (no del sello del cuadro, que puede venir de otra base).
      const paso = () => {
        const f = dura > 0 ? Math.min(1, Math.max(0, (ahora() - inicio) / dura)) : 1;
        if (f >= 1) {
          viaje.current = null;
          setT(hasta);
          setEnViaje(false);
          return;
        }
        setT(desde + (hasta - desde) * avanceDeLaCurva(f, puntos));
        if (viaje.current) viaje.current.cuadro = requestAnimationFrame(paso);
      };
      viaje.current = { cuadro: requestAnimationFrame(paso), hasta };
      setEnViaje(true);
    },
    [parar, reducido, superficie],
  );

  // Un pedido nuevo (o un ancho que cambia el inicial) lleva a su imán; antes de medir, sin viaje.
  useLayoutEffect(() => {
    if (arrastre.current) return;
    llevar(destino, medido);
  }, [destino, medido, llevar]);

  useLayoutEffect(() => parar, [parar]);

  const pedir = useCallback(
    (r: Reparto) => {
      if (!controlado) setPropio(r);
      alPedir?.(r);
    },
    [alPedir, controlado],
  );

  const poner = useCallback(
    (r: Reparto) => {
      pedir(r);
      llevar(T_DEL_REPARTO[repartoVisto(r, inicial)], true);
    },
    [inicial, llevar, pedir],
  );

  const arrastrar = useCallback(
    (nueva: number) => {
      parar();
      arrastre.current = true;
      setArrastrando(true);
      setEnViaje(false);
      setT(Math.max(0, Math.min(2, nueva)));
    },
    [parar],
  );

  const soltar = useCallback(() => {
    if (!arrastre.current) return;
    arrastre.current = false;
    setArrastrando(false);
    poner(repartoMasCercano(mostrado.current));
  }, [poner]);

  return { t, pedido, visto, arrastrando, enViaje, poner, arrastrar, soltar };
}
