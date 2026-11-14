import { useCallback, useEffect, useRef, useState } from "react";

import { tratamientoQueEspera, type TratamientoEnEspera } from "./atajosDeHallazgos";

/**
 * La cifra pulsada mientras se leen los casos (H11): se guarda para el
 * hallazgo abierto y se aplica cuando la Decisión queda a la vista. Si se
 * cambia de hallazgo antes, se descarta.
 */
export function useTratamientoEnEspera<T extends { deshabilitada?: string }>(
  hallazgo: string | null,
  listo: boolean,
  opciones: readonly T[],
  elegir: (opcion: T) => void,
): { espera: TratamientoEnEspera | null; esperar: (indice: number) => void } {
  const [espera, setEspera] = useState<TratamientoEnEspera | null>(null);
  const elegirActual = useRef(elegir);
  elegirActual.current = elegir;
  useEffect(() => {
    if (!espera) return;
    if (espera.hallazgo !== hallazgo) {
      setEspera(null);
      return;
    }
    if (!listo) return;
    const opcion = tratamientoQueEspera(espera, hallazgo, opciones);
    setEspera(null);
    if (opcion) elegirActual.current(opcion);
  }, [espera, hallazgo, listo, opciones]);
  const esperar = useCallback((indice: number) => {
    if (hallazgo) setEspera({ hallazgo, indice });
  }, [hallazgo]);
  return { espera: espera && espera.hallazgo === hallazgo ? espera : null, esperar };
}
