/**
 * Cifra que cuenta del valor anterior al nuevo (diseño, sección 6): al cambiar de
 * filtro el lector ve si subió o bajó, sin que la cifra pase por cero. La primera
 * pintura, una cifra oculta (`null`) o el movimiento reducido muestran el valor final
 * de una vez: una cifra oculta nunca cuenta hacia un valor.
 *
 * Lo que acompaña a la cifra (su base, `useCifraConSuBase`) cambia en el mismo cuadro en que la cifra llega a su
 * valor (Q13): mientras cuenta, la cifra va con la base de la que parte; nunca se ve el valor nuevo con la base vieja
 * ni la base nueva con la cifra vieja. Sin cuenta, los dos cambian juntos antes de pintar.
 *
 * Sin store ni `src/lib`: lo usa el visor publicado igual que la app.
 */

import { useLayoutEffect, useRef, useState } from "react";

import { deberiaContar, duracionDeToken, valorEnElTiempo } from "../../modelo/movimiento";

type Mostrado<T> = { mostrado: number | null; junto: T };

/**
 * La cifra que se ve y lo que va con ella (su base), cambiando en el mismo cuadro. `texto` es cómo se escribe la
 * cifra: en cuanto la cuenta ya se escribe como el valor final, la cuenta termina y la base cambia en ese cuadro (sin
 * él, la cifra redondeada llegaba a su valor unos cuadros antes que la base).
 */
export function useCifraConSuBase<T>(valor: number | null, junto: T, reducido: boolean, texto?: (n: number) => string): Mostrado<T> {
  const [estado, setEstado] = useState<Mostrado<T>>({ mostrado: valor, junto });
  const anterior = useRef<number | null>(valor);
  const ultimo = useRef(junto);
  ultimo.current = junto;
  const contando = useRef(false);
  const escribir = useRef(texto);
  escribir.current = texto;
  useLayoutEffect(() => {
    const desde = anterior.current;
    anterior.current = valor;
    if (!deberiaContar(desde, valor, reducido) || desde === null || valor === null) {
      contando.current = false;
      setEstado({ mostrado: valor, junto: ultimo.current });
      return undefined;
    }
    contando.current = true;
    const duracion = duracionDeToken("--motion-dur-base", 220) + 80;
    const inicio = typeof performance !== "undefined" ? performance.now() : Date.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion);
      const intermedio = valorEnElTiempo(desde, valor, t);
      const f = escribir.current;
      if (t < 1 && !(f && f(intermedio) === f(valor))) {
        setEstado((e) => ({ mostrado: intermedio, junto: e.junto }));
        cuadro = requestAnimationFrame(paso);
        return;
      }
      contando.current = false;
      setEstado({ mostrado: valor, junto: ultimo.current });
    };
    cuadro = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(cuadro);
      contando.current = false;
    };
  }, [valor, reducido]);
  // Lo que acompaña cambia sin que cambie la cifra (otro aviso, la misma cifra con otra base): va enseguida, salvo
  // mientras la cifra cuenta, que lo lleva al llegar.
  useLayoutEffect(() => {
    if (!contando.current) setEstado((e) => (Object.is(e.junto, junto) ? e : { ...e, junto }));
  }, [junto]);
  return estado;
}

export function useCifraQueCuenta(valor: number | null, reducido: boolean): number | null {
  return useCifraConSuBase(valor, null, reducido).mostrado;
}
