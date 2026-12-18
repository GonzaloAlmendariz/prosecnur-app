/**
 * Un recorrido en el visor publicado (ADR 0151, etapa E7 y recorridos por escenas): la lectura y
 * la presentación a pantalla completa, con los mismos componentes de la app
 * (`vista/LecturaPorLaminas`, `vista/Presentacion`) y su escenario (`escenas/Escenario`), que
 * dibuja cada escena completa con las cifras del paquete (`crearUseCargasDeOrigen`): bloques de
 * página, gráficos propios, comparaciones y tarjetas de diferencias guardadas. Lo que el paquete no trae se dice en el
 * lugar del bloque.
 *
 * La escena abierta va en la dirección (`recorridosDelVisor.ts`): al abrir, la lectura baja
 * a ella; al leer, la dirección sigue a la escena que está a la vista; al presentar, a la
 * que se muestra. Al terminar la presentación se vuelve a la lectura en esa escena.
 *
 * Sin vista del expositor ni "Explorar el tablero": la nota no viaja y el lector vuelve al
 * tablero con su propio botón.
 *
 * Al presentar, la sala es la de la app (`vivoDelPaquete.tsx`): el gráfico en foco con su hilo, sus fichas y el menú de
 * esfera, con lo que el paquete trae calculado (`catalogoDelPaquete.ts`). Lo que pediría una cifra nueva no se ofrece o
 * se ve apagado con su causa.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BasesDeLaVista } from "../features/dashboard/tablero/modelo/contratoVista";
import type { Recorrido } from "../features/dashboard/tablero/modelo/tipos";
import { LecturaPorLaminas } from "../features/dashboard/tablero/vista/LecturaPorLaminas";
import type { OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { Presentacion } from "../features/dashboard/tablero/vista/Presentacion";
import { BarraDelRecorrido } from "../features/dashboard/tablero/envoltura/BarraDelRecorrido";
import type { LectorDeArchivos, PaqueteAbierto } from "./origenPaquete";
import type { DireccionDelRecorrido } from "./recorridosDelVisor";
import { useFuentesDelRecorrido } from "./useFuentesDelRecorrido";

export type RecorridoDelVisorProps = {
  paquete: PaqueteAbierto;
  origen: OrigenDeEscenas;
  leer: LectorDeArchivos;
  bases: BasesDeLaVista;
  recorrido: Recorrido;
  /** Escena abierta, desde 0. */
  indice: number;
  presentando: boolean;
  movimientoReducido: boolean;
  /** Casos del estudio de la base predeterminada (los del índice o, en un paquete anterior, los del bloque de conteo); la portada los muestra. Sin ellos, los de la ficha. */
  casos?: number | null;
  alCambiar: (direccion: DireccionDelRecorrido) => void;
  /** Volver al tablero; sin él (un recorrido publicado aparte) la barra no lo ofrece. */
  alVolver?: () => void;
  /** Avisa si todas las escenas tienen sus cifras (la readiness del visor). */
  alListo?: (listo: boolean) => void;
};

export function RecorridoDelVisor(props: RecorridoDelVisorProps) {
  const { paquete, origen, leer, bases, recorrido, indice, presentando, movimientoReducido, casos = null, alCambiar, alVolver, alListo } = props;
  const { fuente, fuenteDeLaSala } = useFuentesDelRecorrido({ paquete, origen, leer, bases, recorrido, movimientoReducido, casos });

  // Readiness: la lectura está lista cuando la escena a la vista tiene sus cifras.
  const [todasListas, setTodasListas] = useState(false);
  useEffect(() => {
    alListo?.(todasListas);
  }, [alListo, todasListas]);

  const dirDe = useCallback(
    (i: number, presentar: boolean): DireccionDelRecorrido => ({ recorrido: recorrido.id, escena: recorrido.pasos[i]?.id ?? null, presentar }),
    [recorrido],
  );

  // Al abrir (y al volver de presentar) la lectura baja a la escena de la dirección. Va en un efecto pasivo: corre
  // después de que la presentación devuelve el foco al botón Presentar, que llevaría la ventana arriba.
  const lectura = useRef<HTMLDivElement>(null);
  const bajarA = useRef<number | null>(indice);
  useEffect(() => {
    if (presentando || bajarA.current === null) return;
    const item = lectura.current?.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")[bajarA.current];
    bajarA.current = null;
    if (item && indice > 0) item.scrollIntoView?.({ block: "start" });
    else if (item) window.scrollTo?.(0, 0);
  }, [presentando, indice]);

  // Al leer, la dirección sigue a la escena que cruza la mitad de la ventana.
  const indiceVigente = useRef(indice);
  indiceVigente.current = indice;
  useEffect(() => {
    const raiz = lectura.current;
    if (presentando || !raiz || typeof IntersectionObserver === "undefined") return undefined;
    const items = [...raiz.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")];
    const obs = new IntersectionObserver(
      (entradas) => {
        const vista = entradas.find((e) => e.isIntersecting);
        const i = vista ? items.indexOf(vista.target as HTMLElement) : -1;
        if (i >= 0 && i !== indiceVigente.current) alCambiar(dirDe(i, false));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    items.forEach((it) => obs.observe(it));
    return () => obs.disconnect();
  }, [presentando, alCambiar, dirDe]);

  return (
    <div className="tb-env-recorrido-abierto">
      <BarraDelRecorrido alVolver={alVolver} alPresentar={() => alCambiar(dirDe(indice, true))} />
      <div ref={lectura}>
        <LecturaPorLaminas recorrido={recorrido} escenas={fuente} movimientoReducido={movimientoReducido} desde={indice} alListo={setTodasListas} />
      </div>
      {presentando
        ? createPortal(
            <Presentacion
              recorrido={recorrido}
              desde={indice}
              movimientoReducido={movimientoReducido}
              escenas={fuenteDeLaSala}
              alCambiar={(i) => {
                if (i !== indiceVigente.current) alCambiar(dirDe(i, true));
              }}
              alSalir={(i) => {
                bajarA.current = i;
                alCambiar(dirDe(i, false));
              }}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
