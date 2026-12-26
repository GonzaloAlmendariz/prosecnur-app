import { useCallback, useRef, useState } from "react";

/**
 * Lecturas del estado del proyecto en las que solo escribe la más reciente.
 *
 * Conectar dos piezas seguidas lanza dos recargas, y la que salió antes de
 * guardar la segunda podía llegar última y borrar esa fuente de la lista.
 *
 * `silenciosa` no enciende `cargando`: la página desmonta la vista mientras
 * carga y se perdería lo que la acción acaba de decir. Si reemplaza a una
 * lectura visible, la termina ella: `cargando` se apaga con la vigente y no
 * con la descartada, que dejaría la vista sin datos.
 */
export function useLecturaDelEstado<T>(alLeer: (estado: T) => void, alFallar: (mensaje: string) => void) {
  const [cargando, setCargando] = useState(true);
  const turno = useRef(0);

  const leer = useCallback(async (pedir: () => Promise<T>, silenciosa = false) => {
    turno.current += 1;
    const mio = turno.current;
    if (!silenciosa) setCargando(true);
    try {
      const estado = await pedir();
      if (mio === turno.current) alLeer(estado);
    } catch (cause) {
      if (mio === turno.current) alFallar((cause as Error).message);
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [alLeer, alFallar]);

  return { cargando, leer };
}
