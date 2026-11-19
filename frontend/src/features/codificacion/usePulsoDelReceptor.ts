// El pulso de confirmación del soltado: la tarjeta de código que acaba de recibir respuestas lleva
// `data-recibio` unos instantes. Es estado efímero por id receptor: se limpia solo y un soltado nuevo
// reemplaza al anterior. El realce se dibuja en CSS (arrastreMovimiento.css) y corre una sola vez.

import { useCallback, useEffect, useRef, useState } from "react";

/** Cuánto dura la marca; el pulso dura menos (`--motion-dur-panel`), así que se apaga antes de que acabe. */
export const DURACION_DEL_PULSO_MS = 600;

export function usePulsoDelReceptor(): { receptor: string | null; marcar: (id: string) => void } {
  const [receptor, setReceptor] = useState<string | null>(null);
  const temporizador = useRef<number | null>(null);

  const detener = useCallback(() => {
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = null;
  }, []);

  const marcar = useCallback(
    (id: string) => {
      detener();
      setReceptor(id);
      temporizador.current = window.setTimeout(() => {
        temporizador.current = null;
        setReceptor(null);
      }, DURACION_DEL_PULSO_MS);
    },
    [detener],
  );

  useEffect(() => detener, [detener]);
  return { receptor, marcar };
}
