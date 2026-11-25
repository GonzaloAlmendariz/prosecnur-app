/**
 * Valores por clave que viajan del estado anterior al nuevo (`viaje.ts`). Devuelve lo que se dibuja en cada cuadro: las
 * claves en el orden del viaje (las que se van siguen hasta llegar a cero) y su valor. La primera pintura y el
 * movimiento reducido dan el estado final de una vez. Si llega otro estado a mitad de camino, el viaje sigue desde lo
 * que se ve hacia el nuevo.
 *
 * Sin store ni `src/lib`: lo usa el visor publicado igual que la app.
 */

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { hayViaje, ordenDelViaje, quietoEn, ritmoDe, valoresDelViaje } from "./viaje";

export type Dibujado = { orden: readonly string[]; valores: ReadonlyMap<string, number>; enCurso: boolean };

const ahora = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

export function useValoresQueViajan(objetivo: readonly (readonly [string, number])[], reducido: boolean, superficie: RefObject<Element | null>): Dibujado {
  const [dibujado, setDibujado] = useState<Dibujado>(() => ({ orden: objetivo.map(([c]) => c), valores: new Map(objetivo), enCurso: false }));
  const visto = useRef<Dibujado>(dibujado);
  visto.current = dibujado;
  // `objetivo` entra por su firma: un arreglo nuevo con los mismos valores no vuelve a viajar.
  const pedido = useRef(objetivo);
  pedido.current = objetivo;
  const firma = objetivo.map(([c, v]) => `${c}:${v}`).join("|");
  useLayoutEffect(() => {
    const desde = visto.current;
    const hasta = new Map(pedido.current);
    const destino: Dibujado = { orden: pedido.current.map(([c]) => c), valores: hasta, enCurso: false };
    if (reducido || quietoEn(superficie.current) || !hayViaje(desde.valores, hasta) || typeof requestAnimationFrame === "undefined") {
      const igual = (d: Dibujado) => !d.enCurso && d.orden.join("\u0001") === destino.orden.join("\u0001") && !hayViaje(d.valores, hasta);
      setDibujado((d) => (igual(d) ? d : destino));
      return undefined;
    }
    const orden = ordenDelViaje(desde.orden, destino.orden);
    const { duracion, puntos } = ritmoDe(superficie.current);
    const inicio = ahora();
    const origen = new Map(desde.valores);
    let cuadro = 0;
    const paso = (t: number) => {
      const f = duracion > 0 ? Math.min(1, (t - inicio) / duracion) : 1;
      if (f >= 1) {
        setDibujado(destino);
        return;
      }
      setDibujado({ orden, valores: valoresDelViaje(origen, hasta, orden, f, puntos), enCurso: true });
      cuadro = requestAnimationFrame(paso);
    };
    // El primer cuadro sale del valor anterior, no del nuevo: React ya pintó el estado nuevo en las demás piezas.
    setDibujado({ orden, valores: valoresDelViaje(origen, hasta, orden, 0, puntos), enCurso: true });
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [firma, reducido, superficie]);
  return dibujado;
}
