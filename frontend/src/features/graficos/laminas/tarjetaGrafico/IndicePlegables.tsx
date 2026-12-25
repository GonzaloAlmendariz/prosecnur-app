// H4: índice de secciones plegables, pegado arriba del cuerpo del inspector mientras se recorre la pestaña. Cada opción
// abre su sección y la lleva arriba (irASeccion). Lo usan la tarjeta del gráfico y la pestaña «Lámina».
// Acabado W2-B (2026-11-08): Datos / Cálculo / Aspecto es el segmentado del kit (GlidingRadioGroup, pulgar blanco sobre
// surface-2) en partes iguales a todo el ancho. Con el clic salta y enfoca la sección; con las flechas salta sin sacar
// el foco del índice, para poder seguir recorriéndolo. Volver a pulsar la opción elegida vuelve a saltar.

import { useEffect, useState, type ButtonHTMLAttributes, type RefObject } from "react";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { duenoDelScroll } from "../../revelarFila";
import { irASeccion } from "./irASeccion";
import "../../subpestanas/radioSegmentado.css";

export type EntradaIndice = { clave: string; rotulo: string; titulo: string };

type Props = {
  /** Contenedor de las secciones (`[data-seccion-tarjeta]`) y del índice. */
  tarjeta: RefObject<HTMLElement>;
  entradas: readonly EntradaIndice[];
  etiqueta: string;
  onAbrir: (clave: string) => void;
  /** Marca la sección que se está leyendo al desplazar el panel (panel del gráfico, con sus grupos siempre abiertos). */
  seguir?: boolean;
};

type PropsOpcion = ButtonHTMLAttributes<HTMLButtonElement> & { [dato: `data-${string}`]: string };

export function IndicePlegables({ tarjeta, entradas, etiqueta, onAbrir, seguir = false }: Props) {
  const [activa, setActiva] = useState(entradas[0]?.clave ?? "");
  useSeccionALaVista(tarjeta, entradas, seguir, setActiva);
  const ir = (clave: string, enfocar: boolean) => {
    setActiva(clave);
    onAbrir(clave);
    irASeccion(tarjeta.current, clave, { enfocar });
  };
  return (
    <nav className="pulso-f6-indice-tarjeta" aria-label={etiqueta} data-indice-tarjeta="">
      <GlidingRadioGroup
        value={activa}
        options={entradas}
        getOptionValue={(e) => e.clave}
        // Flechas (roving del kit): salta sin robar el foco. El clic llega por onClickCapture, que enfoca la sección.
        onValueChange={(clave) => ir(clave, false)}
        aria-label="Ir a la sección"
        className="pulso-f6-segmento is-ancho pulso-f6-indice-tarjeta-segmento"
        data-qa-geometry-group="graficos/f6-indice-tarjeta"
        data-qa-geometry-contract="equal"
        getOptionProps={(e) => {
          const props: PropsOpcion = {
            title: `Ir a ${e.titulo}`,
            "data-ir": e.clave,
            "data-qa-geometry-member": "",
            onClickCapture: (ev) => {
              // El clic con el ratón o Espacio/Intro: salta y enfoca. Se corta aquí para no repetir el salto en
              // onValueChange (que queda para las flechas).
              ev.preventDefault();
              ev.stopPropagation();
              ir(e.clave, true);
            },
          };
          return props;
        }}
      >
        {/* El rótulo en su elemento: la auditoría de geometría mide los hijos elemento del botón (patrón de EstadoChip). */}
        {(e) => <span className="pulso-f6-segmento-rotulo">{e.rotulo}</span>}
      </GlidingRadioGroup>
    </nav>
  );
}

/** Cuánto antes de llegar arriba cuenta ya una sección como la que se lee. */
const ANTICIPO = 48;

/** La última sección cuyo comienzo pasó bajo el índice; al final del recorrido, la última. Las ocultas no cuentan. */
export function seccionALaVista(secciones: readonly { clave: string; top: number; visible: boolean }[], limite: number, alFinal: boolean): string | null {
  const visibles = secciones.filter((s) => s.visible);
  if (!visibles.length) return null;
  if (alFinal) return visibles[visibles.length - 1].clave;
  return [...visibles].reverse().find((s) => s.top <= limite)?.clave ?? visibles[0].clave;
}

function useSeccionALaVista(tarjeta: RefObject<HTMLElement>, entradas: readonly EntradaIndice[], activo: boolean, marcar: (clave: string) => void) {
  useEffect(() => {
    const raiz = tarjeta.current;
    if (!activo || !raiz) return undefined;
    let cuadro = 0;
    const medir = () => {
      cuadro = 0;
      const dueno = duenoDelScroll(raiz);
      if (!dueno) return;
      const indice = raiz.querySelector<HTMLElement>("[data-indice-tarjeta]")?.offsetHeight ?? 0;
      const clave = seccionALaVista(entradas.map((e) => {
        const caja = raiz.querySelector<HTMLElement>(`[data-seccion-tarjeta="${e.clave}"]`)?.getBoundingClientRect();
        return { clave: e.clave, top: caja?.top ?? 0, visible: !!caja && caja.height > 0 };
      }), dueno.getBoundingClientRect().top + indice + ANTICIPO, dueno.scrollTop > 0 && dueno.scrollTop + dueno.clientHeight >= dueno.scrollHeight - 2);
      if (clave) marcar(clave);
    };
    const alDesplazar = () => { cuadro ||= requestAnimationFrame(medir); };
    document.addEventListener("scroll", alDesplazar, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", alDesplazar, { capture: true });
      cancelAnimationFrame(cuadro);
    };
  }, [tarjeta, entradas, activo, marcar]);
}
