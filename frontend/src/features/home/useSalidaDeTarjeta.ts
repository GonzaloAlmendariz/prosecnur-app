import { useCallback, useEffect, useRef, useState, type AnimationEvent } from "react";
import { prefiereMovimientoReducido } from "../../components/CifraQueCuenta";

/** El nombre del gesto de salida en `home-movimiento.css`. */
export const ANIMACION_DE_SALIDA = "home-mc-sale";

/**
 * Respaldo por si `animationend` no llega (ventana oculta, animación anulada por otra hoja). Cubre la salida
 * (`--motion-dur-fast`, 160 ms) con margen.
 */
export const RESPALDO_DE_SALIDA_MS = 240;

/**
 * Quitar un módulo del Home (H6, 18 nov 2026): la tarjeta sale primero y solo al terminar se avisa al padre, que
 * la retira y deja que las demás se reacomoden. Con movimiento reducido se avisa de inmediato.
 *
 * El padre puede no retirarla: un módulo con trabajo vuelve a la lista (`modulosVisibles`). Por eso, tras avisar,
 * la tarjeta deja de estar "saliendo" (si se desmontó, no pasa nada) y `alQuedarse` le permite volver a entrar.
 */
export function useSalidaDeTarjeta(avisar: () => void, alQuedarse?: () => void) {
  const [saliendo, setSaliendo] = useState(false);
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;
  const alQuedarseRef = useRef(alQuedarse);
  alQuedarseRef.current = alQuedarse;
  const saliendoRef = useRef(false);
  const respaldo = useRef<ReturnType<typeof setTimeout> | null>(null);

  const terminar = useCallback(() => {
    if (respaldo.current !== null) clearTimeout(respaldo.current);
    respaldo.current = null;
    if (!saliendoRef.current) return;
    saliendoRef.current = false;
    setSaliendo(false);
    avisarRef.current();
    alQuedarseRef.current?.();
  }, []);

  const iniciar = useCallback(() => {
    if (saliendoRef.current) return;
    if (prefiereMovimientoReducido()) {
      avisarRef.current();
      return;
    }
    saliendoRef.current = true;
    setSaliendo(true);
    respaldo.current = setTimeout(terminar, RESPALDO_DE_SALIDA_MS);
  }, [terminar]);

  /** Para `onAnimationEnd` de la tarjeta: solo cuenta el gesto de salida de la propia tarjeta. */
  const alTerminarAnimacion = useCallback(
    (evento: AnimationEvent<HTMLElement>) => {
      if (evento.target !== evento.currentTarget || evento.animationName !== ANIMACION_DE_SALIDA) return;
      terminar();
    },
    [terminar],
  );

  useEffect(
    () => () => {
      if (respaldo.current !== null) clearTimeout(respaldo.current);
    },
    [],
  );

  return { saliendo, iniciar, alTerminarAnimacion };
}
