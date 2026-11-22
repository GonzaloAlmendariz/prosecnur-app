/**
 * Cifra que cuenta del valor anterior al nuevo (diseño, sección 6): al cambiar de
 * filtro el lector ve si subió o bajó, sin que la cifra pase por cero. La primera
 * pintura, una cifra oculta (`null`) o el movimiento reducido muestran el valor final
 * de una vez: una cifra oculta nunca cuenta hacia un valor.
 *
 * Sin store ni `src/lib`: lo usa el visor publicado igual que la app.
 */

import { useEffect, useRef, useState } from "react";

import { deberiaContar, duracionDeToken, valorEnElTiempo } from "../../modelo/movimiento";

export function useCifraQueCuenta(valor: number | null, reducido: boolean): number | null {
  const [mostrado, setMostrado] = useState<number | null>(valor);
  const anterior = useRef<number | null>(valor);
  useEffect(() => {
    const desde = anterior.current;
    anterior.current = valor;
    if (!deberiaContar(desde, valor, reducido) || desde === null || valor === null) {
      setMostrado(valor);
      return undefined;
    }
    const duracion = duracionDeToken("--motion-dur-base", 220) + 80;
    const inicio = typeof performance !== "undefined" ? performance.now() : Date.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion);
      setMostrado(valorEnElTiempo(desde, valor, t));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, reducido]);
  return mostrado;
}
